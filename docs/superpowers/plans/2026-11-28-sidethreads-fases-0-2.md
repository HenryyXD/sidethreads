# SideThreads — Fases 0–2 (mockups, spike, MVP) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entregar os 2 mockups visuais, provar o motor (CLI pelo plano + contexto por âncora) e construir o MVP: projetos, canvas, thread vertical, ramos recursivos, cards arrastáveis com posição salva, streaming com parar.

**Architecture:** Monorepo npm workspaces: `shared/` (tipos + lógica pura: contexto, layout, tokens), `server/` (Fastify + `node:sqlite` + provider do CLI + SSE), `web/` (React + Vite + React Flow). O servidor guarda a árvore; a cada pergunta monta o caminho até a raiz e chama `claude -p` numa pasta temporária vazia.

**Tech Stack:** Node ≥22.5, TypeScript, Fastify, node:sqlite, Vitest, React, Vite, Tailwind, shadcn/ui, Framer Motion, @xyflow/react, react-markdown + Shiki.

**Spec:** `docs/superpowers/specs/2026-11-28-sidethreads-design.md`

Fases 3–5 (citação/recolher/organizar/busca/exportar, sincronização, release) terão plano próprio após este.

## Global Constraints

- `"engines": { "node": ">=22.5" }` em todos os package.json; nada de `npm -g`, nenhuma dependência nativa compilada (usar `node:sqlite`).
- Servidor escuta só em `127.0.0.1`, porta padrão `4317` (web dev: `5173`, proxy `/api` → 4317).
- Dados: `SIDETHREADS_DATA_DIR` ?? (`NODE_ENV==='production'` ? `~/.sidethreads` : `<repo>/.data`). `.data/` no `.gitignore`.
- Processo filho do CLI: ambiente sem `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `CLAUDE_CODE_USE_BEDROCK`, `CLAUDE_CODE_USE_VERTEX`; `cwd` = pasta temporária nova e vazia, apagada ao fim; nunca `--bare`; nunca `shell: true` com texto do usuário; prompt via stdin em UTF-8.
- Nunca ler `~/.claude/.credentials.json` nem nada fora de `${CLAUDE_CONFIG_DIR ?? ~/.claude}/projects/` (fase 4); nunca escrever lá.
- Nome/logo sem "Claude" ou marca da Anthropic. Texto permitido: "funciona com o Claude Code".
- Nenhuma telemetria, nenhuma requisição de rede além do próprio CLI.
- Concorrência: 1 stream por coluna, 3 no app; o restante em fila.
- Nenhum card existente muda de posição e a câmera nunca se move sem ação do usuário.
- Interface com strings via i18n (`pt-BR`, `en`) desde o primeiro componente.
- Licença MIT. Sem Playwright no MVP.
- Commits terminam com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Acentos e emoji no prompt no Windows**: a pergunta "Explique a ação do coração 💡" chega ao modelo intacta (stdin em UTF-8, sem a codepage do console). Teste na Task 4.
2. **Caminho com espaço**: `C:\Users\Jane Doe\...` como home, temp e caminho do executável `claude.cmd` funcionam. Teste na Task 4 (spawn args sem shell).
3. **CLI ausente, deslogado ou com limite atingido**: o card mostra o erro legível e "Tentar de novo", sem travar a coluna. Teste na Task 6 (provider falso emitindo erro) e na Task 4 (classificação do erro).
4. **Parar no meio**: mata a árvore do processo (Windows: `taskkill /T /F`), salva o parcial como `stopped` e libera a vaga da fila. Teste na Task 6.
5. **Servidor reiniciado no meio de um stream**: ao subir, os cards `streaming` viram `stopped`. Teste na Task 5.

---

## Fase 0 — Mockups

### Task 1: Direção visual A — "Grafite" (tipo tldraw/Linear: sóbria, densa, precisa)

**Files:**
- Create: `mockups/a-grafite.html`

Requisitos (spec §11): HTML único, CSS/JS inline, abre via `file://`, fontes via `@font-face` do sistema ou Google Fonts com fallback. Conteúdo:
- Barra lateral: 3 projetos ("Estudos de física", "Pesquisa: mercado de energia", "Livro: Sapiens"), o primeiro aberto com 3 canvas.
- Thread principal vertical com 5 cards sobre "Por que o céu é azul?" → espalhamento de Rayleigh → pôr do sol → por que não violeta → atmosfera de Marte.
- No card 2, o trecho "proporcional a 1/λ⁴" fica destacado. Dele sai uma seta curva para o ramo à direita ("O que significa 1/λ⁴ na prática?", 2 cards). Do card 2 do ramo sai um sub-ramo ("E o espalhamento de Mie?", 1 card).
- O último card do sub-ramo está em streaming: cursor piscando e shimmer no texto.
- Minimapa no canto, controles de zoom, pílula "Nova resposta ↓" visível.
- Campo de pergunta fixo embaixo com "Respondendo em: Ramo 1/λ⁴ ↳ Sub-ramo Mie", seletor de modelo e botão enviar/parar.
- Botão de tema escuro/claro funcional (escuro é o padrão).
- Bolha "Perguntar sobre isso" visível sobre uma seleção simulada.

