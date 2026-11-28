# SideThreads — design do MVP

Data: 2026-11-28 · Status: rascunho para aprovação · Nome provisório

Legenda: **[usuário]** = decidido pelo usuário · **[proposta]** = decisão do Claude, corrigível.

## 1. Intenção

Chats de IA são lineares. Perguntar algo sobre o meio de uma resposta antiga joga a pergunta para o fim, a tela rola e o leitor perde o lugar. Com dezenas de sessões, não se sabe o que derivou de quê.

SideThreads é um canvas local, gratuito e open source para **pensar, estudar e pesquisar em árvore** (só texto). Cada turno é um card; perguntas laterais abrem ramos ancorados no card ou trecho de origem, e a thread principal fica exatamente onde estava. Usa o Claude Code do próprio usuário (plano Pro/Max, sem API key). O objetivo agora é um MVP enxuto, moderno e bonito para **validar demanda**.

## 2. Objetivos, não-objetivos, anti-objetivos

**Objetivos [usuário]**
- Projetos → canvas → árvore de cards, com thread principal vertical e ramos laterais recursivos.
- Streaming token a token, parar, seletor de modelo por canvas.
- Importar sessões do Claude Code (manual e automático), com forks ligados, e ramificar a partir delas.
- Visual no nível de Slashspace/Flowith/tldraw; tema escuro padrão + claro; pt-BR e inglês.

**Não-objetivos [usuário]**
- Replicar ferramentas, permissões, MCP, skills ou qualquer feature do Claude Code. O Claude Code segue sendo a ferramenta de programar.
- Chats do claude.ai. Imagens/anexos. Empacotamento desktop (fica para depois). Telemetria.

**Anti-objetivos (seria fracasso mesmo funcionando)**
- A visão se mover sozinha enquanto o usuário lê outra parte. **[usuário]**
- O uso cair em cobrança de API em vez do limite do plano. **[usuário]**
- Modificar, apagar ou criar qualquer arquivo dentro do diretório do Claude Code; ler credenciais (`.credentials.json`). **[usuário]**
- Usar "Claude" ou marca da Anthropic no nome/logo (pode dizer "funciona com o Claude Code"). **[usuário]**
- Instalar algo global no PC do desenvolvedor/usuário (sem `npm -g`, serviço, PATH). **[usuário]**

## 3. Restrições

- Cross-platform: Windows, macOS, Linux, sem WSL/tmux/Docker. Caminhos com espaço (`C:\Users\pc gamer\...`). **[usuário]**
- MVP = app web local: `npm install` + `npm run dev`. Servidor só escuta em `127.0.0.1`. **[usuário + proposta]**
- Node **22.5+** (por causa do `node:sqlite`). **[usuário aprovou]**
- Licença **MIT**. **[usuário aprovou]**
- Código escrito do zero; referências (resea, claude-code-canvas, cctree etc.) só como estudo de ideias. **[usuário]**
- O formato dos JSONL do Claude Code não é API pública. **[usuário]**
- Desenvolvimento nativo (sem Docker). Docker opcional só para rodar a suíte de testes em Linux. **[usuário aprovou]**
- Sem Playwright/navegadores baixados no MVP; UI verificada manualmente pelo navegador embutido. **[proposta aprovada]**

## 4. Abordagens consideradas

| | Abordagem | Trade-off | Decisão |
|---|---|---|---|
| A | Servidor Node (Fastify) + frontend React/Vite separados, SSE para streaming, `node:sqlite` | Duas peças, mas separação limpa; empacotar desktop depois = embrulhar o servidor | **Escolhida [usuário]** |
| B | Backend como plugin do dev server do Vite | Menos peças no início; acopla app ao build, retrabalho para release | Descartada |
| C | Desktop desde já (Electron/Tauri) | Instalável, mas atrasa validação e complica build cross-platform | Descartada |

Canvas: **React Flow (xyflow, MIT)**, porque os nós são HTML rico (Markdown, seleção de texto). tldraw descartado: licença do SDK exige marca d'água/licença comercial. **[proposta aceita]**

## 5. Stack

