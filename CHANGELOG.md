# Changelog

## Unreleased

## 0.1.0 (2026-11-29)

First public version.

- Projects, canvases and a tree of cards: the main thread runs down one column, side questions open branches next to the card or quoted passage they came from, and branches can branch again.
- Each question sends only its own path up the tree as context.
- Answers stream token by token through the Claude Code CLI on your plan login, with Markdown, tables and highlighted code. Stop, try again, and a model menu per canvas.
- Up to three answers at once, with a queue for the rest. Deleting a canvas or project stops its answers and clears its queue.
- Plan-login guard: API-key and cloud-provider variables are removed from the CLI's environment, and a question stops before any text if the CLI reports any other login source, or none.
- Local server on `127.0.0.1:4317` only, with `Host` and `Origin` checks and a strict Content-Security-Policy. `npm start` builds and serves the web app; data in `~/.sidethreads/`.
- Keyboard: arrow keys move between cards, single-key shortcuts never fire inside text fields, buttons, links or dialogs.
- English and Portuguese, dark and light themes.