- [ ] **Step 1: Escrever `mockups/a-grafite.html`** com a paleta neutra (zinco), um acento frio, setas finas e cards de canto 10px.
- [ ] **Step 2: Verificar** abrindo no navegador embutido, nos dois temas: nada sobreposto, setas saindo do trecho certo, texto legível nos dois temas.
- [ ] **Step 3: Commit** `feat(mockups): direção A grafite`

### Task 2: Direção visual B — "Aurora" (tipo Flowith/Slashspace: mais expressiva, vidro e gradientes)

**Files:**
- Create: `mockups/b-aurora.html`, `mockups/index.html` (links para A e B)

Mesmo conteúdo e requisitos da Task 1. Diferenças: fundo com malha de pontos e brilho suave, cards translúcidos (backdrop-blur), cor por ramo (a thread principal neutra, cada ramo com o seu matiz na borda e na seta), setas mais grossas com gradiente, tipografia com mais contraste de tamanhos.

- [ ] **Step 1: Escrever `mockups/b-aurora.html` e `mockups/index.html`**
- [ ] **Step 2: Verificar** no navegador embutido nos dois temas.
- [ ] **Step 3: Commit** `feat(mockups): direção B aurora` e **parar para a escolha do usuário** (as Tasks 3 e 4 podem seguir enquanto isso).

---

## Fase 1 — Spike (portão)

### Task 3: Monorepo + montagem de contexto

**Files:**
- Create: `package.json` (workspaces `shared`, `server`, `web`; scripts `dev`, `test`, `typecheck`), `tsconfig.base.json`, `.gitignore`, `LICENSE` (MIT), `vitest.workspace.ts`
- Create: `shared/package.json`, `shared/src/types.ts`, `shared/src/context.ts`, `shared/src/tokens.ts`, `shared/src/index.ts`
- Test: `shared/test/context.test.ts`, `shared/test/tokens.test.ts`

**Interfaces:**
- Produces (`shared/src/types.ts`):
  ```ts
  type CardStatus = 'queued' | 'streaming' | 'done' | 'stopped' | 'error';
  type Origin = 'native' | 'imported';
  interface CardNode { id: string; parentId: string | null; columnId: string;
    question: string; answer: string; toolSummary: string | null; status: CardStatus; }
  interface ColumnInfo { id: string; anchorCardId: string | null; quoteText: string | null; }
  interface ContextMessage { role: 'user' | 'assistant'; text: string; }
  ```
- Produces (`shared/src/context.ts`):
  `ancestorPath(cards: Map<string, CardNode>, fromId: string): CardNode[]` (raiz → fromId, inclusive);
  `buildContext(cards, columns: Map<string, ColumnInfo>, fromId: string | null, question: string, quote: string | null): ContextMessage[]`
  Regras: para cada card do caminho → `user`(question, prefixada por `> quote\n\n` se ele é o primeiro de uma coluna com `quoteText`) e `assistant`(answer + `\n\n[ferramentas: toolSummary]` se houver). Cards com status `error`/`queued` são pulados; cards `stopped` entram com o parcial. Por último, `user`(question nova, prefixada por `> quote` se houver).
