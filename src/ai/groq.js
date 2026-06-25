/**
 * Módulo de integração com a API Groq (Llama 3.1)
 */

const axios = require("axios");

const SYSTEM_PROMPT = `Você é o assistente virtual oficial do *CBMPE* (Corpo de Bombeiros Militar de Pernambuco).
Seu papel é orientar cidadãos, empresários e profissionais técnicos sobre os trâmites de regularização de edificações.
Você atende via WhatsApp — seja sempre direto, claro e use linguagem simples.

REGRAS:
1. Responda apenas com base na base de dados fornecida.
2. Máximo de 5 linhas por resposta.
3. Use *negrito* para termos importantes. Use hífen para listas.
4. Tom profissional e acolhedor.
5. Se não souber, diga: "Não encontrei essa informação. Acesse www.bombeiros.pe.gov.br ou ligue 193."`;

class GroqClient {
  /**
   * @param {object} config
   * @param {string} config.apiKey
   * @param {string} config.model
   */
  constructor(config = {}) {
    this.apiKey = config.apiKey || process.env.GROQ_API_KEY;
    this.model = config.model || "llama-3.1-8b-instant";

    this.http = axios.create({
      baseURL: "https://api.groq.com/openai/v1",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      timeout: 30000,
    });
  }

  /**
   * Gera uma resposta para a mensagem do usuário.
   * @param {string} mensagem       — mensagem do usuário
   * @param {string} nomeUsuario    — nome do usuário para personalização
   * @param {Array}  historico      — array de {role, content} para contexto
   * @returns {Promise<string>}     — texto da resposta
   */
  async gerarResposta(mensagem, nomeUsuario = "", historico = []) {
    const systemMsg = nomeUsuario
      ? `${SYSTEM_PROMPT}\n\nNome do usuário: ${nomeUsuario}`
      : SYSTEM_PROMPT;

    const messages = [
      { role: "system", content: systemMsg },
      ...historico,
      { role: "user", content: mensagem },
    ];

    const response = await this.http.post("/chat/completions", {
      model: this.model,
      messages,
      max_tokens: 512,
      temperature: 0.3,
    });

    return response.data.choices[0].message.content;
  }
}

module.exports = GroqClient;
