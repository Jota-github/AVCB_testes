/**
 * Handler do webhook da Evolution API
 * Orquestra: receber mensagem → NLP → IA → asserção → enviar resposta
 */

const { processar } = require("../nlp/triagem");
const { validar } = require("../assertions/checker");
const GroqClient = require("../ai/groq");
const EvolutionClient = require("../evolution/client");
const ConversationLogger = require("../logging/logger");

const MENSAGEM_FALLBACK =
  "Desculpe, tive um problema ao processar sua mensagem. Tente novamente ou acesse *www.bombeiros.pe.gov.br* para suporte.";

class WebhookHandler {
  constructor(config = {}) {
    this.groq = config.groqClient || new GroqClient();
    this.evolution = config.evolutionClient || new EvolutionClient();
    this.logger = config.logger || new ConversationLogger();
  }

  /**
   * Extrai os dados relevantes do body do webhook da Evolution API.
   * @param {object} body
   * @returns {{ remoteJid, instancia, mensagem, messageId, nomeUsuario }|null}
   */
  extrairDados(body) {
    try {
      const data = body?.data;
      if (!data) return null;

      // Ignora mensagens próprias do bot
      if (data.key?.fromMe === true) return null;

      const remoteJid = data.key?.remoteJid || "";

      // Ignora mensagens de grupos
      if (remoteJid.endsWith("@g.us")) return null;

      // Ignora mensagens com mais de 30 segundos (evita processar backlog)
      const messageTimestamp = data.messageTimestamp;
      if (messageTimestamp) {
        const agora = Math.floor(Date.now() / 1000);
        if (agora - messageTimestamp > 30) return null;
      }

      // Ignora se não houver texto
      const mensagem =
        data.message?.conversation ||
        data.message?.extendedTextMessage?.text;
      if (!mensagem) return null;

      return {
        remoteJid,
        instancia: body?.instance,
        mensagem,
        messageId: data.key?.id,
        nomeUsuario: data.pushName || "",
      };
    } catch {
      return null;
    }
  }

  /**
   * Processa uma mensagem recebida do webhook.
   * @param {object} body — body do webhook
   * @returns {Promise<{ status: string, intencao?: string, asercao?: object }>}
   */
  async processar(body) {
    const dados = this.extrairDados(body);

    if (!dados) {
      return { status: "ignorado" };
    }

    const { remoteJid, instancia, mensagem, messageId, nomeUsuario } = dados;

    // 1. Pré-triagem NLP
    const nlp = processar(mensagem);

    // 2. Gera resposta com IA
    let respostaIA;
    try {
      respostaIA = await this.groq.gerarResposta(mensagem, nomeUsuario);
    } catch (err) {
      await this.evolution.enviarTexto(remoteJid, MENSAGEM_FALLBACK);
      return { status: "erro_ia", erro: err.message };
    }

    // 3. Valida resposta (asserções)
    const asercao = validar(respostaIA);

    // 4. Log estruturado — persistido em disco (JSON Lines) para permitir
    // o cálculo posterior de métricas de uso real: distribuição de intenção,
    // taxa de fallback e taxa de bloqueio por alucinação.
    const log = {
      messageId,
      nome: nomeUsuario,
      telefone: remoteJid,
      mensagem,
      intencao: nlp.intencao,
      cnpj: nlp.cnpj,
      respostaIA,
      asercao,
    };
    this.logger.registrar(log);

    // 5. Enviar resposta ou fallback
    if (asercao.passou) {
      await this.evolution.marcarComoLida(remoteJid, messageId);
      await this.evolution.enviarTexto(remoteJid, respostaIA);
    } else {
      await this.evolution.enviarTexto(remoteJid, MENSAGEM_FALLBACK);
    }

    return { status: asercao.passou ? "sucesso" : "fallback", intencao: nlp.intencao, asercao };
  }
}

module.exports = WebhookHandler;