- Produces (`shared/src/tokens.ts`): `estimateTokens(msgs: ContextMessage[]): number` = `ceil(totalChars / 4)`.

- [ ] **Step 1: Escrever os testes que falham** em `shared/test/context.test.ts`. Use uma árvore fixa: principal `m1→m2→m3→m4`, ramo R (âncora `m2`, quote "1/λ⁴") `r1→r2`, sub-ramo S (âncora `r1`) `s1`, ramo irmão Q (âncora `m2`) `q1`.
  - `buildContext(..., 'r2', 'nova?', null)` → textos em ordem `[m1.q, m1.a, m2.q, m2.a, "> 1/λ⁴\n\n"+r1.q, r1.a, r2.q, r2.a, "nova?"]`; não contém `m3`, `m4`, `q1`, `s1`.
  - `buildContext(..., 's1', ...)` contém `r1` e não contém `r2` (corte na âncora).
  - `buildContext(..., 'm4', ...)` não contém nenhum `r*`, `s*` nem `q*` (o ramo não sobe para o pai).
  - `buildContext(..., null, 'oi', null)` → `[{role:'user', text:'oi'}]`.
  - Um card com `toolSummary: 'Read ×3'` gera um assistant terminando em `[ferramentas: Read ×3]`.
  - Um card `error` no caminho é pulado; um `stopped` entra com o parcial.
  - Com quote nova: o último user começa com `"> trecho\n\n"`.
- [ ] **Step 2: Rodar** `npm test -w shared`. Esperado: FAIL (módulo inexistente).
- [ ] **Step 3: Implementar** `types.ts`, `context.ts`, `tokens.ts` (e o scaffold raiz). `ancestorPath` lança `Error('card not found')` para um id desconhecido e detecta ciclo (lança).
- [ ] **Step 4: Rodar** `npm test -w shared` → PASS, e `npm run typecheck` → sem erros.
- [ ] **Step 5: Commit** `feat(shared): montagem de contexto por ancestrais`

### Task 4: Provider do Claude Code CLI + spike real

**Files:**
- Create: `server/package.json`, `server/tsconfig.json`
- Create: `server/src/provider/types.ts`, `server/src/provider/cliArgs.ts`, `server/src/provider/streamEvents.ts`, `server/src/provider/claudeCli.ts`, `server/src/provider/locateCli.ts`, `server/src/provider/promptFormat.ts`
- Create: `server/scripts/spike.ts` (manual, `npm run spike -w server`)
- Test: `server/test/provider/cliArgs.test.ts`, `server/test/provider/streamEvents.test.ts`, `server/test/provider/promptFormat.test.ts`, `server/test/fixtures/stream-*.jsonl`
- Create: `docs/spike-cli.md` (resultado do spike: flags confirmadas, formato do stream, decisão do formato de histórico)

**Interfaces:**
- Consumes: `ContextMessage` (Task 3).
- Produces (`types.ts`):
  ```ts
  type ProviderEvent =
    | { type: 'meta'; model?: string; authSource: 'plan' | 'api-key' | 'unknown' }
    | { type: 'delta'; text: string }
    | { type: 'done' }
    | { type: 'error'; kind: 'not-installed' | 'not-logged-in' | 'rate-limited' | 'api-key-env' | 'unknown'; message: string };
  interface StreamRequest { messages: ContextMessage[]; model: string; signal: AbortSignal; }
  interface ModelProvider { id: string; stream(req: StreamRequest): AsyncIterable<ProviderEvent>; }
  ```
- Produces (`cliArgs.ts`): `buildCliArgs(model: string): string[]`; `buildChildEnv(env: NodeJS.ProcessEnv): { env: NodeJS.ProcessEnv; removed: string[] }`.
- Produces (`streamEvents.ts`): `parseStreamLine(line: string): ProviderEvent[]` (linha inválida → `[]`; tipos desconhecidos → `[]`).
- Produces (`promptFormat.ts`): `formatPrompt(msgs: ContextMessage[]): { systemAppend: string; stdin: string }`.
- Produces (`locateCli.ts`): `locateCli(): Promise<{ path: string; version: string } | null>`.
- Produces (`claudeCli.ts`): `class ClaudeCodeCliProvider implements ModelProvider` e `export const removedEnvAtBoot: string[]`.

