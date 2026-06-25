#!/usr/bin/env node
/**
 * Gera uma planilha (CSV) para anotação manual de ground truth.
 *
 * Lê o log estruturado (logs/conversas.jsonl, gravado pelo
 * ConversationLogger) e produz uma linha por mensagem processada,
 * com a coluna `intencao_correta` vazia para ser preenchida
 * manualmente por uma pessoa — é essa coluna preenchida à mão que
 * depois permite calcular a acurácia real do classificador
 * (ver scripts/metricas.js).
 *
 * Uso:
 *   node scripts/gerar_planilha_anotacao.js [caminho-do-log] [caminho-de-saida]
 */

const fs = require("fs");
const path = require("path");
const readline = require("readline");

const LOG_PADRAO = path.join(process.cwd(), "logs", "conversas.jsonl");
const SAIDA_PADRAO = path.join(process.cwd(), "logs", "anotacoes.csv");

function escaparCsv(valor) {
  const texto = String(valor ?? "");
  if (/[",\n]/.test(texto)) {
    return `"${texto.replace(/"/g, '""')}"`;
  }
  return texto;
}

async function gerar(caminhoLog, caminhoSaida) {
  if (!fs.existsSync(caminhoLog)) {
    console.error(`Arquivo de log não encontrado: ${caminhoLog}`);
    console.error(
      "Rode o servidor (npm start), processe algumas mensagens reais e tente novamente."
    );
    process.exitCode = 1;
    return;
  }

  const linhasCsv = ["messageId,mensagem,intencao_detectada,intencao_correta,observacoes"];
  const entrada = readline.createInterface({ input: fs.createReadStream(caminhoLog) });

  let total = 0;
  for await (const linha of entrada) {
    if (!linha.trim()) continue;
    let registro;
    try {
      registro = JSON.parse(linha);
    } catch {
      continue; // ignora linha corrompida no log
    }
    total += 1;
    linhasCsv.push(
      [
        escaparCsv(registro.messageId),
        escaparCsv(registro.mensagem),
        escaparCsv(registro.intencao),
        "", // intencao_correta — preencher manualmente com um dos valores:
        //    regularizacao | vistoria | risco | processo | geral
        "", // observacoes (opcional)
      ].join(",")
    );
  }

  fs.mkdirSync(path.dirname(caminhoSaida), { recursive: true });
  fs.writeFileSync(caminhoSaida, linhasCsv.join("\n") + "\n");

  console.log(`${total} mensagens exportadas para ${caminhoSaida}`);
  console.log(
    "Abra o CSV, preencha a coluna 'intencao_correta' para cada linha e rode 'npm run logs:metricas' de novo."
  );
}

const caminhoLog = process.argv[2] || LOG_PADRAO;
const caminhoSaida = process.argv[3] || SAIDA_PADRAO;

gerar(caminhoLog, caminhoSaida);
