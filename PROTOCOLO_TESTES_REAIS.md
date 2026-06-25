# Protocolo de Coleta de Dados Reais — whatsapp-cbmpe

Este documento descreve como transformar o chatbot, hoje validado apenas por testes unitários, em uma fonte de métricas de uso real (taxa de acerto de intenção, taxa de fallback, taxa de bloqueio por alucinação) — a lacuna apontada na revisão do artigo.

## 0. O que já está pronto no código

- `src/logging/logger.js`: grava cada interação processada em `logs/conversas.jsonl` (uma linha JSON por mensagem), incluindo `messageId`, intenção detectada, CNPJ extraído, resposta da IA e resultado da camada de asserções.
- `scripts/gerar_planilha_anotacao.js`: lê `logs/conversas.jsonl` e gera `logs/anotacoes.csv` com uma coluna `intencao_correta` vazia, para anotação manual.
- `scripts/metricas.js`: lê o log e (se a planilha estiver anotada) calcula automaticamente:
  - distribuição de intenção detectada
  - taxa de fallback
  - taxa de bloqueio específico por alucinação (regra T3)
  - acurácia de intenção e matriz de confusão (exige anotação manual)
- `logs/` está no `.gitignore` — os logs contêm telefone, nome e CNPJ de pessoas reais e **não devem ir para o repositório nem para o artigo sem anonimização**.

Comandos:
```bash
npm run logs:anotar     # gera logs/anotacoes.csv a partir do log atual
npm run logs:metricas   # calcula as métricas (com ou sem anotação)
```

## 1. Antes de reativar — checklist de segurança

Não pule esta etapa. Foi a ausência dela que causou o incidente de envio em massa.

- [ ] `npm test` passando 100% (atualmente 53/53, cobertura 98,9% linhas)
- [ ] Confirmar em `src/webhook/handler.js` que os dois filtros estão ativos: mensagens de grupo (`@g.us`) e mensagens com `messageTimestamp` há mais de 30s
- [ ] `.env` com `EVOLUTION_INSTANCE=bot` (instância correta, não `atendente`)
- [ ] Decidir **antes** de subir o Docker quem vai testar e o que vai mandar (Seção 3) — não reative achando que "já configura e vê o que acontece"

## 2. Reativando a infraestrutura

1. `docker compose up -d` no diretório do projeto n8n/Evolution.
2. Confirmar que o container da Evolution API subiu: `docker ps` deve listar o serviço saudável.
3. Checar o estado real da conexão da instância (`connectionStatus` salvo no banco pode estar desatualizado):
   ```
   curl.exe -X GET http://localhost:8080/instance/connectionState/bot -H "apikey: evolution_api_key_12345"
   ```
   Se não vier `"state":"open"`, gerar QR Code novo e escanear.
4. Confirmar `.env` com `DRY_RUN=true` (modo simulação ativo por padrão — ver Seção 2.1).
5. Subir o servidor Node: dentro de `whatsapp-cbmpe/`, `npm start`. O log deve mostrar `Modo: DRY_RUN (simulação...)`.
6. Reconfigurar o webhook da instância `bot` apontando para `http://host.docker.internal:3000/webhook`, com `enabled: true` no corpo da requisição.
7. Observar o terminal do `npm start` por alguns segundos após reconfigurar o webhook — com 51 mil mensagens históricas na instância, é esperado que a Evolution tente sincronizar parte do backlog. Cada uma deve aparecer como `status: "ignorado"` (filtro de timestamp), sem nenhuma linha `[DRY_RUN] enviaria...`. Se aparecer `[DRY_RUN] enviaria para <número de terceiro>`, **pare e revise o filtro antes de continuar** — em modo dry-run isso não manda nada de verdade, mas indica que o filtro deixaria passar em produção.

### 2.1 Saindo do modo DRY_RUN

Só depois do passo 7 ter ficado limpo (backlog todo ignorado, nenhum "enviaria" para número que não foi você testando):

1. Pare o servidor (`Ctrl+C`).
2. No `.env`, mude `DRY_RUN=true` para `DRY_RUN=false`.
3. `npm start` de novo — o log deve mostrar `Modo: ENVIO REAL`.
4. Teste manual único antes de liberar para qualquer outra pessoa: mande uma mensagem de um número pessoal, confirme que só aquele número recebeu resposta e que `logs/conversas.jsonl` tem exatamente uma linha nova.

## 3. Protocolo de coleta

- **Quem testa:** vocês quatro + colegas de turma dispostos a simular dúvidas de munícipe. Não usar números de terceiros sem aviso prévio.
- **O quê mandar:** pelo menos 20-30 mensagens por pessoa, cobrindo de propósito as 5 categorias (`solicitacao_regularizacao`, `agendamento_vistoria`, `calculo_risco_edificacao`, `duvida_processo`, `duvida_geral`) e alguns casos ambíguos/fora do domínio.
- **Tamanho mínimo da amostra:** 100-150 mensagens no total, para qualquer percentual ter algum peso estatístico.
- **Janela de tempo:** definir um início e um fim (ex.: uma semana corrida) e parar de coletar depois disso — evita amostra enviesada por quem testou mais.
- **Aviso aos participantes:** antes de testarem, avise que as mensagens serão registradas (texto, intenção detectada, resposta da IA) para fins de avaliação acadêmica, e que dados serão anonimizados antes de qualquer publicação.

## 4. Anotação manual (ground truth)

Depois da janela de coleta:

1. `npm run logs:anotar` → gera `logs/anotacoes.csv`.
2. Abra o CSV (Excel/LibreOffice/Google Sheets) e preencha `intencao_correta` para cada linha, usando o julgamento humano de qual seria a intenção real da mensagem (um dos 5 valores acima).
3. Idealmente, dois de vocês anotam independentemente uma amostra (~20%) e comparam, para ter uma noção do quanto a anotação é consistente entre pessoas — isso pode até virar uma frase no artigo.
4. `npm run logs:metricas` → agora calcula acurácia e matriz de confusão.

## 5. LGPD — antes de publicar qualquer exemplo

- Não citar números de telefone, nomes reais ou CNPJs reais no artigo.
- Se forem citar uma mensagem de exemplo, troque dados identificáveis por placeholders (`[nome]`, `[telefone]`, `[CNPJ]`).
- `logs/` não deve ser commitado nem anexado ao artigo — já está no `.gitignore`.

## 6. O que reportar no artigo

Com os dados coletados, a Seção de Limitações do artigo pode ser substituída por uma Seção de Resultados de Avaliação Real, reportando:

- N total de mensagens e período de coleta
- Distribuição de intenção (tabela)
- Taxa de fallback (%)
- Taxa de bloqueio por alucinação (%)
- Acurácia de classificação de intenção vs. anotação manual (%) + matriz de confusão
- Discussão honesta de qualquer divergência entre os anotadores (se aplicável)