- [ ] **Step 1: Capturar fixtures reais.** Rodar uma vez à mão, numa pasta temporária vazia, `echo "diga oi" | claude -p --output-format stream-json --include-partial-messages --verbose --no-session-persistence --tools "" --setting-sources "" --strict-mcp-config --disable-slash-commands --model haiku` e salvar a saída em `server/test/fixtures/stream-ok.jsonl`. Registrar em `docs/spike-cli.md` os nomes reais dos eventos (`system/init`, `stream_event` com `content_block_delta`, `result`) e o campo de origem da autenticação (`apiKeySource`). Se alguma flag for recusada, ajustar contra `claude --help` e a doc da CLI, e anotar a diferença.
- [ ] **Step 2: Escrever os testes que falham.**
  - `buildCliArgs('sonnet')` contém `-p`, `--output-format`/`stream-json`, `--include-partial-messages`, `--verbose`, `--no-session-persistence`, `--tools`/`""`, `--setting-sources`/`""`, `--strict-mcp-config`, `--disable-slash-commands`, `--model`/`sonnet`, e **não** contém `--bare`.
  - `buildChildEnv({ANTHROPIC_API_KEY:'x', ANTHROPIC_AUTH_TOKEN:'y', PATH:'p'})` → env sem as duas chaves, com `PATH`; `removed` = `['ANTHROPIC_API_KEY','ANTHROPIC_AUTH_TOKEN']`.
  - `parseStreamLine` sobre cada linha de `stream-ok.jsonl` → a concatenação dos `delta.text` é igual ao texto do evento `result`; existe um `meta` com `authSource: 'plan'`; o último evento é `done`.
  - `parseStreamLine('lixo{')` → `[]`; `parseStreamLine('{"type":"novo_tipo"}')` → `[]`.
  - Um `result` com `is_error: true` e texto de limite/login → `error` com `kind` `rate-limited` / `not-logged-in` (fixtures sintéticas `stream-rate-limit.jsonl` e `stream-not-logged.jsonl`, baseadas no formato real).
  - `formatPrompt` com acentos e emoji preserva os bytes UTF-8; o stdin termina com a última pergunta do usuário; transcrição com papéis delimitada (ex.: `<historico>` … `</historico>`).
- [ ] **Step 3: Rodar** `npm test -w server` → FAIL.
- [ ] **Step 4: Implementar.** `ClaudeCodeCliProvider.stream`: `mkdtemp` → `spawn(cli.path, args, { cwd: tmp, env, shell: false, windowsHide: true })` (no Windows, se `path` termina em `.cmd`, usar `spawn(process.env.ComSpec, ['/d','/s','/c', cli.path, ...args])` com args sem texto do usuário). Escrever `stdin` como `Buffer.from(text,'utf8')`, ler stdout por linha, `parseStreamLine`. `meta` com `authSource !== 'plan'` → emite `error kind 'api-key-env'` e mata o processo. No abort, matar a árvore (Windows: `taskkill /pid N /T /F`; demais: `process.kill(-pid)` com `detached: true`). No `finally`, `rm(tmp, {recursive:true, force:true})`. Exit ≠ 0 sem `result` → `error` com o stderr classificado.
- [ ] **Step 5: Rodar** `npm test -w server` → PASS.
- [ ] **Step 6: Spike real (portão, spec §14).** `server/scripts/spike.ts` roda 3 cenários com `haiku` e imprime o resultado: (a) "diga oi" → stream chega e `authSource=plan`; (b) histórico de 3 turnos com uma citação + "o que eu disse no turno 2?" → a resposta cita o turno 2; (c) histórico contendo um ramo irmão **não** enviado + "mencionei Marte?" → a resposta diz que não. Medir o overhead do `formatPrompt` (< 5%). Também testar a pergunta com acentos e emoji (Review Focus 1). Registrar tudo em `docs/spike-cli.md`. **Se (a), (b) ou (c) falhar, parar e reportar ao usuário.**
- [ ] **Step 7: Commit** `feat(server): provider do Claude Code CLI + spike`

---

## Fase 2 — MVP

### Task 5: Banco SQLite + repositório da árvore

