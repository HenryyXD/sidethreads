# Spike do Claude Code CLI (Task 4)

Data: 2026-11-28, Claude Code CLI 2.1.332, Windows 10, modelo `haiku`, login do plano.

## Flags

Todas as flags do plano foram aceitas sem mudança:

```
claude -p --output-format stream-json --include-partial-messages --verbose \
  --no-session-persistence --tools "" --setting-sources "" --strict-mcp-config \
  --disable-slash-commands --model <modelo> [--append-system-prompt <instrução>]
```

`--bare` não é usado. A pergunta entra pelo stdin como UTF-8. O processo filho roda numa pasta temporária vazia (`mkdtemp`) que é apagada ao final. O ambiente do filho não leva `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `CLAUDE_CODE_USE_BEDROCK` nem `CLAUDE_CODE_USE_VERTEX`.

## Como o executável é chamado no Windows

O npm instala `claude.cmd`, um shim que chama `%dp0%\node_modules\@anthropic-ai\claude-code\bin\claude.exe`. Chamar o `.cmd` obrigaria a passar pelo `cmd.exe`, que trataria `<historico>` no `--append-system-prompt` como redirecionamento. Por isso o `locateCli` lê o shim e chama o `claude.exe` diretamente, com `shell: false`. Se o shim apontar para um `.js`, ele chama `node script.js`.

Se não for possível resolver o shim, o provider usa `cmd.exe /d /s /c` como último recurso. Nesse caso a instrução de formato vai no stdin, e não como argumento.

Para parar um processo: no Windows usa `taskkill /pid N /T /F`. Nos outros sistemas, o filho é criado com `detached` e encerrado com `process.kill(-pid)`.

## Formato do stream (stdout, uma linha JSON por evento)

| Evento | O que o provider faz |
|---|---|
| `system/init` (`model`, `apiKeySource`) | `meta` |
| `system/status`, `system/post_turn_summary`, `rate_limit_event` | ignorados |
| `stream_event` → `content_block_delta` / `text_delta` | `delta` (ignorado quando `parent_tool_use_id` existe) |
| `assistant` (mensagem completa) | só serve para detectar erro (`error: authentication_failed`, `rate_limit`) |
| `result` (`is_error`, `result`) | `done`, ou `error` quando `is_error` |

Fixtures sanitizadas ficam em `server/test/fixtures/`. `stream-ok` e `stream-not-logged` são capturas reais. `stream-rate-limit` é sintética.

## Origem da autenticação (`apiKeySource`)

- Com o login do plano: `"none"`, mapeado para `plan`.
- Sem login: também `"none"`. Portanto `plan` só significa que não há API key em uso. A falta de login aparece depois: a mensagem `assistant` traz `error: "authentication_failed"` e o texto `Not logged in · Please run /login`, o `result` traz `is_error: true` e o código de saída é 1. O provider converte isso em `not-logged-in`.
- Qualquer outro valor (`ANTHROPIC_API_KEY`, `/login managed key`, …) é mapeado para `api-key`. O provider interrompe o processo e emite o erro `api-key-env`, para não gerar cobrança de API.

## Histórico

Decisão: o histórico vai no stdin, num bloco `<historico>` com `<usuario>` e `<assistente>`, seguido da pergunta nova. A explicação do formato (332 caracteres) vai em `--append-system-prompt`. Ocorrências das tags dentro do texto são neutralizadas para `‹…›`.

Alternativa testada: `--input-format stream-json`, enviando linhas `user` e `assistant`. O CLI responde a cada linha `user` como um turno separado: saem dois `result`, ou seja, duas chamadas ao modelo. Isso multiplicaria o uso do plano, então essa opção foi descartada.

## Resultado do portão (spec §14), `npm run spike -w server`

| Cenário | Resultado | Tempos |
|---|---|---|
| (a) "diga oi" | PASSOU: stream com 4 deltas, `authSource=plan` | 1º delta 1,9 s, total 2,8 s |
| (b) 3 turnos com citação, "o que eu disse no turno 2?" | PASSOU: "No turno 2 você disse que sua cor favorita é verde-água e que vai levar um guarda-chuva amarelo." | total 4,7 s |
| (c) ramo irmão sobre Marte fora do contexto, "mencionei Marte?" | PASSOU: "Não" | total 5,7 s |
| Acentos e emoji (Review Focus 1) | PASSOU: devolveu `Explique a ação do coração 💡` sem perda | total 5,9 s |

Overhead do `formatPrompt` em caracteres de marcação sobre o conteúdo:

- Conversa realista (6 turnos, respostas de cerca de 1.100 caracteres): 4,57%, dentro do limite de 5%.
- Conversa mínima do cenário (b): 42%. As tags pesam mais quando as mensagens são curtas, mas o custo absoluto é pequeno (176 caracteres).

Fica perto do limite em conversas de perguntas curtas. Se for preciso, dá para encurtar as tags (por exemplo `<u>` e `<a>`).
