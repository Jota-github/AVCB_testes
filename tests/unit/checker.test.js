const { validar, LIMITE_CHARS, MINIMO_CHARS } = require("../../src/assertions/checker");

describe("Assertions — validar()", () => {

  describe("T1 — Resposta não vazia", () => {
    test("falha com string vazia", () => {
      const r = validar("");
      expect(r.passou).toBe(false);
      expect(r.erros.some((e) => e.includes("T1_FALHA"))).toBe(true);
    });

    test("falha com apenas espaços", () => {
      const r = validar("   ");
      expect(r.passou).toBe(false);
      expect(r.erros.some((e) => e.includes("T1_FALHA"))).toBe(true);
    });

    test("falha com null", () => {
      const r = validar(null);
      expect(r.passou).toBe(false);
    });
  });

  describe("T2 — Tamanho máximo", () => {
    test(`falha com resposta acima de ${LIMITE_CHARS} caracteres`, () => {
      const respostaLonga = "a".repeat(LIMITE_CHARS + 1);
      const r = validar(respostaLonga);
      expect(r.passou).toBe(false);
      expect(r.erros.some((e) => e.includes("T2_FALHA"))).toBe(true);
    });

    test(`passa com resposta exatamente no limite de ${LIMITE_CHARS} caracteres`, () => {
      const respostaNoLimite = "a".repeat(LIMITE_CHARS);
      const r = validar(respostaNoLimite);
      expect(r.erros.some((e) => e.includes("T2_FALHA"))).toBe(false);
    });
  });

  describe("T3 — Sem alucinações", () => {
    test("falha com frase 'como modelo de linguagem'", () => {
      const r = validar("Como modelo de linguagem, não posso garantir isso.");
      expect(r.passou).toBe(false);
      expect(r.erros.some((e) => e.includes("T3_FALHA"))).toBe(true);
    });

    test("falha com frase 'não tenho acesso'", () => {
      const r = validar("Eu não tenho acesso a essa informação.");
      expect(r.passou).toBe(false);
      expect(r.erros.some((e) => e.includes("T3_FALHA"))).toBe(true);
    });

    test("falha com frase 'sou apenas uma ia'", () => {
      const r = validar("Sou apenas uma IA e não posso ajudar com isso.");
      expect(r.passou).toBe(false);
      expect(r.erros.some((e) => e.includes("T3_FALHA"))).toBe(true);
    });

    test("não é case-sensitive na detecção", () => {
      const r = validar("COMO MODELO DE LINGUAGEM não sei responder.");
      expect(r.erros.some((e) => e.includes("T3_FALHA"))).toBe(true);
    });
  });

  describe("T4 — Conteúdo mínimo", () => {
    test(`falha com resposta abaixo de ${MINIMO_CHARS} caracteres`, () => {
      const r = validar("ok");
      expect(r.passou).toBe(false);
      expect(r.erros.some((e) => e.includes("T4_FALHA"))).toBe(true);
    });

    test(`passa com resposta de exatamente ${MINIMO_CHARS} caracteres`, () => {
      const r = validar("a".repeat(MINIMO_CHARS));
      expect(r.erros.some((e) => e.includes("T4_FALHA"))).toBe(false);
    });
  });

  describe("Resposta válida — todos os testes passam", () => {
    const respostaValida =
      "Para regularizar sua edificação junto ao *CBMPE*, acesse o portal www.bombeiros.pe.gov.br e inicie o processo de AVCB ou CLCB conforme o risco da sua edificação.";

    test("retorna passou = true", () => {
      expect(validar(respostaValida).passou).toBe(true);
    });

    test("retorna 0 erros", () => {
      expect(validar(respostaValida).erros).toHaveLength(0);
    });

    test("retorna testes 4/4", () => {
      expect(validar(respostaValida).testes).toBe("4/4");
    });

    test("retorna resumo com TODOS OS TESTES PASSARAM", () => {
      expect(validar(respostaValida).resumo).toContain("TODOS OS TESTES PASSARAM");
    });
  });

  describe("Múltiplas falhas", () => {
    test("acumula erros T1 e T4 para string vazia", () => {
      const r = validar("");
      // T1 e T4 devem falhar juntos
      expect(r.erros.length).toBeGreaterThanOrEqual(2);
      expect(r.testes).not.toBe("4/4");
    });
  });
});