- Monorepo com npm workspaces: `server/`, `web/`, `shared/` (tipos e lógica pura compartilhada). **[proposta]**
- Servidor: Node 22.5+, TypeScript, Fastify, SSE, `node:sqlite`.
- Web: React + Vite + Tailwind + shadcn/ui + Framer Motion + React Flow; Markdown com syntax highlight (ex.: react-markdown + Shiki).
- Testes: Vitest.
- `npm run dev` sobe servidor e web juntos.
- Dados: `./.data/` em desenvolvimento; `~/.sidethreads/` na versão lançada; sobrescrevível por `SIDETHREADS_DATA_DIR`. **[proposta aprovada]**

## 6. Modelo de domínio

**Card = um turno [proposta]**: a pergunta do usuário + a resposta do assistente no mesmo card (pergunta como cabeçalho compacto, resposta como corpo). A pergunta é obrigatória; a resposta pode estar em streaming, completa, parada ou com erro.

**Árvore**: cada card tem `parent_id` (nulo só na raiz de uma coluna raiz). Todo card pertence a uma **coluna** (thread linear):
- A thread principal é a coluna raiz do canvas.
- Um **ramo** é uma coluna cujo primeiro card tem como pai o card âncora em outra coluna. Pode ter citação (trecho selecionado do card âncora).
- Continuar a partir do último card de uma coluna adiciona na mesma coluna. Perguntar a partir de um card que **não** é o último da coluna cria automaticamente um ramo (nunca insere no meio). **[proposta]**
- Ramos podem ter sub-ramos, sem limite.

**Tabelas (SQLite)** — esboço; detalhes ao construtor:
- `projects(id, name, sort, sync_mode: off|manual|auto, sync_filter_json, created_at, updated_at)`
- `canvases(id, project_id, name, model, viewport_json, created_at, updated_at)`
- `columns(id, canvas_id, anchor_card_id NULL, quote_text NULL, quote_start NULL, quote_end NULL, origin: native|imported, source_session_id NULL, collapsed, title NULL)`
- `cards(id, canvas_id, column_id, parent_id NULL, seq, question, answer, status: streaming|done|stopped|error, error_text NULL, model, tool_summary NULL, origin: native|imported, source_uuid NULL, x, y, pinned_position bool, created_at)`
- `imports(session_id, project_id, canvas_id, file_path, last_offset/mtime, imported_at)` para idempotência e sync incremental.
- Busca: FTS5 sobre `question` + `answer` se disponível no `node:sqlite`; senão `LIKE`. **[construtor]**

Apagar projeto/canvas apaga em cascata, com confirmação. Apagar card não está no MVP (só recolher). **[proposta]**

## 7. Regras de contexto [usuário]

Ao perguntar a partir do card C:
1. Sobe por `parent_id` de C até a raiz; esse caminho é o histórico (em ordem raiz → C).
2. Nunca entram irmãos, ramos filhos de qualquer card do caminho, nem cards posteriores à âncora na coluna da âncora.
3. Se a nova pergunta abre um ramo com citação, a citação entra como `> trecho` antes da pergunta.
4. O que acontece num ramo não entra no contexto do pai (consequência direta de 1–2).
5. Cards importados entram só com o texto da conversa; chamadas de ferramenta entram como a linha de resumo (`tool_summary`), nunca com conteúdo de arquivos/logs.

Implementado como **função pura em `shared/`**, com testes: ancestrais sim, irmãos não, corte na âncora, citação, sub-ramo de sub-ramo, cards importados.

Cada card exibe uma **estimativa de tokens** do contexto que seria enviado (heurística ~4 chars/token), para o usuário notar ramos pesados. **[proposta]**

## 8. Falando com o modelo

**Interface `ModelProvider` [usuário]** — ex.: `stream(request: {messages, model, signal}) → AsyncIterable<Event>` com eventos `delta | done | error | meta`. MVP tem só `ClaudeCodeCliProvider`; API key/outros provedores ficam para depois.

