/* Page behaviour: the demo canvas, tabs, the how-it-works tree, the feature tiles, the privacy flow,
   the stuck nav and the aurora. Language, theme, motion and copy buttons live in i18n.js. */
import { motionOn } from './i18n.js?v=21';
import { mountAurora } from './bg.js?v=21';
import { mountDemo } from './demo.js?v=21';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* runs cb(true/false) as an element enters and leaves the screen */
function whenVisible(el, cb, opts) {
  new IntersectionObserver(es => es.forEach(e => cb(e.isIntersecting)), opts || { threshold: 0.2 }).observe(el);
}

/* the nav gets a glass background once the page moves */
const nav = $('.nav');
const stick = () => nav && nav.classList.toggle('is-stuck', scrollY > 8);
addEventListener('scroll', stick, { passive: true });
stick();

/* the demo */
const app = $('[data-st-play]');
if (app) mountDemo(app);

/* situations: tabs with arrow keys; each canvas draws itself when shown */
(function tabs() {
  const list = $('[role="tablist"]');
  if (!list) return;
  const tabs = $$('[role="tab"]', list);
  const panels = tabs.map(t => document.getElementById(t.getAttribute('aria-controls')));
  const box = $('.st-uses');
  let seen = true; /* drawn at load, so nothing is revealed as the section scrolls into view */
  panels.forEach(p => p.classList.add('is-drawable'));
  const draw = p => {
    p.classList.remove('is-drawn');
    if (reduced || !motionOn()) { p.classList.add('is-drawn'); return; }
    requestAnimationFrame(() => requestAnimationFrame(() => p.classList.add('is-drawn')));
  };
  const current = () => tabs.findIndex(t => t.getAttribute('aria-selected') === 'true');
  /* the line from the marked phrase to its branch card, measured on the shown panel */
  const wire = p => {
    const cv = $('.st-use__canvas', p), svg = $('.st-wire', cv), mark = $('.st-mark', cv);
    const main = $('.st-card--main', cv), br = $('.st-card--branch', cv);
    if (!svg || !mark || !br || p.hidden) return;
    const c = cv.getBoundingClientRect(), m = mark.getBoundingClientRect();
    const bx = br.offsetLeft, by = br.offsetTop + 20;
    let d, dot;
    if (br.offsetLeft < main.offsetLeft + main.offsetWidth - 4) {
      const sx = 14, sy = main.offsetTop + main.offsetHeight;
      d = `M${sx} ${sy} V${by} H${bx}`; dot = [sx, sy];
    } else {
      const x0 = main.offsetLeft + main.offsetWidth, y0 = m.top - c.top + m.height / 2, dx = (bx - x0) / 2;
      d = `M${m.right - c.left + 2} ${y0} H${x0} C${x0 + dx} ${y0} ${bx - dx} ${by} ${bx} ${by}`; dot = [x0, y0];
    }
    $('path', svg).setAttribute('d', d);
    const o = $('circle', svg);
    o.setAttribute('cx', dot[0]); o.setAttribute('cy', dot[1]);
  };
  const rewire = () => panels.forEach(wire);
  const select = (i, focus) => {
    tabs.forEach((t, j) => {
      t.setAttribute('aria-selected', String(i === j));
      t.tabIndex = i === j ? 0 : -1;
      panels[j].hidden = i !== j;
    });
    if (focus) tabs[i].focus();
    wire(panels[i]);
    if (seen || reduced) draw(panels[i]);
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(i, false));
    t.addEventListener('keydown', e => {
      const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (k) { e.preventDefault(); select((i + k + tabs.length) % tabs.length, true); }
      else if (e.key === 'Home') { e.preventDefault(); select(0, true); }
      else if (e.key === 'End') { e.preventDefault(); select(tabs.length - 1, true); }
    });
  });
  draw(panels[current()]);
  rewire();
  if (box) new ResizeObserver(rewire).observe(box);
  document.addEventListener('st:lang', () => requestAnimationFrame(rewire));
  if (document.fonts) document.fonts.ready.then(rewire);
  if (box) whenVisible(box, v => {
    if (!v || seen) return;
    seen = true;
    draw(panels[current()]);
  }, { threshold: 0.3 });
})();

/* the context path: a short loop that lights the sent cards one by one */
(function tree() {
  const box = $('.panel--tree');
  if (!box) return;
  const btn = $('[data-tree-pause]', box);
  const items = $$('[data-step-at]', box);
  let step = -1, timer = 0, vis = false, paused = false;
  const show = n => items.forEach(el => el.classList.toggle('is-on', +el.dataset.stepAt <= n));
  const run = () => vis && !paused && motionOn() && !document.hidden && !reduced;
  const tick = () => {
    timer = 0;
    if (!run()) return;
    step = step >= 6 ? -1 : step + 1;
    show(step);
    timer = setTimeout(tick, step === 5 ? 3200 : step === -1 ? 900 : 800);
  };
  const sync = () => {
    btn.setAttribute('aria-pressed', String(paused));
    if (run() && !timer) timer = setTimeout(tick, 400);
    if (!run() && timer) { clearTimeout(timer); timer = 0; }
  };
  if (reduced) show(5);
  whenVisible(box, v => { vis = v; sync(); }, { threshold: 0.3 });
  btn.addEventListener('click', () => { paused = !paused; if (paused && step < 0) { step = 5; show(5); } sync(); });
  document.addEventListener('st:motion', sync);
  document.addEventListener('visibilitychange', sync);
})();

/* feature tiles: a spotlight that follows the pointer, and loops that run only while visible */
$$('[data-tile]').forEach(t => {
  t.addEventListener('pointermove', e => {
    const r = t.getBoundingClientRect();
    t.style.setProperty('--mx', e.clientX - r.left + 'px');
    t.style.setProperty('--my', e.clientY - r.top + 'px');
  });
  whenVisible(t, v => t.classList.toggle('is-inview', v), { threshold: 0.15 });
});

/* privacy flow: the SMIL animation runs only while visible and until it is paused */
(function flow() {
  const fig = $('.flow');
  const svg = fig && $('.flow__wires', fig);
  const btn = $('.flow__pause');
  if (!svg || !svg.pauseAnimations) return;
  let vis = false, paused = false;
  const sync = () => {
    const run = vis && !paused && motionOn() && !document.hidden && !reduced;
    if (run) svg.unpauseAnimations(); else svg.pauseAnimations();
    btn.setAttribute('aria-pressed', String(paused));
  };
  svg.pauseAnimations();
  whenVisible(fig, v => { vis = v; sync(); }, { threshold: 0.2 });
  btn.addEventListener('click', () => { paused = !paused; sync(); });
  document.addEventListener('st:motion', sync);
  document.addEventListener('visibilitychange', sync);
})();

mountAurora();