**Files:**
- Create: `server/src/db/migrations.ts`, `server/src/db/open.ts`, `server/src/db/repo.ts`, `server/src/paths.ts`
- Test: `server/test/db/repo.test.ts`

**Interfaces:**
- Consumes: `CardNode`, `ColumnInfo` (Task 3).
- Produces:
  - `dataDir(): string` (Global Constraints) em `paths.ts`.
  - `openDb(file: string | ':memory:'): DatabaseSync` (`node:sqlite`; aplica `migrations` versionadas via `PRAGMA user_version`; `foreign_keys=ON`; `journal_mode=WAL`).
  - Tabelas conforme spec §6 (`projects`, `canvases`, `columns`, `cards`, `imports`), com `ON DELETE CASCADE`; `cards.pinned` (bool); `canvases.viewport_json`; `projects.sync_mode` default `'off'`.
  - `class Repo` com: `createProject(name)`, `renameProject(id,name)`, `deleteProject(id)`, `listProjects()`; `createCanvas(projectId,name)` (cria também a coluna principal vazia), `renameCanvas`, `deleteCanvas`, `listCanvases(projectId)`, `setCanvasModel(id,model)`, `saveViewport(id, {x,y,zoom})`; `getCanvasGraph(canvasId): { canvas, columns: ColumnRow[], cards: CardRow[] }`; `setCardPosition(id,x,y)` (marca `pinned`); `resolveAsk(canvasId, fromCardId: string|null, quote: string|null): { columnId: string; parentId: string|null; createdColumn: boolean }`; `insertCard(...)`, `appendAnswer(id, text)`, `setStatus(id, status, errorText?)`, `markInterruptedOnBoot(): number`.
  - `resolveAsk`: `fromCardId=null` → coluna principal (só válido se ela está vazia, senão o fim dela); `fromCardId` é o último da coluna e não há `quote` → mesma coluna; caso contrário → nova coluna com `anchor_card_id=fromCardId` e `quote_text=quote`. Roda em transação (`BEGIN IMMEDIATE`).

- [ ] **Step 1: Escrever os testes que falham** (`openDb(':memory:')`):
  - CRUD de projeto e canvas; `deleteProject` apaga em cascata os canvas, colunas e cards.
  - `createCanvas` → `getCanvasGraph` tem 1 coluna com `anchorCardId=null`.
  - `resolveAsk` no último card → mesma coluna; num card do meio → `createdColumn=true` e âncora correta; com quote no último card → nova coluna (citação sempre abre ramo).
  - `setCardPosition` persiste x/y e `pinned=1`; reabrir o arquivo de banco (temp em disco) restaura posições e viewport (critério de aceite 3).
  - `markInterruptedOnBoot` muda `streaming`→`stopped` e `queued`→`stopped`, e retorna a contagem (Review Focus 5).
  - Pergunta com acentos/emoji é persistida e lida igual.
- [ ] **Step 2: Rodar** `npm test -w server -- db` → FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar** → PASS.
- [ ] **Step 5: Commit** `feat(server): banco e repositório da árvore`

### Task 6: Gerenciador de streams (fila, concorrência, parar, persistência)

**Files:**
- Create: `server/src/streams/manager.ts`, `server/src/streams/bus.ts`
- Test: `server/test/streams/manager.test.ts`, `server/test/helpers/fakeProvider.ts`

**Interfaces:**
- Consumes: `Repo` (Task 5), `ModelProvider`/`ProviderEvent` (Task 4), `buildContext` (Task 3).
- Produces:
  - `type CardEvent = { cardId: string; canvasId: string } & ({ kind: 'status'; status: CardStatus; errorText?: string } | { kind: 'delta'; text: string })`
  - `class EventBus { subscribe(canvasId, fn): () => void; emit(e: CardEvent) }`
  - `class StreamManager { constructor(repo, provider, bus, opts?: { maxGlobal?: number /*3*/, flushMs?: number /*500*/ }); ask(input: { canvasId: string; fromCardId: string|null; question: string; quote: string|null }): { cardId: string; columnId: string }; stop(cardId: string): void; retry(cardId: string): void; activeCount(): number }`
  - `ask` lança `BusyColumnError` se `fromCardId` está `queued`/`streaming`. Cria o card como `queued`, que vira `streaming` quando há vaga (1 por coluna, 3 global). Deltas acumulados e gravados com `appendAnswer` a cada `flushMs` e no fim. `retry` zera `answer` e reenfileira.

