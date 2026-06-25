#!/usr/bin/env node
/**
 * Calcula métricas de uso real a partir do log estruturado
 * (logs/conversas.jsonl) e, se disponível, da planilha de anotação
 * manual (logs/anotacoes.csv) gerada por gerar_planilha_anotacao.js.
 *
 * Métricas automáticas (não exigem anotação manual):
 *   - total de mensagens processadas
 *   - distribuição de intenção detectada
 *   - taxa de fallback (asercao.passou === false)
 *   - taxa de bloqueio específico por alucinação (erro T3_FALHA)
 *
 * Métrica que exige anotação manual prévia:
 *   - acurácia da classificação de intenção (detectada vs. correta)
 *   - matriz de confusão simples
 *
 * Uso:
 *   node scripts/metricas.js [caminho-do-log] [caminho-das-anotacoes]
 */

const fs = require("fs");
const path = require("path");
const readline = require("readline");

const LOG_PADRAO = path.join(process.cwd(), "logs", "conversas.jsonl");
const ANOTACOES_PADRAO = path.join(process.cwd(), "logs", "anotacoes.csv");

async function lerLog(caminho) {
  const registros = [];
  if (!fs.existsSync(caminho)) return registros;

  const entrada = readline.createInterface({ input: fs.createReadStream(caminho) });
  for await (const linha of entrada) {
    if (!linha.trim()) continue;
    try {
      registros.push(JSON.parse(linha));
    } catch {
      // ignora linha corrompida
    }
  }
  return registros;
}

function parseCsvLinha(linha) {
  // Parser simples, suficiente para o CSV gerado por gerar_planilha_anotacao.js
  const campos = [];
  let atual = "";
  let dentroDeAspas = false;

  for (let i = 0; i < linha.length; i++) {
    const c = linha[i];
    if (c === '"') {
      if (dentroDeAspas && linha[i + 1] === '"') {
        atual += '"';
        i++;
      } else {
        dentroDeAspas = !dentroDeAspas;
      }
    } else if (c === "," && !dentroDeAspas) {
      campos.push(atual);
      atual = "";
    } else {
      atual += c;
    }
  }
  campos.push(atual);
  return campos;
}

function lerAnotacoes(caminho) {
  if (!fs.existsSync(caminho)) return null;

  const linhas = fs
    .readFileSync(caminho, "utf-8")
    .split("\n")
    .filter((l) => l.trim());
  const [, ...resto] = linhas; // descarta cabeçalho
  const mapa = new Map();

  for (const linha of resto) {
    const [messageId, , , intencaoCorreta] = parseCsvLinha(linha);
    if (messageId && intencaoCorreta && intencaoCorreta.trim()) {
      mapa.set(messageId, intencaoCorreta.trim());
    }
  }
  return mapa;
}

function formatarPct(num, total) {
  if (total === 0) return "0.0%";
  return `${((num / total) * 100).toFixed(1)}%`;
}

async function main() {
  const caminhoLog = process.argv[2] || LOG_PADRAO;
  const caminhoAnotacoes = process.argv[3] || ANOTACOES_PADRAO;

  const registros = await lerLog(caminhoLog);

  if (registros.length === 0) {
    console.log(`Nenhum registro encontrado em ${caminhoLog}.`);
    console.log("Processe algumas mensagens reais (npm start + webhook ativo) antes de calcular métricas.");
    return;
  }

  const total = registros.length;
  const distribuicaoIntencao = {};
  let totalFallback = 0;
  let totalAlucinacao = 0;

  for (const r of registros) {
    distribuicaoIntencao[r.intencao] = (distribuicaoIntencao[r.intencao] || 0) + 1;
    if (r.asercao && r.asercao.passou === false) {
      totalFallback += 1;
      const temAlucinacao = (r.asercao.erros || []).some((e) => e.startsWith("T3_FALHA"));
      if (temAlucinacao) totalAlucinacao += 1;
    }
  }

  console.log("=== Métricas de uso real — whatsapp-cbmpe ===\n");
  console.log(`Total de mensagens processadas: ${total}\n`);

  console.log("Distribuição de intenção detectada:");
  for (const [intencao, qtd] of Object.entries(distribuicaoIntencao)) {
    console.log(`  ${intencao.padEnd(16)} ${qtd}  (${formatarPct(qtd, total)})`);
  }

  console.log(`\nTaxa de fallback: ${totalFallback}/${total} (${formatarPct(totalFallback, total)})`);
  console.log(
    `Taxa de bloqueio por alucinação (T3): ${totalAlucinacao}/${total} (${formatarPct(totalAlucinacao, total)})`
  );

  const anotacoes = lerAnotacoes(caminhoAnotacoes);
  if (!anotacoes || anotacoes.size === 0) {
    console.log(
      `\n[acurácia de intenção não calculada — preencha ${caminhoAnotacoes} (rode gerar_planilha_anotacao.js) e execute de novo]`
    );
    return;
  }

  let acertos = 0;
  let comparados = 0;
  const matrizConfusao = {};

  for (const r of registros) {
    const correta = anotacoes.get(r.messageId);
    if (!correta) continue;
    comparados += 1;
    if (correta === r.intencao) acertos += 1;

    matrizConfusao[correta] = matrizConfusao[correta] || {};
    matrizConfusao[correta][r.intencao] = (matrizConfusao[correta][r.intencao] || 0) + 1;
  }

  console.log(
    `\nAcurácia de intenção (sobre ${comparados} mensagens anotadas): ${formatarPct(acertos, comparados)}`
  );
  console.log("\nMatriz de confusão (linha = intenção correta, valores = intenção detectada):");
  for (const [correta, detectadas] of Object.entries(matrizConfusao)) {
    const linha = Object.entries(detectadas)
      .map(([intencao, qtd]) => `${intencao}=${qtd}`)
      .join(", ");
    console.log(`  ${correta.padEnd(16)} -> ${linha}`);
  }
}

main();
