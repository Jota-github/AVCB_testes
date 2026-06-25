/**
 * Logger estruturado de conversas.
 *
 * Persiste cada interação processada pelo WebhookHandler em formato
 * JSON Lines (.jsonl) — uma linha por mensagem, cada linha um JSON
 * válido. Esse formato é o que permite, mais tarde, calcular métricas
 * reais de uso (taxa de fallback, distribuição de intenção, acurácia
 * de classificação quando comparado a uma anotação manual) sem depender
 * do que sobrou no console do terminal.
 *
 * Recebe `fs` por injeção de dependência pelo mesmo motivo que o
 * WebhookHandler recebe os clientes da Groq/Evolution: permite testar
 * a lógica de gravação sem tocar o disco real.
 */

const fs = require("fs");
const path = require("path");

class ConversationLogger {
  constructor(config = {}) {
    this.filePath =
      config.filePath ||
      process.env.LOG_FILE ||
      path.join(process.cwd(), "logs", "conversas.jsonl");
    this.fs = config.fs || fs;
  }

  /**
   * Grava uma entrada de log como uma linha JSON, criando o diretório
   * de destino se necessário.
   * @param {object} entrada — dados da interação (intenção, fallback, etc.)
   * @returns {boolean} true se a gravação foi bem-sucedida
   */
  registrar(entrada) {
    try {
      const dir = path.dirname(this.filePath);
      if (!this.fs.existsSync(dir)) {
        this.fs.mkdirSync(dir, { recursive: true });
      }

      const linha =
        JSON.stringify({ timestamp: new Date().toISOString(), ...entrada }) + "\n";

      this.fs.appendFileSync(this.filePath, linha);
      return true;
    } catch (err) {
      console.error("[LOGGER] Falha ao gravar log estruturado:", err.message);
      return false;
    }
  }
}

module.exports = ConversationLogger;