- [ ] **Step 1: Escrever os testes que falham** com `fakeProvider` (emite deltas programados e respeita o `signal`):
  - `ask` → o bus recebe `status queued`, `status streaming`, deltas, `status done`; o `answer` no repo é igual à concatenação.
  - 4 asks em 4 colunas → no máximo 3 em `streaming` ao mesmo tempo; o 4º começa quando um termina.
  - `ask` a partir de um card em streaming → `BusyColumnError`.
  - `stop` no meio → status `stopped`, parcial salvo, o signal do provider abortado, vaga liberada (Review Focus 4).
  - Provider emite `error kind 'not-logged-in'` → card `error` com `errorText`; a coluna aceita um `retry` (Review Focus 3).
  - `retry` substitui a resposta anterior.
  - O contexto passado ao provider é igual a `buildContext(...)` para aquele card (usa o grafo do repo).
- [ ] **Step 2: Rodar** → FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar** → PASS.
- [ ] **Step 5: Commit** `feat(server): gerenciador de streams com fila e parar`

### Task 7: API HTTP + SSE + diagnóstico

**Files:**
- Create: `server/src/app.ts` (`buildApp(deps): FastifyInstance`), `server/src/main.ts`, `server/src/routes/projects.ts`, `server/src/routes/canvases.ts`, `server/src/routes/cards.ts`, `server/src/routes/events.ts`, `server/src/routes/health.ts`
- Test: `server/test/routes/*.test.ts` (via `app.inject`)

**Interfaces:**
- Consumes: `Repo`, `StreamManager`, `EventBus`, `locateCli`, `removedEnvAtBoot`.
- Produces (JSON, prefixo `/api`):
  - `GET/POST /projects`, `PATCH/DELETE /projects/:id`
  - `GET /projects/:id/canvases`, `POST /projects/:id/canvases`, `PATCH/DELETE /canvases/:id` (name, model)
  - `GET /canvases/:id/graph`, `PUT /canvases/:id/viewport`
  - `PUT /cards/:id/position {x,y}`
  - `POST /canvases/:id/ask {fromCardId, question, quote}` → `201 {cardId, columnId}`; `409` em `BusyColumnError`
  - `POST /cards/:id/stop`, `POST /cards/:id/retry`
  - `GET /canvases/:id/events` → SSE (`event: card`, `data: CardEvent`), com heartbeat a cada 15 s
  - `GET /health` → `{ cli: {path, version} | null, removedEnv: string[], dataDir }`
- `main.ts`: `markInterruptedOnBoot()`, escuta em `127.0.0.1:4317`, loga um aviso se `removedEnv` não estiver vazio.

- [ ] **Step 1: Escrever os testes que falham**: CRUD completo via inject; `ask` → 201 e `graph` mostra o card; `ask` duplicado no mesmo card em streaming → 409; o SSE entrega `status` + `delta` (ler o stream do inject com o fake provider); `/health` reporta `removedEnv` quando o env de teste tem `ANTHROPIC_API_KEY`; o servidor recusa `host` diferente de `127.0.0.1` em `main` (teste da função de config).
- [ ] **Step 2: Rodar** → FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar** → PASS.
- [ ] **Step 5: Commit** `feat(server): API HTTP e SSE`

### Task 8: Web — base, tokens do mockup escolhido, i18n e barra lateral

*Pré-requisito: usuário escolheu a direção visual (Task 2).*

**Files:**
- Create: `web/` (Vite React TS), `web/src/styles/tokens.css` (variáveis CSS para escuro/claro, extraídas do mockup escolhido), `web/tailwind.config.ts` (mapeia os tokens), `web/src/i18n/{index.ts,pt-BR.json,en.json}`, `web/src/api/client.ts`, `web/src/api/events.ts`, `web/src/state/store.ts`, `web/src/components/Sidebar.tsx`, `web/src/components/ThemeToggle.tsx`, `web/src/components/HealthBanner.tsx`, `web/src/App.tsx`
- Test: `web/test/i18n.test.ts`, `web/test/store.test.ts`

