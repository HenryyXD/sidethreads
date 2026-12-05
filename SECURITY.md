# Security

## Threat model

SideThreads is a local app for one person. It runs the Claude Code CLI on that person's plan and keeps everything on their machine.

In scope:

- **Billing on the plan, never the API.** `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `CLAUDE_CODE_USE_BEDROCK` and `CLAUDE_CODE_USE_VERTEX` are removed from the CLI's environment. If the CLI reports any login source other than the plan, or none, before the first text arrives, the process is killed and the question fails with a clear error.
- **Other websites in your browser.** The server binds to `127.0.0.1` only, answers only to loopback `Host` names (DNS rebinding), rejects state-changing requests from foreign `Origin`s (CSRF), and serves pages with a strict Content-Security-Policy, `frame-ancestors 'none'` and `nosniff`.
- **Command injection.** The CLI is spawned without a shell. On Windows the `.cmd` shim is resolved to the real executable; the `cmd.exe` fallback builds a fully quoted command line, and your question always goes on stdin.
- **Your Claude Code folder.** SideThreads never reads `~/.claude/.credentials.json` and never writes into the Claude Code configuration folder. The CLI runs in a fixed, empty folder inside the SideThreads data folder, with no tools, no MCP servers, no settings and no session persistence.
- **Path traversal** in the static file server: requests can't leave the web build folder.

Out of scope:

- Malware or other users on the same machine. Your canvases are stored unencrypted in `~/.sidethreads/sidethreads.db`.
- Exposing port 4317 to a network (for example with a reverse proxy). Don't.
- What the model says. Answers are rendered as Markdown without raw HTML, but treat their content like any AI output.

## Reporting a vulnerability

Please use GitHub's private vulnerability reporting ("Security" tab → "Report a vulnerability") instead of opening a public issue. You should get an answer within a week.