**`ClaudeCodeCliProvider` [usuário + proposta]**
- Por pergunta, cria pasta temporária vazia (`os.tmpdir()`), roda o CLI com `cwd` nela e apaga ao final.
- Flags de partida (confirmar no spike contra a doc atual e `claude --help`; versão local 2.1.332):
  `-p --output-format stream-json --include-partial-messages --verbose --no-session-persistence --tools "" --setting-sources "" --strict-mcp-config --disable-slash-commands --model <m>`
- **Não usar `--bare`**: pula a leitura do keychain e provavelmente exige API key.
- Histórico enviado como transcrição com papéis no stdin (ou via `--input-format stream-json` se o spike mostrar que é mais fiel). O spike decide. **[construtor, via spike]**
- Ambiente do filho: cópia do ambiente **sem** `ANTHROPIC_API_KEY` (e também sem `ANTHROPIC_AUTH_TOKEN`, `CLAUDE_CODE_USE_BEDROCK`, `CLAUDE_CODE_USE_VERTEX`). Se alguma estava definida no processo do servidor, a UI mostra um aviso persistente. **[usuário + proposta]**
- Conferir o evento `init` do stream: se `apiKeySource` (ou equivalente) indicar algo diferente de login do plano, abortar e avisar. **[proposta]**
- Respeitar `CLAUDE_CONFIG_DIR` (repassado ao filho como está).
- Windows: resolver o executável `claude` corretamente (`.cmd`/`.exe`), sem `shell: true` com texto do usuário na linha de comando; o prompt vai por stdin.
- Parar: aborta → mata o processo filho (árvore inteira no Windows); a resposta parcial fica salva com status `stopped`.
- Erros (CLI ausente, não logado, limite do plano atingido) aparecem no card com mensagem clara e botão "tentar de novo".
- Uma tela/diagnóstico inicial: "CLI encontrado? versão? logado?" sem ler credenciais (só executando o CLI).

**Modelo por canvas**: seletor com aliases `sonnet` (padrão), `opus`, `haiku` + campo livre. **[proposta]**

**Streaming**: servidor → web por SSE. Deltas gravados no SQLite em lotes (ex.: a cada ~500 ms) e no fim; reabrir o app no meio de um stream mostra o que já chegou com status `stopped`.

## 9. Canvas e interação

- Pan, zoom, minimapa (React Flow).
- Thread principal em coluna vertical. Ramo sai para a **direita**, ancorado na altura do card de origem, e cresce para baixo; sub-ramos vão mais à direita. Se a posição colidir com outra coluna, empurra para a próxima faixa livre. **[proposta]**
- Setas curvas do card âncora (ou do trecho destacado, quando houver citação) até o primeiro card do ramo; o trecho citado fica destacado no card de origem.
- Cards arrastáveis; posição salva; card arrastado fica "fixado" e o auto-layout não o move até "Organizar".
- **Organizar**: recalcula o layout de tudo (com animação e desfazer).
- Recolher/expandir ramo: o ramo vira um chip "↳ 12 cards" no card âncora.
- **Nunca mover a visão sozinho [usuário]**: novos cards e streaming nunca mudam a câmera. Se a resposta nasce fora da tela, aparece uma pílula discreta "Nova resposta ↓" que leva até ela ao clicar. A única exceção é ação explícita do usuário (clicar na pílula, buscar, navegar por teclado).
- Card grande: altura máxima com rolagem interna + "expandir". **[proposta]**

**Campo de pergunta [usuário]**: um campo fixo embaixo da tela, que responde ao card selecionado e mostra claramente "Respondendo em: ‹ramo/thread› ↳ ‹card›". Selecionar outro card muda o alvo. Se o alvo não é o fim da coluna, o campo indica "vai abrir um novo ramo". Com trecho selecionado, mostra a citação no campo.

**Perguntar sobre isso**: selecionar texto na resposta mostra um botão flutuante "Perguntar sobre isso" → foca o campo com a citação; enviar cria o ramo.

**Atalhos [usuário; teclas = proposta]**: `B` novo ramo a partir do card selecionado; `↑/↓` card anterior/seguinte na coluna; `←/→` ir para a âncora / primeiro ramo; `Ctrl/⌘+K` buscar; `Enter`/`/` focar o campo; `Esc` sair; `Ctrl/⌘+Enter` enviar; `.` parar streaming.

