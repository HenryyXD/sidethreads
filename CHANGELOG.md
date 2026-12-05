# Changelog

## 0.2.0 (2026-12-05)

### Added

- Settings panel (gear at the top right): language, theme, the model for new canvases, and the data folder (read-only, with a copy button). The language switch left the sidebar.
- Delete a card from its ⋯ menu. The cards that follow from it go too, and so does a branch left with no cards. The confirmation says how many cards will be deleted, and an answer still streaming in any of them is stopped. Other open tabs update at once.
- Card details (⋯ → Details): the model that answered, when, how long it took, input tokens (new, read from cache, written to cache), output tokens, and the equivalent API cost the CLI reports, which your plan doesn't charge. It also lists the cards that were sent as context, and clicking one takes you there. Details are kept for answers given from this version on, one record per attempt (new `card_runs` table).
- Automatic layout: cards are laid out as a tree with no overlaps, using each card's real height. When a card grows (streaming, code highlighting, Try again on a card in the middle), the cards below it and the branches hanging from them move down. A card you drag stays where you put it. The new **Organize cards** button in the zoom controls puts everything back in order, dragged cards included.
- Edit a question (⋯ → Edit question…). Saving creates a new branch next to the card with the edited question and answers it, and the original stays, as in ChatGPT. A card with nothing after it can also be replaced: the question changes and it is answered again in place. The very first question can only be replaced, and only while nothing follows it.
- Move a card (⋯ → Move to…): pick another card as its new parent. The card and everything that follows from it move together, and a card can't be moved under itself or its own descendants. Answers already given stay as they are; future questions use the new path as context, and the dialog says so.
- Error messages from the server now arrive with a stable code and show in the language of the interface.
- Toasts: if Try again or Stop fails, you now see a message instead of nothing.
- With no project yet, the empty canvas area says to create a project first.

### Changed

- Enter sends the question and Shift+Enter adds a new line, as in most chat apps (Ctrl/⌘+Enter still sends). The hint under the box says so. Enter while an input method (IME) is composing a word doesn't send.
- Ctrl+wheel zooms the canvas anywhere, even over the scrolling text of a card. The wheel alone still scrolls the card.
- The canvas has limits: you can't zoom out past the point where everything fits, and panning stops about half a screen past the cards, so they can't get lost. The minimap follows the same limits.
- "Fit all" frames the cards in the free area, clear of the question box, the zoom buttons and the minimap. The zoom buttons and minimap stay above the question box when it grows, and a canvas saved in a wide window opens inside the limits in a narrow one.
- Copy buttons show "Copied ✓" in green for a moment, or a visible error when the browser refuses the clipboard. Code blocks get their own copy button.

### Fixed

- Stopping an answer kills the whole process group on Linux and macOS (SIGTERM, then SIGKILL after 2 s), and the Windows `taskkill` has a time limit and a fallback, so a stuck CLI can't be left behind.
- A quoted passage on a card is announced as such to screen readers, and shows in full on hover.
- The light theme now survives a reload with `npm start`. The script that applies the saved theme was inline, and the Content-Security-Policy blocked it; it now loads from `/theme-init.js`.
- The model no longer acts as a coding agent with tools. SideThreads now replaces the Claude Code agent prompt (`--system-prompt`) with its own: no tools or computer access, how the `<historico>` block works, answers in Markdown. Before, it could write fake tool calls or invent command output. Input per question dropped from about 4,300 to about 1,300 tokens.
- The CLI runs in a fixed, empty folder (`<data>/run`) instead of a new temporary folder per question, so the prompt stays the same between questions and the prompt cache can be reused.
- Creating a project or canvas shows the name field at once and creates it only when you press Enter. Before, a fast click could create a second "New canvas" or leave the field on the wrong item.
- Sidebar: the rename, delete and new-canvas buttons appear when they get keyboard focus, and a project row is announced by its visible text (name and canvas count).
- Muted text (hints, token counts, section labels) was too faint to read comfortably in both themes; it now meets the WCAG AA contrast ratio. Links inside answers are underlined, so they don't depend on color alone.
- Deleting a card no longer triggers a stray position save for it that answered 404.

### Tests

- End-to-end suite with Playwright (Chromium) against the production build, using a fake model provider (`SIDETHREADS_PROVIDER=fake`, never for real use): asking and streaming, stop, Enter vs Shift+Enter, copy, details, branching from a selection, edit, move, delete, organize without overlap, theme and language persistence, and axe-core accessibility checks in both themes. Every test also fails on any browser console error. Run with `npm run test:e2e`; CI runs it on Ubuntu.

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
