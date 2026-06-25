require("dotenv").config();
const express = require("express");
const WebhookHandler = require("./webhook/handler");

const app = express();
app.use(express.json());

const handler = new WebhookHandler();

app.post("/webhook", async (req, res) => {
  try {
    const resultado = await handler.processar(req.body);
    res.json({ ok: true, ...resultado });
  } catch (err) {
    console.error("[ERRO]", err.message);
    res.status(500).json({ ok: false, erro: err.message });
  }
});

app.get("/health", (_, res) => res.json({ status: "ok" }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`);
  console.log(
    process.env.DRY_RUN === "true"
      ? "Modo: DRY_RUN (simulação — nenhuma mensagem real será enviada)"
      : "Modo: ENVIO REAL (mensagens serão enviadas de verdade)"
  );
});