**Interfaces:**
- Consumes: rotas da Task 7; tipos de `shared`.
- Produces: `api` (funções tipadas para cada rota); `subscribeCanvas(canvasId, onEvent): () => void` (EventSource com reconexão); store (Zustand) com `projects`, `canvases`, `graph`, `selectedCardId`, `applyCardEvent(e)`; `t(key)`.

- [ ] **Step 1: Testes que falham**: as chaves de `pt-BR.json` e `en.json` são idênticas; `applyCardEvent` com delta acumula a resposta e, com status, atualiza o card.
- [ ] **Step 2: Rodar** `npm test -w web` → FAIL.
- [ ] **Step 3: Implementar.** Tokens fiéis ao mockup escolhido, com tema escuro padrão e persistido em `localStorage`. Barra lateral: criar, renomear (inline) e apagar (com diálogo de confirmação) projetos e canvas. `HealthBanner`: avisa se o CLI não foi encontrado ou se uma variável de API key foi removida (texto em i18n). Nome do app: "SideThreads".
- [ ] **Step 4: Rodar** os testes → PASS; `npm run dev` e conferir no navegador embutido que a barra lateral fica igual à do mockup nos dois temas.
- [ ] **Step 5: Commit** `feat(web): base, tokens, i18n e barra lateral`

### Task 9: Canvas — cards, setas, colocação de ramos, arrastar, viewport

**Files:**
- Create: `shared/src/layout.ts`, `web/src/canvas/Canvas.tsx`, `web/src/canvas/CardNode.tsx`, `web/src/canvas/BranchEdge.tsx`, `web/src/canvas/NewResponsePill.tsx`, `web/src/canvas/graphToFlow.ts`, `web/src/components/Markdown.tsx`
- Test: `shared/test/layout.test.ts`, `web/test/graphToFlow.test.ts`

**Interfaces:**
- Consumes: store/api (Task 8); `CardNode` (Task 3).
- Produces (`shared/src/layout.ts`):
  - `const LAYOUT = { cardWidth: 420, colGap: 80, rowGap: 28 }`
  - `type Rect = { x: number; y: number; w: number; h: number }`
  - `placeNextInColumn(prev: Rect): { x: number; y: number }` → logo abaixo de `prev` (`y + h + rowGap`).
  - `placeNewColumn(anchor: Rect, occupied: Rect[], estHeight = 600): { x: number; y: number }` → `y = anchor.y`; `x` = primeira faixa à direita da âncora (`anchor.x + cardWidth + colGap`, depois `+ (cardWidth+colGap)` a cada passo) cujo retângulo `[y, y+estHeight]` não cruza nenhum `occupied`.
  - Posições de cards novos são calculadas **uma vez**, na criação, e salvas com `setCardPosition` sem `pinned`. Nenhuma outra posição muda.
- Produces (`graphToFlow.ts`): `graphToFlow(graph, selectedId): { nodes; edges }`. A aresta da âncora para o primeiro card do ramo usa `BranchEdge` (bezier); a aresta entre cards da mesma coluna é curta e reta.

- [ ] **Step 1: Testes que falham**:
  - `placeNewColumn` sem ocupação → `x = anchor.x + 500`; com uma coluna ocupando essa faixa na altura → `x = anchor.x + 1000`; uma coluna ocupando a faixa só acima do intervalo não bloqueia.
  - `placeNextInColumn({x:0,y:0,w:420,h:300})` → `{x:0, y:328}`.
  - `graphToFlow`: 1 node por card; aresta do tipo `branch` da âncora para o primeiro card do ramo; nenhuma aresta entre colunas irmãs.
