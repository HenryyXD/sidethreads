/* The SideThreads playground: the real canvas flow, played by the visitor, with answers written in
   advance (no model behind this page). Pick a passage, ask about it, watch the branch fill. */
const root = document.querySelector('[data-st-play]');
if (root) play(root);

function play(app) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = s => app.querySelector(s);
  const view = $('.st-view'), sizer = $('.st-sizer'), world = $('.st-world');
  const pop = $('.st-pop'), popBtn = pop.querySelector('button');
  const ta = $('.st-comp textarea'), send = $('.st-send'), to = $('.st-comp__to b'), comp = $('.st-comp');
  const sugg = $('.st-sugg'), reset = $('.st-reset'), pill = $('.st-new');
  const guide = [...app.querySelectorAll('.st-guide span')];
  const main = $('.st-card--main');
  const firstHTML = world.innerHTML;

  const SCRIPT = {
    rayleigh: {
      q: 'Why 1/λ⁴ and not some other power?',
      a: 'A molecule is far smaller than the light’s wavelength, so the light’s electric field shakes its electrons as one tiny antenna. An oscillating dipole radiates power in proportion to its frequency to the fourth power, and frequency is c/λ. Halve the wavelength and the scattered light goes up sixteen times. Blue at 450 nm against red at 700 nm works out to about 5.9 times.'
    },
    violet: {
      q: 'Then why isn’t the sky violet?',
      a: 'Violet does scatter more, but three things work against it. Sunlight carries less violet than blue to begin with, some of it is absorbed high in the atmosphere, and your eyes are far less sensitive to it. The mix that reaches you, read by your cones, lands on sky blue.'
    },
    follow: {
      q: 'Then why are sunsets red?',
      a: 'At sunset the light crosses up to forty times more air to reach you. Along that path most of the blue is scattered out sideways, toward other people’s afternoon sky. What gets through is the long-wavelength end: orange and red, deeper still when dust or smoke is in the air.'
    },
    other: 'This page has no model behind it, so its answers are written in advance. In SideThreads, your question goes to Claude Code on your own plan, with only the cards on its path as context, and the answer streams into this card as it is written.'
  };

  let k = 1, compact = false, busy = 0;
  let target = null;            // { kind: 'main' } or { kind: 'branch', key, card }
  let typing = null;
  let mainCards = [main];
  let branchCount = 0;

  /* ---------------------------------------------------------------- sizing */
  function fit() {
    compact = view.clientWidth < 600;
    world.style.width = (compact ? view.clientWidth : 820) + 'px';
    k = compact ? 1 : Math.min(1, view.clientWidth / 820);
    world.style.transform = k < 1 ? `scale(${k})` : '';
    layout();
  }
  function geo() {
    const W = view.clientWidth;
    return compact ? { x1: 12, w: W - 24, x2: 30, bw: W - 42 } : { x1: 24, x2: 436, w: 360, bw: 360 };
  }
  function rel(el) {
    const w = world.getBoundingClientRect(), r = el.getBoundingClientRect();
    return { x: (r.left - w.left) / k, y: (r.top - w.top) / k, w: r.width / k, h: r.height / k };
  }
  const branchesOf = m => [...world.querySelectorAll('.st-card--branch')].filter(c => m.querySelector(`[data-key="${c.dataset.key}"]`));
  function layout() {
    const g = geo();
    if (compact) {
      /* One column: each branch opens under the card it came from. */
      let y = 16;
      mainCards.forEach(m => {
        m.style.left = g.x1 + 'px'; m.style.width = g.w + 'px'; m.style.top = y + 'px';
        y += m.offsetHeight + 28;
        branchesOf(m).forEach(c => { c.style.left = g.x2 + 'px'; c.style.width = g.bw + 'px'; c.style.top = y + 'px'; y += c.offsetHeight + 28; });
        y += 12;
      });
    } else {
      let y = 24;
      mainCards.forEach(c => { c.style.left = g.x1 + 'px'; c.style.width = g.w + 'px'; c.style.top = y + 'px'; y += c.offsetHeight + 56; });
      let by = 0;
      world.querySelectorAll('.st-card--branch').forEach(c => {
        const a = world.querySelector(`[data-key="${c.dataset.key}"]`);
        const want = a ? rel(a).y - 22 : 24;
        const top = Math.max(want, by);
        c.style.left = g.x2 + 'px'; c.style.width = g.bw + 'px'; c.style.top = top + 'px';
        by = top + c.offsetHeight + 24;
      });
    }
    const bottom = Math.max(...[...world.querySelectorAll('.st-card')].map(c => c.offsetTop + c.offsetHeight)) + 40;
    world.style.height = Math.max(bottom, view.clientHeight / k) + 'px';
    sizer.style.width = world.offsetWidth * k + 'px';
    sizer.style.height = world.offsetHeight * k + 'px';
    drawWires();
  }

  /* ---------------------------------------------------------------- connectors */
  function drawWires() {
    let wires = world.querySelector('.st-wires');
    if (!wires) {
      if (!world.querySelector('.st-card--branch') && mainCards.length < 2) return;
      wires = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      wires.setAttribute('class', 'st-wire st-wires');
      wires.setAttribute('aria-hidden', 'true');
      world.prepend(wires);
    }
    const paths = [];
    world.querySelectorAll('.st-card--branch').forEach(c => {
      const a = world.querySelector(`[data-key="${c.dataset.key}"]`);
      if (!a) return;
      const ar = rel(a), cr = rel(c), mr = rel(a.closest('.st-card'));
      if (compact) {
        const sx = 20, sy = mr.y + mr.h;
        paths.push({ key: c.dataset.key, d: `M${sx} ${sy} V${cr.y + 18} H${cr.x}`, dot: [sx, sy] });
        return;
      }
      const x0 = mr.x + mr.w, y0 = ar.y + ar.h / 2, x1 = cr.x, y1 = cr.y + 18;
      const dx = Math.max(30, (x1 - x0) / 2);
      paths.push({ key: c.dataset.key, d: `M${ar.x + ar.w + 2} ${y0} H${x0} C${x0 + dx} ${y0} ${x1 - dx} ${y1} ${x1} ${y1}`, dot: [x0, y0] });
    });
    for (let i = 1; !compact && i < mainCards.length; i++) {
      const p = rel(mainCards[i - 1]), c = rel(mainCards[i]);
      paths.push({ key: 'm' + i, d: `M${p.x + 28} ${p.y + p.h} V${c.y}`, dot: null });
    }
    const NS = 'http://www.w3.org/2000/svg';
    const keep = new Set();
    paths.forEach(p => {
      keep.add(p.key);
      let el = wires.querySelector(`path[data-w="${p.key}"]`);
      const fresh = !el;
      if (fresh) {
        el = document.createElementNS(NS, 'path');
        el.setAttribute('pathLength', '1');
        el.dataset.w = p.key;
        if (!reduced) el.classList.add('is-drawing', 'is-lit');
        wires.append(el);
        requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('is-drawing')));
        setTimeout(() => el.classList.remove('is-lit'), 1600);
      }
      el.setAttribute('d', p.d);
      let dot = wires.querySelector(`circle[data-w="${p.key}"]`);
      if (p.dot) {
        if (!dot) {
          dot = document.createElementNS(NS, 'circle');
          dot.dataset.w = p.key;
          dot.setAttribute('r', '3.5');
          dot.setAttribute('class', 'st-wire__dot');
          wires.append(dot);
        }
        dot.setAttribute('cx', p.dot[0]); dot.setAttribute('cy', p.dot[1]);
      }
    });
    wires.querySelectorAll('[data-w]').forEach(el => { if (!keep.has(el.dataset.w)) el.remove(); });
  }

  /* ---------------------------------------------------------------- the guide */
  function step(n) {
    guide.forEach((g, i) => { g.classList.toggle('is-on', i === n - 1); g.classList.toggle('is-done', i < n - 1 || n > guide.length); });
  }

  /* ---------------------------------------------------------------- passages */
  let popFor = null;
  world.addEventListener('click', e => {
    const a = e.target.closest('.st-anchor');
    if (!a || a.classList.contains('is-asked')) return;
    e.stopPropagation();
    openPop(a);
  });
  function openPop(a) {
    popFor = a;
    world.querySelectorAll('.st-anchor').forEach(x => x.classList.remove('is-hint'));
    const r = rel(a);
    pop.style.left = Math.max(8, r.x + r.w / 2 - 70) + 'px';
    pop.style.top = (r.y - 42) + 'px';
    world.append(pop);
    pop.classList.add('is-open');
    popBtn.focus({ preventScroll: true });
  }
  function closePop() { pop.classList.remove('is-open'); popFor = null; }
  document.addEventListener('click', e => { if (popFor && !pop.contains(e.target)) closePop(); });
  pop.addEventListener('keydown', e => { if (e.key === 'Escape') { const a = popFor; closePop(); a && a.focus(); } });
  popBtn.addEventListener('click', () => { const a = popFor; closePop(); if (a) branch(a); });

  function branch(a) {
    const key = a.dataset.key;
    a.classList.add('is-asked');
    a.setAttribute('aria-disabled', 'true');
    const card = document.createElement('article');
    card.className = 'st-card st-card--branch is-new is-active';
    card.dataset.key = key;
    card.innerHTML = `<div class="st-card__head"><span class="st-card__q" aria-hidden="true">?</span><span class="st-card__title">New question</span></div>
      <div class="st-card__body"><p class="st-quote">${a.textContent}</p><div class="st-answer"></div></div>`;
    world.append(card);
    world.querySelectorAll('.st-card').forEach(c => c !== card && c.classList.remove('is-active'));
    branchCount++;
    layout();
    requestAnimationFrame(() => requestAnimationFrame(() => card.classList.remove('is-new')));
    seen(card);
    target = { kind: 'branch', key, card };
    to.textContent = `Main ↳ ${a.textContent}`;
    sugg.hidden = true;
    step(2);
    comp.classList.add('is-ready');
    typeIn(SCRIPT[key].q);
  }

  /* ---------------------------------------------------------------- the composer */
  function typeIn(text) {
    stopTyping();
    ta.value = '';
    sync();
    if (reduced) { ta.value = text; sync(); return; }
    let i = 0;
    const chars = [...text];
    typing = setInterval(() => {
      ta.value += chars[i++];
      sync();
      if (i >= chars.length) stopTyping();
    }, 38);
  }
  function stopTyping() { if (typing) { clearInterval(typing); typing = null; } }
  function sync() { send.disabled = !ta.value.trim(); }
  ta.addEventListener('keydown', e => {
    stopTyping();
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submit(); }
  });
  ta.addEventListener('pointerdown', stopTyping);
  ta.addEventListener('input', sync);
  send.addEventListener('click', submit);
  sugg.addEventListener('click', () => { target = { kind: 'main' }; to.textContent = 'Main'; typeIn(SCRIPT.follow.q); comp.classList.add('is-ready'); sugg.hidden = true; });

  function submit() {
    stopTyping();
    const q = ta.value.trim();
    if (!q) return;
    ta.value = ''; sync();
    comp.classList.remove('is-ready');
    const norm = s => s.toLowerCase().replace(/[^a-z0-9λ⁴]/g, '');
    let card, answer, pathNote;
    if (target && target.kind === 'branch') {
      card = target.card;
      answer = norm(q) === norm(SCRIPT[target.key].q) ? SCRIPT[target.key].a : SCRIPT.other;
      pathNote = 'Sent: the main card, the passage, this question';
    } else {
      card = document.createElement('article');
      card.className = 'st-card st-card--main-next st-card--below is-new';
      card.innerHTML = `<div class="st-card__head"><span class="st-card__q" aria-hidden="true">?</span><span class="st-card__title"></span></div>
        <div class="st-card__body"><div class="st-answer"></div></div>`;
      world.append(card);
      mainCards.push(card);
      answer = norm(q) === norm(SCRIPT.follow.q) ? SCRIPT.follow.a : SCRIPT.other;
      pathNote = `Sent: ${mainCards.length - 1} card${mainCards.length > 2 ? 's' : ''} above, no branches`;
      layout();
      requestAnimationFrame(() => requestAnimationFrame(() => card.classList.remove('is-new')));
      seen(card);
    }
    world.querySelectorAll('.st-card').forEach(c => c.classList.toggle('is-active', c === card));
    card.querySelector('.st-card__title').textContent = q;
    step(3);
    target = { kind: 'main' };
    to.textContent = 'Main';
    stream(card, answer, pathNote);
  }

  /* ---------------------------------------------------------------- streaming */
  function stream(card, text, note) {
    busy++;
    const out = card.querySelector('.st-answer');
    out.innerHTML = `<span class="st-path"><i></i>${note}</span><p class="st-out" aria-live="polite"><span class="st-think" aria-label="Thinking"><i></i><i></i><i></i></span></p>`;
    const p = out.querySelector('.st-out');
    layout();
    const toks = text.match(/\S+\s*/g) || [];
    const finish = () => {
      p.textContent = text;
      const foot = document.createElement('div');
      foot.className = 'st-card__foot';
      foot.innerHTML = `<span>~${Math.round(text.length / 4)} tokens</span><span>Copy answer</span>`;
      card.append(foot);
      busy--;
      layout();
      done();
    };
    if (reduced) { setTimeout(finish, 200); return; }
    setTimeout(() => {
      p.textContent = '';
      const t = document.createTextNode('');
      const caret = document.createElement('span');
      caret.className = 'st-caret';
      p.append(t, caret);
      let i = 0;
      const tick = () => {
        if (!app.isConnected) return;
        const n = 1 + Math.floor(Math.random() * 3);
        t.data += toks.slice(i, i + n).join('');
        i += n;
        if (i % 6 < 3) layout();
        if (i >= toks.length) { caret.remove(); finish(); return; }
        setTimeout(tick, 40 + Math.random() * 70);
      };
      tick();
    }, 650);
  }
  function done() {
    if (busy) return;
    const open = world.querySelector('.st-anchor:not(.is-asked)');
    if (mainCards.length < 2) { sugg.hidden = false; }
    if (open) open.classList.add('is-hint');
    step(4);
    reset.hidden = false;
  }

  /* ---------------------------------------------------------------- "New response", never a jump */
  function seen(card) {
    requestAnimationFrame(() => {
      const v = view.getBoundingClientRect(), r = card.getBoundingClientRect();
      const out = r.left > v.right - 40 || r.top > v.bottom - 40 || r.right < v.left + 40;
      if (!out) return;
      pill.classList.add('is-on');
      pill.onclick = () => {
        const w = world.getBoundingClientRect();
        view.scrollTo({ left: (r.left - w.left) - 16, top: Math.max(0, (r.top - w.top) - 16), behavior: reduced ? 'auto' : 'smooth' });
        pill.classList.remove('is-on');
      };
    });
  }
  view.addEventListener('scroll', () => {
    if (!pill.classList.contains('is-on')) return;
    const c = world.querySelector('.st-card.is-active');
    if (!c) return;
    const v = view.getBoundingClientRect(), r = c.getBoundingClientRect();
    if (r.left < v.right - 60 && r.top < v.bottom - 60) pill.classList.remove('is-on');
  }, { passive: true });

  /* ---------------------------------------------------------------- start over */
  reset.addEventListener('click', () => {
    stopTyping();
    world.innerHTML = firstHTML;
    mainCards = [world.querySelector('.st-card--main')];
    world.append(pop);
    target = null; busy = 0; branchCount = 0;
    ta.value = ''; sync();
    to.textContent = 'Main';
    sugg.hidden = true; reset.hidden = true; pill.classList.remove('is-on');
    comp.classList.remove('is-ready');
    view.scrollTo(0, 0);
    step(1);
    fit();
    world.querySelector('.st-anchor').focus({ preventScroll: true });
  });

  /* main thread questions before any passage: allowed, as in the app */
  target = { kind: 'main' };
  sync();
  step(1);
  new ResizeObserver(fit).observe(view);
  fit();
}

/* The hero's connector: from the marked passage to the branch card, measured so it fits the type as set. */
const hero = document.querySelector('.st-hero .st-win__canvas');
if (hero) {
  const place = () => {
    const a = hero.querySelector('[data-hero-anchor]'), b = hero.querySelector('.st-card--branch'), m = hero.querySelector('.st-card--main');
    const path = hero.querySelector('.st-wire path'), dot = hero.querySelector('.st-wire circle');
    if (!a || !b || !m || getComputedStyle(m).display === 'none') return;
    const c = hero.getBoundingClientRect(), r = a.getBoundingClientRect();
    const x0 = m.offsetLeft + m.offsetWidth, y0 = r.top - c.top + r.height / 2;
    const x1 = b.offsetLeft, y1 = b.offsetTop + 18, dx = Math.max(24, (x1 - x0) / 2);
    path.setAttribute('d', `M${r.right - c.left + 2} ${y0} H${x0} C${x0 + dx} ${y0} ${x1 - dx} ${y1} ${x1} ${y1}`);
    dot.setAttribute('cx', x0); dot.setAttribute('cy', y0);
  };
  place();
  new ResizeObserver(place).observe(hero);
  document.fonts && document.fonts.ready.then(place);
}
