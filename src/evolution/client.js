/**
 * Cliente para a Evolution API
 * Encapsula envio de mensagens e marcação de lidas.
 */

const axios = require("axios");

class EvolutionClient {
  /**
   * @param {object} config
   * @param {string} config.baseUrl
   * @param {string} config.apiKey
   * @param {string} config.instance
   */
  constructor(config = {}) {
    this.baseUrl = config.baseUrl || process.env.EVOLUTION_API_URL;
    this.apiKey = config.apiKey || process.env.EVOLUTION_API_KEY;
    this.instance = config.instance || process.env.EVOLUTION_INSTANCE;

    // Modo de simulação: processa e loga tudo normalmente, mas não chama
    // a API real de envio. Ativado via DRY_RUN=true no .env. Existe para
    // validar os filtros de segurança (grupo/backlog) contra tráfego real
    // sem risco de reenviar mensagens em massa, como ocorreu no incidente
    // anterior.
    this.dryRun =
      config.dryRun !== undefined ? config.dryRun : process.env.DRY_RUN === "true";

    this.http = axios.create({
      baseURL: this.baseUrl,
      headers: { apikey: this.apiKey },
      timeout: 10000,
    });

    if (this.dryRun) {
      console.log(
        "[DRY_RUN] EvolutionClient em modo simulação — nenhuma mensagem real será enviada."
      );
    }
  }

  /**
   * Envia uma mensagem de texto via WhatsApp.
   * @param {string} remoteJid  — número destino (ex: 5581999990000@s.whatsapp.net)
   * @param {string} texto      — texto a enviar
   * @param {number} delay      — delay em ms antes do envio (simula digitação)
   * @returns {Promise<object>}
   */
  async enviarTexto(remoteJid, texto, delay = 3000) {
    if (this.dryRun) {
      const preview = texto.length > 80 ? `${texto.slice(0, 80)}...` : texto;
      console.log(`[DRY_RUN] enviaria para ${remoteJid}: "${preview}"`);
      return { key: { id: "dry-run" }, dryRun: true };
    }

    const payload = {
      number: remoteJid,
      text: texto,
      delay,
    };

    const response = await this.http.post(
      `/message/sendText/${this.instance}`,
      payload
    );
    return response.data;
  }

  /**
   * Marca uma mensagem como lida.
   * @param {string} remoteJid
   * @param {string} messageId
   * @returns {Promise<object>}
   */
  async marcarComoLida(remoteJid, messageId) {
    if (this.dryRun) {
      console.log(`[DRY_RUN] marcaria como lida: ${remoteJid} / ${messageId}`);
      return { dryRun: true };
    }

    const payload = {
      readMessages: [{ remoteJid, id: messageId, fromMe: false }],
    };

    const response = await this.http.post(
      `/chat/markMessageAsRead/${this.instance}`,
      payload
    );
    return response.data;
  }

  /**
   * Verifica se a instância está conectada ao WhatsApp.
   * @returns {Promise<boolean>}
   */
  async verificarConexao() {
    try {
      const response = await this.http.get(
        `/instance/connectionState/${this.instance}`
      );
      return response.data?.instance?.state === "open";
    } catch {
      return false;
    }
  }
}

module.exports = EvolutionClient;
