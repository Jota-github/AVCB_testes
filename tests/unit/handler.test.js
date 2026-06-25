const WebhookHandler = require("../../src/webhook/handler");

// Mocks dos clientes externos
const mockEnviarTexto = jest.fn().mockResolvedValue({ key: { id: "msg123" } });
const mockMarcarComoLida = jest.fn().mockResolvedValue({});
const mockGerarResposta = jest.fn();
const mockRegistrar = jest.fn();

const mockEvolution = {
  enviarTexto: mockEnviarTexto,
  marcarComoLida: mockMarcarComoLida,
};

const mockGroq = {
  gerarResposta: mockGerarResposta,
};

const mockLogger = {
  registrar: mockRegistrar,
};

function criarHandler() {
  return new WebhookHandler({
    evolutionClient: mockEvolution,
    groqClient: mockGroq,
    logger: mockLogger,
  });
}

const AGORA = Math.floor(Date.now() / 1000);

// Body de webhook válido para reuso nos testes
function bodyValido(overrides = {}) {
  return {
    instance: "bot",
    data: {
      key: { remoteJid: "5581999990000@s.whatsapp.net", id: "MSG_ID_001", fromMe: false },
      pushName: "João",
      messageTimestamp: AGORA,
      message: { conversation: "Preciso tirar o AVCB" },
      ...overrides.data,
    },
    ...overrides,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("WebhookHandler — extrairDados()", () => {
  const handler = criarHandler();

  test("extrai dados corretamente de um body válido", () => {
    const dados = handler.extrairDados(bodyValido());
    expect(dados.mensagem).toBe("Preciso tirar o AVCB");
    expect(dados.remoteJid).toBe("5581999990000@s.whatsapp.net");
    expect(dados.nomeUsuario).toBe("João");
    expect(dados.messageId).toBe("MSG_ID_001");
  });

  test("retorna null para mensagem própria do bot (fromMe = true)", () => {
    const body = bodyValido({ data: { key: { fromMe: true, remoteJid: "5581@s.whatsapp.net", id: "x" }, message: { conversation: "oi" }, pushName: "" } });
    expect(handler.extrairDados(body)).toBeNull();
  });

  test("retorna null para body sem campo data", () => {
    expect(handler.extrairDados({})).toBeNull();
  });

  test("retorna null para mensagem sem texto (ex: imagem sem legenda)", () => {
    const body = bodyValido({ data: { key: { remoteJid: "x", id: "y", fromMe: false }, messageTimestamp: AGORA, pushName: "", message: { imageMessage: {} } } });
    expect(handler.extrairDados(body)).toBeNull();
  });

  test("retorna null para mensagem de grupo (@g.us)", () => {
    const body = bodyValido({ data: { key: { remoteJid: "120363000000@g.us", id: "z", fromMe: false }, messageTimestamp: AGORA, pushName: "Grupo", message: { conversation: "oi grupo" } } });
    expect(handler.extrairDados(body)).toBeNull();
  });

  test("retorna null para mensagem antiga (backlog)", () => {
    const timestampAntigo = Math.floor(Date.now() / 1000) - 120; // 2 minutos atrás
    const body = bodyValido({ data: { key: { remoteJid: "5581@s.whatsapp.net", id: "w", fromMe: false }, messageTimestamp: timestampAntigo, pushName: "Antigo", message: { conversation: "mensagem velha" } } });
    expect(handler.extrairDados(body)).toBeNull();
  });
});

describe("WebhookHandler — processar() — caminho feliz", () => {
  test("envia resposta quando IA retorna resposta válida", async () => {
    const handler = criarHandler();
    mockGerarResposta.mockResolvedValue(
      "Para regularizar, acesse www.bombeiros.pe.gov.br e inicie o processo de *AVCB*."
    );

    const resultado = await handler.processar(bodyValido());

    expect(resultado.status).toBe("sucesso");
    expect(mockMarcarComoLida).toHaveBeenCalledTimes(1);
    expect(mockEnviarTexto).toHaveBeenCalledTimes(1);
    expect(mockEnviarTexto.mock.calls[0][1]).toContain("AVCB");
  });

  test("retorna status 'ignorado' para mensagem do próprio bot", async () => {
    const handler = criarHandler();
    const body = { instance: "bot", data: { key: { fromMe: true, remoteJid: "x", id: "y" }, message: { conversation: "oi" }, pushName: "" } };
    const resultado = await handler.processar(body);
    expect(resultado.status).toBe("ignorado");
    expect(mockEnviarTexto).not.toHaveBeenCalled();
  });
});

describe("WebhookHandler — processar() — caminho de erro", () => {
  test("envia mensagem de fallback quando IA lança exceção", async () => {
    const handler = criarHandler();
    mockGerarResposta.mockRejectedValue(new Error("Timeout na API Groq"));

    const resultado = await handler.processar(bodyValido());

    expect(resultado.status).toBe("erro_ia");
    expect(mockEnviarTexto).toHaveBeenCalledTimes(1);
    // Verifica que o fallback contém a URL oficial
    expect(mockEnviarTexto.mock.calls[0][1]).toContain("bombeiros.pe.gov.br");
  });

  test("envia fallback quando asserção falha (resposta vazia)", async () => {
    const handler = criarHandler();
    mockGerarResposta.mockResolvedValue(""); // Resposta vazia → falha nas asserções

    const resultado = await handler.processar(bodyValido());

    expect(resultado.status).toBe("fallback");
    expect(resultado.asercao.passou).toBe(false);
    expect(mockMarcarComoLida).not.toHaveBeenCalled();
    expect(mockEnviarTexto).toHaveBeenCalledWith(
      "5581999990000@s.whatsapp.net",
      expect.stringContaining("bombeiros.pe.gov.br")
    );
  });

  test("envia fallback quando resposta tem alucinação", async () => {
    const handler = criarHandler();
    mockGerarResposta.mockResolvedValue("Como modelo de linguagem, não tenho essa informação.");

    const resultado = await handler.processar(bodyValido());

    expect(resultado.status).toBe("fallback");
    expect(resultado.asercao.passou).toBe(false);
  });
});

describe("WebhookHandler — registro estruturado (logger)", () => {
  test("registra a interação completa quando a resposta é válida", async () => {
    const handler = criarHandler();
    mockGerarResposta.mockResolvedValue(
      "Para regularizar, acesse www.bombeiros.pe.gov.br e inicie o processo de *AVCB*."
    );

    await handler.processar(bodyValido());

    expect(mockRegistrar).toHaveBeenCalledTimes(1);
    const entrada = mockRegistrar.mock.calls[0][0];
    expect(entrada.messageId).toBe("MSG_ID_001");
    expect(entrada.telefone).toBe("5581999990000@s.whatsapp.net");
    expect(entrada.intencao).toBe("solicitacao_regularizacao");
    expect(entrada.asercao.passou).toBe(true);
  });

  test("também registra a interação quando a resposta cai em fallback", async () => {
    const handler = criarHandler();
    mockGerarResposta.mockResolvedValue("");

    await handler.processar(bodyValido());

    expect(mockRegistrar).toHaveBeenCalledTimes(1);
    expect(mockRegistrar.mock.calls[0][0].asercao.passou).toBe(false);
  });

  test("não registra nada quando a mensagem é ignorada (filtro de segurança)", async () => {
    const handler = criarHandler();
    const body = { instance: "bot", data: { key: { fromMe: true, remoteJid: "x", id: "y" }, message: { conversation: "oi" }, pushName: "" } };

    await handler.processar(body);

    expect(mockRegistrar).not.toHaveBeenCalled();
  });
});
