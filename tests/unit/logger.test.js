const ConversationLogger = require("../../src/logging/logger");

function criarFsMock(overrides = {}) {
  return {
    existsSync: jest.fn().mockReturnValue(true),
    mkdirSync: jest.fn(),
    appendFileSync: jest.fn(),
    ...overrides,
  };
}

describe("ConversationLogger — registrar()", () => {
  test("grava uma linha JSON com timestamp no arquivo configurado", () => {
    const fsMock = criarFsMock();
    const logger = new ConversationLogger({ filePath: "/tmp/teste.jsonl", fs: fsMock });

    const resultado = logger.registrar({ intencao: "vistoria", mensagem: "teste" });

    expect(resultado).toBe(true);
    expect(fsMock.appendFileSync).toHaveBeenCalledTimes(1);

    const [caminho, conteudo] = fsMock.appendFileSync.mock.calls[0];
    expect(caminho).toBe("/tmp/teste.jsonl");

    const linha = JSON.parse(conteudo.trim());
    expect(linha.intencao).toBe("vistoria");
    expect(linha.mensagem).toBe("teste");
    expect(linha).toHaveProperty("timestamp");
  });

  test("cria o diretório de destino quando ele não existe", () => {
    const fsMock = criarFsMock({ existsSync: jest.fn().mockReturnValue(false) });
    const logger = new ConversationLogger({ filePath: "/tmp/logs/teste.jsonl", fs: fsMock });

    logger.registrar({ intencao: "geral" });

    expect(fsMock.mkdirSync).toHaveBeenCalledWith("/tmp/logs", { recursive: true });
  });

  test("não recria o diretório quando ele já existe", () => {
    const fsMock = criarFsMock({ existsSync: jest.fn().mockReturnValue(true) });
    const logger = new ConversationLogger({ filePath: "/tmp/logs/teste.jsonl", fs: fsMock });

    logger.registrar({ intencao: "geral" });

    expect(fsMock.mkdirSync).not.toHaveBeenCalled();
  });

  test("retorna false e não lança exceção quando a escrita falha", () => {
    const fsMock = criarFsMock({
      appendFileSync: jest.fn().mockImplementation(() => {
        throw new Error("disco cheio");
      }),
    });
    const logger = new ConversationLogger({ filePath: "/tmp/teste.jsonl", fs: fsMock });

    expect(() => logger.registrar({ intencao: "geral" })).not.toThrow();
    expect(logger.registrar({ intencao: "geral" })).toBe(false);
  });

  test("usa caminho padrão (logs/conversas.jsonl) quando filePath não é fornecido", () => {
    const fsMock = criarFsMock();
    const logger = new ConversationLogger({ fs: fsMock });

    expect(logger.filePath).toContain("logs");
    expect(logger.filePath).toContain("conversas.jsonl");
  });

  test("usa o fs real (não injetado) quando nenhum é fornecido", () => {
    const logger = new ConversationLogger({ filePath: "/tmp/teste-fs-real.jsonl" });
    expect(typeof logger.fs.appendFileSync).toBe("function");
  });
});
