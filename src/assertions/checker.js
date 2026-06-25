/**
 * Módulo de asserções / validação de respostas da IA
 * Portado do nó "code asserção" do n8n.
 */

const LIMITE_CHARS = 1500;
const MINIMO_CHARS = 10;

const FRASES_ALUCINACAO = [
  "como modelo de linguagem",
  "não tenho acesso",
  "sou apenas uma ia",
  "como ia, eu",
  "enquanto modelo",
];

/**
 * @typedef {Object} ResultadoAsercao
 * @property {boolean} passou
 * @property {string[]} erros
 * @property {string} resumo
 * @property {string} testes  ex: "4/4"
 */

/**
 * Valida uma resposta gerada pela IA.
 * @param {string} resposta
 * @returns {ResultadoAsercao}
 */
function validar(resposta) {
  const erros = [];

  // T1 — Resposta não vazia
  if (!resposta || resposta.trim() === "") {
    erros.push("T1_FALHA: Resposta vazia");
  }

  // T2 — Tamanho máximo para WhatsApp
  if (resposta && resposta.length > LIMITE_CHARS) {
    erros.push(`T2_FALHA: Resposta longa (${resposta.length}/${LIMITE_CHARS})`);
  }

  // T3 — Sem frases de alucinação
  if (resposta) {
    const respostaLower = resposta.toLowerCase();
    const alucinacao = FRASES_ALUCINACAO.find((f) => respostaLower.includes(f));
    if (alucinacao) {
      erros.push(`T3_FALHA: Alucinação detectada ("${alucinacao}")`);
    }
  }

  // T4 — Conteúdo mínimo
  if (!resposta || resposta.trim().length < MINIMO_CHARS) {
    erros.push(`T4_FALHA: Resposta muito curta (mín. ${MINIMO_CHARS} chars)`);
  }

  const totalTestes = 4;
  const passou = erros.length === 0;

  return {
    passou,
    erros,
    resumo: passou ? "TODOS OS TESTES PASSARAM" : erros.join(" | "),
    testes: `${totalTestes - erros.length}/${totalTestes}`,
  };
}

module.exports = { validar, LIMITE_CHARS, MINIMO_CHARS, FRASES_ALUCINACAO };
