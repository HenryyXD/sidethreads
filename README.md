<p align="center">
  <img alt="SideThreads" src="web/public/favicon.svg" width="56">
</p>

<h1 align="center">SideThreads</h1>

<p align="center">
  <a href="https://github.com/HenryyXD/sidethreads/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/HenryyXD/sidethreads/actions/workflows/ci.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue.svg"></a>
  <img alt="Node 22.5 or newer" src="https://img.shields.io/badge/node-%E2%89%A522.5-339933.svg">
  <img alt="Runs locally" src="https://img.shields.io/badge/runs-100%25%20local-555.svg">
</p>

<p align="center">
  <b>A canvas for thinking with AI in a tree. Ask a side question about any answer without losing your place.</b>
  <br>
  <sub>Local and open source. Works with Claude Code, on your own plan, with no API key.</sub>
</p>

<p align="center">
  <img alt="A SideThreads canvas: the main thread runs down the left, and a branch about one quoted phrase opens to the right" src="docs/assets/screenshot-dark.png" width="900">
</p>

Chat apps are linear. Ask about something in the middle of an old answer and your question lands at the bottom, the page scrolls, and you lose your place. After a few dozen sessions nobody remembers what came from what.

SideThreads puts every turn on a card on a canvas. The main thread runs down one column. A side question opens a **branch** next to the card (or the exact passage) it came from, and the main thread stays where it was. Branches can have branches. Each question sends only its own path up the tree as context, so a tangent never pollutes the main thread.

- **Your plan, not the API.** It runs the Claude Code CLI you already have, signed in to your Pro or Max plan. No API key, no extra bill.
- **Local.** One Node server on `127.0.0.1`, a SQLite file in your home folder, no account, no telemetry.
- **Text only, on purpose.** It's for studying, research and thinking out loud. Claude Code stays the tool for writing code.

## Quick start

You need [Node.js 22.5+](https://nodejs.org/) and [Claude Code](https://docs.claude.com/en/docs/claude-code) installed and signed in (run `claude` once in a terminal).

```bash
git clone https://github.com/HenryyXD/sidethreads && cd sidethreads
npm install
npm start
```

Open **http://127.0.0.1:4317**. Create a project, then a canvas, and type your first question.

`npm start` builds the web app and serves it from the same port. Your data lives in `~/.sidethreads/` (set `SIDETHREADS_DATA_DIR` to put it elsewhere).

## How it works

| You want to | Do this |
|---|---|
| Continue the conversation | Type in the box at the bottom and press **Enter** (**Shift+Enter** adds a new line). It replies under the last card of the column you're in. |
| Ask about one card without derailing the thread | Select the card and ask. If it isn't the last one in its column, a new branch opens beside it. |
| Ask about a specific phrase | Select the text inside an answer and click **Ask about the selected passage**. The branch shows the quote it came from. |
| Stop or redo an answer | **Stop** in the composer; **Try again** on a card that failed or was stopped. |
| Delete a card | **⋯** at the top right of the card, then **Delete…**. The cards that follow from it are deleted too. |
| Edit a question | **⋯** → **Edit question…**. It saves as a new branch beside the card and keeps the original; a card with nothing after it can also be replaced in place. |
| Move a card | **⋯** → **Move to…** and pick the new parent. Everything that follows moves with it; answers already given don't change, future context does. |
| See what an answer used | **⋯** → **Details**: model, time, tokens, the equivalent API cost (not charged on the plan) and which cards went as context. |
| Pick a model | The model menu sets it per canvas (Sonnet, Opus, Haiku or any model name your CLI accepts). New canvases start with the model chosen in Settings (gear icon). |
| Keep it tidy | Cards lay themselves out as a tree and make room when an answer grows. Drag a card to pin it where you want it; **Organize cards** (in the zoom controls) lays everything out again. |
| Move around | Drag the canvas, zoom with the wheel or the buttons, use the minimap, and use the arrow keys to move between cards. The view never moves on its own while you're reading; a **New response** pill takes you there when you want. |

Answers stream token by token, with Markdown, tables and syntax-highlighted code. Up to three questions run at once; the rest wait in a queue. The interface comes in English and Portuguese, with dark and light themes; switch both in Settings.

### What a question sends

For a card, SideThreads walks up the tree from that card to the root and sends those turns, in order, plus your new question (and the quoted passage, if any). Sibling branches are never included. The CLI runs with:

```
claude -p --output-format stream-json --include-partial-messages --verbose \
  --no-session-persistence --tools "" --setting-sources "" --strict-mcp-config \
  --disable-slash-commands --model <model> --system-prompt <SideThreads prompt>
```

No tools, no MCP servers, no settings or slash commands from your setup, and no session saved to your Claude Code history. `--system-prompt` replaces the Claude Code agent prompt with a short one of our own (no tools, how the history block works, answer in Markdown). The question goes in on stdin.

## Safety rules

- **Plan login or nothing.** Before starting the CLI, SideThreads removes `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `CLAUDE_CODE_USE_BEDROCK` and `CLAUDE_CODE_USE_VERTEX` from its environment, and tells you if it did. If the CLI still reports any login source other than your plan, or reports none before it starts answering, the question is stopped before any text arrives.
- **Local only.** The server binds to `127.0.0.1` and refuses to start on any other address. It only answers requests whose `Host` is a loopback name, and rejects writes from other origins, so other websites can't reach it, even through DNS rebinding. Pages are served with a strict Content-Security-Policy and `frame-ancestors 'none'`.
- **No shell.** The CLI is spawned with an argument list, never `shell: true`. On Windows the `claude.cmd` shim is resolved to the real executable; the `cmd.exe` fallback quotes every argument and passes your question only on stdin.
- **Hands off your Claude Code folder.** SideThreads never reads `~/.claude/.credentials.json` and never writes inside your Claude Code configuration. The CLI runs in a fixed, empty folder inside the SideThreads data folder (`run/`).
- **No telemetry.** The only network traffic is the Claude Code CLI talking to its own service.

## What this is NOT

- **Not a Claude Code replacement.** No tools, file access, MCP, permissions or agents. Use Claude Code for that.
- **Not a claude.ai client.** It doesn't read or sync your claude.ai chats.
- **Not multi-user or hosted.** It's a local app for one person. Don't expose port 4317 to a network.
- **Not affiliated with Anthropic.** "Claude" and "Claude Code" are Anthropic's trademarks; SideThreads just runs the CLI you installed.

## Roadmap

- **Import Claude Code sessions** as canvases, with forks shown as branches, so you can branch off old sessions.
- **Organize:** tidy the layout, collapse branches, move cards between columns.
- **Search** across projects and canvases.
- **Desktop package** so you don't need Node or a terminal.
- **Other providers**, last: any AI, including API keys and local models, once everything above is done.

## Development

```bash
npm run dev         # server on 127.0.0.1:4317 + Vite on 127.0.0.1:5173, data in ./.data
npm test            # Vitest: unit and integration (server, shared and web)
npm run test:e2e    # Playwright + Chromium against the production build, with a fake model (first run: npx playwright install chromium)
npm run typecheck
npm run build       # web build in web/dist
```

The repo is an npm workspace: `server/` (Fastify, SSE, `node:sqlite`), `web/` (React, Vite, Tailwind, React Flow) and `shared/` (types and the pure logic both use). The original design notes are in [docs/superpowers/](docs/superpowers/) (in Portuguese).

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md), and report security problems privately as described in [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
