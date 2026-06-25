/**
 * Módulo de pré-triagem NLP
 * Responsável por higienizar o texto, extrair CNPJ e classificar a intenção do usuário.
 * Portado do nó "Code in JavaScript" do n8n.
 */

const INTENCOES = {
  REGULARIZACAO: "solicitacao_regularizacao",
  VISTORIA: "agendamento_vistoria",
  RISCO: "calculo_risco_edificacao",
  PROCESSO: "duvida_processo",
  GERAL: "duvida_geral",
};

const PALAVRAS_CHAVE = {
  [INTENCOES.REGULARIZACAO]: ["alvará", "alvara", "licença", "licenca", "avcb", "clcb"],
  [INTENCOES.PROCESSO]:      ["documento", "prazo", "taxa", "multa", "renovação", "renovacao", "regularização", "regularizacao", "regularizar"],
  [INTENCOES.VISTORIA]:      ["vistoria", "fiscalização", "fiscalizacao", "bombeiro"],
  [INTENCOES.RISCO]:         ["risco", "grau", "área", "area", "tamanho"],
};

const REGEX_CNPJ = /\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}/;

/**
 * Higieniza o texto: remove espaços extras e converte para minúsculas.
 * @param {string} texto
 * @returns {string}
 */
function higienizar(texto) {
  if (typeof texto !== "string") return "";
  return texto.replace(/\s+/g, " ").trim().toLowerCase();
}

/**
 * Extrai o CNPJ do texto (somente dígitos).
 * @param {string} textoLimpo
 * @returns {string|null}
 */
function extrairCnpj(textoLimpo) {
  const match = textoLimpo.match(REGEX_CNPJ);
  if (!match) return null;
  return match[0].replace(/\D/g, "");
}

/**
 * Detecta a intenção do usuário com base em palavras-chave.
 * @param {string} textoLimpo
 * @returns {string}
 */
function detectarIntencao(textoLimpo) {
  for (const [intencao, palavras] of Object.entries(PALAVRAS_CHAVE)) {
    if (palavras.some((p) => textoLimpo.includes(p))) {
      return intencao;
    }
  }
  return INTENCOES.GERAL;
}

/**
 * Processa uma mensagem completa.
 * @param {string} mensagem
 * @returns {{ textoLimpo: string, cnpj: string|null, intencao: string }}
 */
function processar(mensagem) {
  const textoLimpo = higienizar(mensagem);
  const cnpj = extrairCnpj(textoLimpo);
  const intencao = detectarIntencao(textoLimpo);
  return { textoLimpo, cnpj, intencao };
}

module.exports = { processar, higienizar, extrairCnpj, detectarIntencao, INTENCOES };