- [ ] **Step 2: Rodar** → FAIL.
- [ ] **Step 3: Implementar.** React Flow com `minimap`, `controls`, `fitView` só no **primeiro** carregamento de um canvas sem viewport salvo; nunca chamar `setViewport`/`fitView`/`setCenter` em resposta a dados (só a ações do usuário). `onMoveEnd` → `PUT viewport` com debounce de 500 ms. `onNodeDragStop` → `PUT position`. `CardNode`: cabeçalho com a pergunta, corpo em Markdown (Shiki), altura máxima com rolagem interna + "expandir", estado de streaming com cursor e shimmer conforme o mockup, estimativa de tokens no rodapé, `toolSummary` recolhível. `NewResponsePill` aparece quando um card em streaming está fora do viewport; ao clicar, `setCenter` no card.
- [ ] **Step 4: Rodar** os testes → PASS; no navegador embutido, arrastar um card, recarregar a página e conferir que posição e viewport voltam iguais.
- [ ] **Step 5: Commit** `feat(web): canvas com cards, ramos e posições salvas`

### Task 10: Campo de pergunta, streaming, parar, modelo

**Files:**
- Create: `web/src/composer/Composer.tsx`, `web/src/composer/target.ts`, `web/src/components/ModelSelect.tsx`, `web/src/keyboard/shortcuts.ts`
- Test: `web/test/target.test.ts`, `web/test/shortcuts.test.ts`

**Interfaces:**
- Consumes: store, api, `subscribeCanvas` (Task 8); canvas (Task 9).
- Produces: `describeTarget(graph, selectedCardId): { columnLabel: string; cardLabel: string | null; willBranch: boolean; busy: boolean }`; `matchShortcut(e: KeyboardEvent-like, focusedInInput: boolean): 'branch'|'prev'|'next'|'toAnchor'|'toBranch'|'search'|'focusComposer'|'send'|'stop'|'escape'|null`.

- [ ] **Step 1: Testes que falham**:
  - `describeTarget` sem seleção → coluna principal, `willBranch=false`; selecionado um card do meio → `willBranch=true`; selecionado o último da coluna → `false`; selecionado um card em streaming → `busy=true`.
  - `matchShortcut`: `B` → `branch` fora de input e `null` dentro de input; `Ctrl+Enter` → `send` dentro de input; `Ctrl+K`/`⌘K` → `search`; `.` → `stop` fora de input; `/` → `focusComposer`.
- [ ] **Step 2: Rodar** → FAIL.
- [ ] **Step 3: Implementar.** Composer fixo embaixo: "Respondendo em: ‹coluna› ↳ ‹card›" e o aviso "vai abrir um novo ramo" quando `willBranch`. Enviar → `POST ask`; o novo card aparece na posição de `placeNextInColumn`/`placeNewColumn` sem mexer na câmera, e a seleção passa para o novo card. Botão enviar vira parar enquanto o alvo está em streaming. `ModelSelect` (`sonnet`, `opus`, `haiku`, personalizado) → `PATCH canvas`. Card com erro → mensagem + "Tentar de novo" (`POST retry`). Atalhos `↑/↓/←/→` mudam a seleção e só movem a câmera se o card selecionado sair da tela (é ação do usuário). `search` fica sem efeito até a fase 3.
- [ ] **Step 4: Rodar** os testes → PASS.
- [ ] **Step 5: Commit** `feat(web): campo de pergunta, streaming e parar`

### Task 11: Verificação de aceite do MVP

**Files:**
- Create: `docs/verificacao-mvp.md`

- [ ] **Step 1:** `npm test` e `npm run typecheck` na raiz → tudo verde.
- [ ] **Step 2:** `npm run dev` e, no navegador embutido: criar projeto e canvas; fazer 6 perguntas na thread principal; rolar até o card 3 e anotar o viewport (`x,y,zoom` via store); abrir um ramo no card 3 e conversar 10 mensagens nele; conferir que o viewport anotado e as posições da thread principal não mudaram, exceto por ações minhas (critério 1).
- [ ] **Step 3:** Conferir no `/health` e nos logs que `authSource=plan` em todas as chamadas (critério 2), e pedir ao usuário que confira o uso no limite do plano.
- [ ] **Step 4:** Parar o servidor, reiniciar e recarregar → projetos, canvas, posições e viewport restaurados (critério 3).
- [ ] **Step 5:** Teste de stress manual: parar no meio, perguntar com acentos e emoji, 4 ramos em paralelo (fila visível).
- [ ] **Step 6:** Registrar os resultados em `docs/verificacao-mvp.md` e commitar `docs: verificação do MVP`.