**Barra lateral**: projetos → canvas; criar, renomear, apagar (confirmação); recolhível.

**Busca**: dentro do projeto (todos os canvas), resultado leva ao card (movimento da câmera aqui é ação do usuário).

**Exportar**: canvas em Markdown (árvore com títulos aninhados e citações) e JSON (estrutura completa, versionada).

**i18n**: pt-BR e en; padrão pelo idioma do navegador; troca em Configurações.

## 10. Sincronização com o Claude Code [usuário]

**Modos por projeto do SideThreads** (Configurações): `Desligada` (padrão) · `Manual` · `Automática` (com filtro de pastas de projeto do Claude Code).

**Fonte**: `${CLAUDE_CONFIG_DIR ?? ~/.claude}/projects/**/*.jsonl`. **Somente leitura**: abrir só para leitura; nunca criar/editar/apagar nada lá; nunca ler fora de `projects/`. Teste automatizado garante que uma importação não altera mtime/conteúdo de nenhum arquivo da fixture.

**Manual**: botão "Importar sessões do Claude Code" → lista com busca, pasta do projeto, data, primeira mensagem; importa as escolhidas. Reimportar a mesma sessão atualiza em vez de duplicar.

**Automática**: observa os arquivos (fs.watch recursivo ou polling como fallback — **[construtor]**), importa novas sessões e acrescenta turnos novos às já importadas, só das pastas no filtro. Debounce para não importar no meio da escrita.

**Parser (módulo isolado, testes de fixture)**
- Lê linha a linha; linha inválida ou de tipo desconhecido é ignorada sem quebrar; campos desconhecidos tolerados.
- Agrupa mensagens em turnos: mensagem de texto do usuário + respostas de texto do assistente até a próxima mensagem do usuário. Resultados de ferramenta (que chegam como mensagens "user") não abrem turno novo.
- Chamadas de ferramenta viram `tool_summary` curto (ex.: "🔧 Read ×12, Bash: `npm test`, Edit ×3"), recolhível no card.
- Ignora mensagens de sistema/meta/sidechain (subagentes), comandos internos e mensagens de compactação (ou as marca), conforme os campos existirem. **[construtor]**
- **Destino [usuário]**: um canvas por pasta de projeto do Claude Code, dentro do projeto do SideThreads (ex.: "Claude Code · trade-journal"), criado na primeira importação daquela pasta. Cada sessão importada = uma coluna nesse canvas. Vale igual para o modo manual e o automático.

**Forks**: sessões que compartilham mensagens iniciais (mesmos `uuid` na cadeia `parentUuid`) são detectadas; os turnos compartilhados aparecem uma vez só; a sessão filha vira um ramo ligado ao card onde divergiu. Testes de fixture cobrem: sem fork, fork simples, fork de fork, fork no primeiro turno.

**Ramos a partir de cards importados**: permitidos, vivem só no SideThreads, mesma regra de contexto (seção 7).

Chats do claude.ai: fora do escopo.

## 11. Visual [usuário]

- Fase 0: `mockups/` com **2 direções visuais** da tela principal, cada uma um HTML estático autocontido (abre direto, sem build), dados de exemplo realistas, temas escuro e claro. A tela mostra: barra lateral com projetos e canvas; thread principal vertical com ~5 cards; ramo lateral saindo de um trecho destacado no meio de uma resposta; um sub-ramo; setas curvas; minimapa; um card em streaming; o campo de pergunta (com "Respondendo em…").
- O usuário escolhe (ou pede ajustes); só então se definem tokens de cor/tipografia e se implementa a UI fiel ao mockup.
- Referência de nível: Slashspace, Flowith, tldraw. Tema escuro padrão. Tipografia limpa, sombras suaves, setas curvas, microanimações, carregamento elegante.
- Logo/nome sem marca da Anthropic.

## 12. Fases

