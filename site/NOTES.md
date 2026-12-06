# Landing page notes

Static site in `site/`, published to GitHub Pages from `main` by `.github/workflows/pages.yml`. No build step.

## Look and decisions

- Dark is the default theme whatever the system prefers (a pre-paint script in `<head>` reads `st-theme`, else dark). The light toggle works and persists. Language is `st-lang` (else Portuguese when the browser says `pt`). Page motion is `st-motion`.
- Own design system in `st.css` (tokens per theme, grain overlay, glass, glow). The old kit runtime (`system.css`, motion layer, layout recipes) is gone; `assets/` keeps only the three real icons the page uses (Node.js, Claude Code, SQLite). Fonts are self-hosted in `fonts/` (Geist, Geist Mono, Source Serif 4, latin subsets), so the page makes no third-party request.
- Brand blue `#3B82F6`. White on that blue is about 3.7:1, so primary buttons are an ink pill (light on dark, dark on light) with a blue glow. Blue text uses `--accent-t` (`#7db0ff` dark, `#1d4ed8` light).
- Hero: headline, the live demo in a glowing frame. `demo.js` plays a scripted scene (select a passage, type a question, a branch grows, a second branch, the path lights), loops while in view, has a pause button, rests off screen and when page motion is off, and shows the finished frame under `prefers-reduced-motion`. Clicking a passage or the composer hands the canvas over (the answers are written in advance, and the page says so).
- Aurora (`bg.js`): one small WebGL fragment shader per section marked `data-aurora` (hero, privacy, closing), half resolution, 30 fps cap, drawn only while visible and with motion on, one still frame under reduced motion. The CSS gradients in `st.css` are the fallback and sit behind it. Counters for tests: `window.__stBg.{frames,active,contexts}`.
- Sections: hero, situations (tabs), how it works (context-path tree), bento of 0.2 features (live UI fragments), privacy (diagram plus the exact CLI flags), install (terminal with copy), FAQ, closing call.
- Copy: mixed tone. Plain and concrete up top, technical lower down. Only facts from README/CHANGELOG, no invented numbers, no testimonials. Run `copy-lint` after any edit (see below).
- i18n: English is the markup, Portuguese (Brazilian) is the `PT` dictionary in `i18n.js`, keyed by `data-i18n` / `data-i18n-aria` / `data-i18n-ph`. The demo has its own EN/PT strings in `demo.js`.

## Preview

```
cd site
python -m http.server 4500
```

Then open http://127.0.0.1:4500/. Or `node site-tests/server.mjs` from the repo root (port 4392).

## Cache-bust rule

`st.css`, `i18n.js` and `st.js` are loaded with `?v=N` in `index.html`; `st.js` imports `./i18n.js?v=N`, `./bg.js?v=N` and `./demo.js?v=N`, and `bg.js` / `demo.js` import `./i18n.js?v=N`. Bump all of them together (same N everywhere) whenever any of these files changes. Current N: 21. A mismatch loads i18n twice and breaks the language and theme state.

## Checks

- `npm run test:site` (config `playwright.site.config.ts`, specs in `site-tests/`, static server `site-tests/server.mjs`): clean console and requests with nothing third-party, anchors and external hrefs, EN/PT swap with key coverage both ways and persistence, theme default/toggle/persist, demo plays/pauses/off-screen/reduced motion/takeover/reset/phone, shader draws and stops when hidden, tabs and tree and FAQ, copy buttons, mobile menu, axe (zero critical or serious in both themes and both languages), overflow and overlap at 1440/1024/768/390, page weight, full-page screenshots in `site/shots/` (gitignored: `<width>-<theme>.png`).
- CI: the `site` job in `.github/workflows/ci.yml` (ubuntu).
- Copy: `node <skill>/scripts/copy-lint.mjs index.html --kind software` gives 0 FAIL, 0 WARN. INFO notes left on purpose: "instead of" in a medical sentence of the demo, and three technical lists of three (roadmap items, what a question sends, tools the model gets).
- design-taste-frontend gate (`gate.mjs index.html`): not clean: 51 findings open when its three rounds ran out. Five waivers in `.taste-skill/waivers.json` (glow spill, install terminal as the visual, accordion FAQ, two app-mock nestings), each with its reason there. Remaining findings, reason: the kit's gate enforces its own template (one section per screen with fixed heights, shared split lines and container edges, no figcaptions, its motion layer and dealt moments, one button height, no scroll-triggered draws, a visual in every section). This page was asked to be a rich dark, varied-rhythm design with a live demo and shader background, which conflicts with those rules by design. Fixed from the gate: nav link wrapping at 1024, split columns top-aligned, 44px tap target for text links on phones, the clipped version pill on phones. Remaining findings are the structural classes above and the demo's inline passage buttons (inside running text). The `flow-cap` figcaption is screen-reader only text. No file of the kit was edited.
