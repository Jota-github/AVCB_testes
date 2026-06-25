const { processar, higienizar, extrairCnpj, detectarIntencao, INTENCOES } = require("../../src/nlp/triagem");

describe("NLP — higienizar()", () => {
  test("remove espaços extras e converte para minúsculas", () => {
    expect(higienizar("  Olá   MUNDO  ")).toBe("olá mundo");
  });

  test("retorna string vazia para input inválido", () => {
    expect(higienizar(null)).toBe("");
    expect(higienizar(undefined)).toBe("");
    expect(higienizar(123)).toBe("");
  });

  test("não altera texto já limpo", () => {
    expect(higienizar("texto limpo")).toBe("texto limpo");
  });
});

describe("NLP — extrairCnpj()", () => {
  test("extrai CNPJ formatado", () => {
    expect(extrairCnpj("meu cnpj é 12.345.678/0001-90")).toBe("12345678000190");
  });

  test("extrai CNPJ sem formatação", () => {
    expect(extrairCnpj("cnpj 12345678000190")).toBe("12345678000190");
  });

  test("retorna null se não houver CNPJ", () => {
    expect(extrairCnpj("quero regularizar minha empresa")).toBeNull();
  });

  test("retorna null para string vazia", () => {
    expect(extrairCnpj("")).toBeNull();
  });
});

describe("NLP — detectarIntencao()", () => {
  test("detecta intenção de regularização com 'avcb'", () => {
    expect(detectarIntencao("preciso tirar o avcb")).toBe(INTENCOES.REGULARIZACAO);
  });

  test("detecta intenção de regularização com 'alvará'", () => {
    expect(detectarIntencao("quero renovar meu alvará")).toBe(INTENCOES.REGULARIZACAO);
  });

  test("detecta intenção de vistoria", () => {
    expect(detectarIntencao("preciso agendar uma vistoria")).toBe(INTENCOES.VISTORIA);
  });

  test("detecta intenção de cálculo de risco", () => {
    expect(detectarIntencao("qual o grau de risco do meu imóvel")).toBe(INTENCOES.RISCO);
  });

  test("detecta intenção de dúvida de processo", () => {
    expect(detectarIntencao("qual o prazo para regularização")).toBe(INTENCOES.PROCESSO);
  });

  test("retorna dúvida geral para mensagem genérica", () => {
    expect(detectarIntencao("olá, boa tarde")).toBe(INTENCOES.GERAL);
  });

  test("é case-insensitive (entrada já em minúsculas pelo higienizar)", () => {
    expect(detectarIntencao("clcb para minha loja")).toBe(INTENCOES.REGULARIZACAO);
  });
});

describe("NLP — processar()", () => {
  test("retorna objeto completo com todos os campos", () => {
    const resultado = processar("Preciso do AVCB para meu estabelecimento");
    expect(resultado).toHaveProperty("textoLimpo");
    expect(resultado).toHaveProperty("cnpj");
    expect(resultado).toHaveProperty("intencao");
  });

  test("processa mensagem com CNPJ e intenção de processo", () => {
    const resultado = processar("quero regularizar, meu cnpj é 12.345.678/0001-90");
    expect(resultado.cnpj).toBe("12345678000190");
    // "regularizar" é dúvida sobre processo; pedidos de alvará/AVCB/CLCB → REGULARIZACAO
    expect(resultado.intencao).toBe(INTENCOES.PROCESSO);
  });

  test("trata mensagem vazia sem erros", () => {
    const resultado = processar("");
    expect(resultado.textoLimpo).toBe("");
    expect(resultado.cnpj).toBeNull();
    expect(resultado.intencao).toBe(INTENCOES.GERAL);
  });
});
