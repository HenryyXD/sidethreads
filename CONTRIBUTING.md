# Contributing

Thanks for helping. Bug reports, fixes and ideas from the [roadmap](README.md#roadmap) are all welcome.

## Before you start

- For anything bigger than a small fix, open an issue first so we can agree on the approach.
- **Security problems go through private reporting**, not issues or PRs. See [SECURITY.md](SECURITY.md).

## Setup

```bash
git clone https://github.com/HenryyXD/sidethreads && cd sidethreads
npm install
npm run dev       # server on 127.0.0.1:4317, Vite on 127.0.0.1:5173, data in ./.data
npm test
npm run typecheck
```

Node 22.5 or newer (CI runs 22 and 24 on Linux, macOS and Windows). Nothing is installed globally, and there's no Docker or browser download in the toolchain; let's keep it that way.

## Rules for changes

- **Plan login only.** Never pass an API key to the CLI, never drop the environment cleanup in `server/src/provider/cliArgs.ts`, and keep the plan-login guard in `claudeCli.ts` fail-closed.
- **No shell with user text.** Spawn with an argument list; never `shell: true`, never `--bare`.
- **Stay out of `~/.claude`.** Don't read credentials and don't write anywhere in the Claude Code configuration folder.
- **Local only, no telemetry.** The server listens on `127.0.0.1`; the only network traffic is the CLI's own.
- **Synthetic fixtures.** Test data must be made up. Never commit a real transcript or session file.
- Add or update tests for behaviour changes (`server/test`, `shared/test`, `web/test`) and run `npm test` and `npm run typecheck` before opening the PR. For UI changes, say in the PR what you checked by hand and on which OS.
- Add a line to [CHANGELOG.md](CHANGELOG.md) under "Unreleased" for user-visible changes.

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