0. **Mockups** (seção 11) → espera a escolha do usuário.
1. **Spike**: chamar o CLI pelo plano com streaming numa pasta temporária; confirmar flags, formato de entrada do histórico e `apiKeySource`; provar a montagem de contexto com âncora (testes).
2. **MVP**: projetos + canvas + thread vertical + ramos recursivos + cards arrastáveis com posições salvas + streaming/parar + seletor de modelo + visual escolhido.
3. Selecionar trecho → "Perguntar sobre isso", recolher ramos, auto-layout, busca, exportar, atalhos, i18n completa.
4. Sincronização: manual, depois automática, com detecção de forks.
5. README (com GIF: tela rolando vs. ramo lateral), LICENSE MIT, primeira release.

## 13. Critérios de aceite [usuário]

- Abro um ramo no meio de uma conversa longa, converso 10 mensagens nele, e a thread principal continua exatamente onde deixei (câmera e posições intactas).
- O uso aparece no limite normal do plano, não em cobrança de API (verificado pelo `apiKeySource` do stream e por ausência de `ANTHROPIC_API_KEY` no filho).
- Fechar e reabrir o app restaura projetos, canvas, posições e viewport.
- Com sincronização manual, importo uma sessão do Claude Code e abro um ramo a partir dela; nenhum arquivo do Claude Code é modificado.

## 14. Decisões complementares (revisão do construtor) [proposta]

- **Spike é portão obrigatório.** Barra de aceite: (1) resposta em stream chega por plano (`apiKeySource` sem API key); (2) com histórico de 3+ turnos e citação, o modelo responde coerente com o caminho e ignora o que não foi enviado (teste manual com pergunta "o que eu disse no turno 2?"); (3) overhead de formatação < 5% dos tokens. Formato preferido: histórico como transcrição com papéis num bloco delimitado + `--append-system-prompt` explicando o formato; a pergunta atual vem por último. Se `--input-format stream-json` aceitar turnos de assistente, usar isso. Sessões reais do Claude Code (`--resume`) não são fallback: só bifurcam do fim e gravam em `~/.claude`.
- **Concorrência**: no máximo **1 stream por coluna** e **3 simultâneos no app** (fila acima disso, visível no card). Perguntar a partir de um card ainda em streaming fica bloqueado até ele terminar. O "fim da coluna" é definido no servidor, numa transação.
- **Contrato de layout**: nenhum card existente se move sem ação do usuário (arrastar, recolher/expandir, Organizar). Coluna nova é posicionada numa faixa livre à direita. O card em streaming é sempre o último da coluna e cresce para baixo; se crescer sobre outra coluna, há sobreposição visual até o usuário clicar "Organizar", que fica destacado quando há sobreposição. Alturas medidas pelo React Flow (nós medidos), posições absolutas salvas.
- **Parser**: fixtures **sintéticas**, modeladas a partir da estrutura dos JSONL locais. Nunca commitar transcripts reais, que podem conter segredos. Um turno do usuário = um card, mesmo com texto do assistente intercalado com ferramentas (textos concatenados, ferramentas em `tool_summary`). Sessões que começam sem mensagem de texto do usuário: o primeiro card recebe pergunta "(início da sessão)". Qualquer `uuid` com 2+ filhos (fork entre arquivos ou rewind/edição dentro do mesmo arquivo) é ponto de ramificação, e o ramo nasce no card que contém esse `uuid`. Se o formato se mostrar instável, a fase 4 continua no escopo, com o parser tolerante e testado.
- **Fase 1 em paralelo com a 0**: o spike e a função de contexto não dependem do visual e podem andar enquanto o usuário escolhe o mockup. A UI é verificada pelo navegador embutido do app.
- **Reinício**: ao subir, o servidor marca como `stopped` todo card que ficou em `streaming`. "Tentar de novo" substitui a resposta do card (a parcial anterior é descartada).
- **Busca**: abrir resultado de outro canvas troca de canvas e move a câmera até o card (ação explícita do usuário).

## 15. Deixado ao construtor

Estrutura interna de pastas, biblioteca de estado no frontend, formato exato dos eventos SSE, estratégia de watch, uso de FTS5, algoritmo de auto-layout, escolha de highlighter, detalhes de migração do SQLite.
