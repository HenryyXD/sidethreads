/* The SideThreads canvas in the hero, played by the visitor or on its own: the real canvas flow with
   answers written in advance (no model behind this page). It opens one branch by itself (JR Pass),
   then leaves the second passage (Suica) to the visitor. Also draws the branch lines of the use-case tabs. */
import { lang } from './i18n.js?v=16';

const T = {
  en: {
    title: 'Plan a 10-day trip to Japan in April',
    body: '<b>Getting around:</b> between cities you could use a <button type="button" class="st-anchor" data-key="jr">JR Pass</button>; inside them, tap an IC card like <button type="button" class="st-anchor" data-key="suica">Suica</button> on trains and buses. <b>Days 1–4, Tokyo:</b> Asakusa, Shibuya and a day trip to Nikko. <b>Days 5–8, Kyoto</b>, about 2¼ hours away by shinkansen: Fushimi Inari early, Arashiyama, a day in Nara. <b>Days 9–10, Osaka</b>, then fly home from Kansai.',
    jr: { q: 'Is it worth it for this route?',
      a: 'Probably not. A 7-day JR Pass costs ¥50,000 since the October 2023 price rise. Your long rides are Tokyo to Kyoto (about ¥14,000 one way on the Nozomi) and Kyoto to Osaka (under ¥600 on a local train). Even with the Nikko day trip, single tickets come to roughly half the pass. Buy them as you go.' },
    suica: { q: 'Do I need one in Kyoto?',
      a: 'Not strictly, but it saves a lot of fumbling for coins. Kyoto’s subway and city buses take Suica and the other IC cards, and so do most convenience stores. Many temples and small shops still want cash, so carry some yen too. On an iPhone or Apple Watch you can add Suica to Apple Wallet and top it up there.' },
    follow: { q: 'Then what should I book first?',
      a: 'Your Kyoto hotel. Early April is cherry blossom season, and central rooms fill months ahead. Next, the shinkansen from Tokyo to Kyoto: reserved seats open a month before travel, and the seats with room for big suitcases go first. Restaurants and the Ghibli Museum come after, each on its own release date.' },
    other: 'This page has no AI behind it, so its answers are written in advance. In SideThreads, your question goes to your AI with only the cards on its path as context, and the answer streams into this card as it is written.',
    main: 'Main', newq: 'New question', ask: 'Ask in Main: ',
    sentBranch: 'Sent: the main card, the passage and this question',
    sentMain: n => `Sent: ${n} card${n > 1 ? 's' : ''} above, no branches`,
    tokens: n => `~${n} tokens`, copy: 'Copy answer', thinking: 'Thinking',
  },
  pt: {
    title: 'Planeje 10 dias no Japão em abril',
    body: '<b>Transporte:</b> entre cidades, dá para usar o <button type="button" class="st-anchor" data-key="jr">JR Pass</button>; dentro delas, um cartão IC como o <button type="button" class="st-anchor" data-key="suica">Suica</button> nos trens e ônibus. <b>Dias 1–4, Tóquio:</b> Asakusa, Shibuya e um bate-volta a Nikko. <b>Dias 5–8, Kyoto</b>, a cerca de 2h15 de shinkansen: Fushimi Inari cedo, Arashiyama e um dia em Nara. <b>Dias 9–10, Osaka</b>, e a volta pelo aeroporto de Kansai.',
    jr: { q: 'Vale a pena para esse roteiro?',
      a: 'Provavelmente não. O JR Pass de 7 dias custa ¥50.000 desde o aumento de outubro de 2023. Seus trechos longos são Tóquio–Kyoto (cerca de ¥14.000 só a ida, no Nozomi) e Kyoto–Osaka (menos de ¥600 no trem local). Mesmo com o bate-volta a Nikko, as passagens avulsas saem por mais ou menos metade do passe. Compre conforme for.' },
    suica: { q: 'Preciso de um em Kyoto?',
      a: 'Não é obrigatório, mas evita muita moeda na mão. O metrô e os ônibus de Kyoto aceitam o Suica e outros cartões IC, assim como a maioria das lojas de conveniência. Muitos templos e lojinhas ainda só aceitam dinheiro, então leve ienes também. No iPhone ou Apple Watch, dá para adicionar o Suica à Carteira e recarregar por lá.' },
    follow: { q: 'Então, o que reservo primeiro?',
      a: 'O hotel em Kyoto. O começo de abril é a época das cerejeiras, e os quartos no centro esgotam com meses de antecedência. Depois, o shinkansen Tóquio–Kyoto: os assentos reservados abrem um mês antes da viagem, e os lugares com espaço para mala grande acabam primeiro. Restaurantes e o Museu Ghibli vêm depois, cada um na sua data de abertura.' },
    other: 'Esta página não tem IA por trás, então as respostas foram escritas antes. No SideThreads, sua pergunta vai para a sua IA só com os cards do caminho como contexto, e a resposta aparece neste card enquanto é escrita.',
    main: 'Principal', newq: 'Nova pergunta', ask: 'Perguntar na Principal: ',
    sentBranch: 'Enviado: o card principal, o trecho e esta pergunta',
    sentMain: n => `Enviado: ${n} card${n > 1 ? 's' : ''} acima, sem ramos`,
    tokens: n => `~${n} tokens`, copy: 'Copiar resposta', thinking: 'Pensando',
  },
};

const root = document.querySelector('[data-st-play]');
if (root) play(root);

function play(app) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = s => app.querySelector(s);
  const view = $('.st-view'), sizer = $('.st-sizer'), world = $('.st-world');
  const pop = $('.st-pop'), popBtn = pop.querySelector('button');
  const ta = $('.st-comp textarea'), send = $('.st-send'), to = $('.st-comp__to b'), comp = $('.st-comp');
  const sugg = $('.st-sugg'), reset = $('.st-reset'), pill = $('.st-new');
  const guide = [...app.querySelectorAll('.st-guide > span')];
  let S = T[lang()];

  let k = 1, compact = false, busy = 0;
  let target = null;            // { kind: 'main' } or { kind: 'branch', key, card }
  let typing = null;
  let mainCards = [];
  const W0 = 880;               // the world's width before it is scaled to the view

  /* ---------------------------------------------------------------- the first card, in the page's language */
  function build() {
    world.innerHTML = `<article class="st-card st-card--main">
      <div class="st-card__head"><span class="st-card__q" aria-hidden="true">?</span><span class="st-card__title">${S.title}</span></div>
      <div class="st-card__body"><p>${S.body}</p></div>
      <div class="st-card__foot"><span>${S.tokens(118)}</span><span>${S.copy}</span></div></article>`;
    world.append(pop);
    mainCards = [world.querySelector('.st-card--main')];
    world.querySelector('[data-key="jr"]').classList.add('is-hint');
  }
  const noComposer = () => getComputedStyle(comp).display === 'none';

  /* ---------------------------------------------------------------- sizing */
  function fit() {
    compact = view.clientWidth < 600;
    world.style.width = (compact ? view.clientWidth : W0) + 'px';
    k = compact ? 1 : Math.min(1, view.clientWidth / W0);
    world.style.transform = k < 1 ? `scale(${k})` : '';
    layout();
  }
  function geo() {
    const W = view.clientWidth;
    return compact ? { x1: 12, w: W - 24, x2: 30, bw: W - 42 } : { x1: 24, x2: 470, w: 400, bw: 386 };
  }
  function rel(el) {
    const w = world.getBoundingClientRect(), r = el.getBoundingClientRect();
    return { x: (r.left - w.left) / k, y: (r.top - w.top) / k, w: r.width / k, h: r.height / k };
  }
  const branchesOf = m => [...world.querySelectorAll('.st-card--branch')].filter(c => m.querySelector(`[data-key="${c.dataset.key}"]`));
  function layout() {
    if (!mainCards.length) return;
    const g = geo();
    if (compact) {
      /* one column: each branch opens under the card it came from */
      let y = 12;
      mainCards.forEach(m => {
        m.style.left = g.x1 + 'px'; m.style.width = g.w + 'px'; m.style.top = y + 'px';
        y += m.offsetHeight + 28;
        branchesOf(m).forEach(c => { c.style.left = g.x2 + 'px'; c.style.width = g.bw + 'px'; c.style.top = y + 'px'; y += c.offsetHeight + 28; });
        y += 12;
      });
    } else {
      let y = 20;
      mainCards.forEach(c => { c.style.left = g.x1 + 'px'; c.style.width = g.w + 'px'; c.style.top = y + 'px'; y += c.offsetHeight + 48; });
      let by = 0;
      world.querySelectorAll('.st-card--branch').forEach(c => {
        const a = world.querySelector(`[data-key="${c.dataset.key}"]`);
        const want = a ? rel(a).y - 22 : 20;
        const top = Math.max(12, want, by);
        c.style.left = g.x2 + 'px'; c.style.width = g.bw + 'px'; c.style.top = top + 'px';
        by = top + c.offsetHeight + 20;
      });
    }
    const bottom = Math.max(...[...world.querySelectorAll('.st-card')].map(c => c.offsetTop + c.offsetHeight)) + 32;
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
      const dx = Math.max(24, (x1 - x0) / 2);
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
      if (!el) {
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

  /* ---------------------------------------------------------------- on its own, until the visitor takes over */
  let demoTimers = [], demoOff = false;
  const later = (fn, ms) => { if (!demoOff) demoTimers.push(setTimeout(fn, ms)); };
  function cancelDemo() { demoOff = true; demoTimers.forEach(clearTimeout); demoTimers = []; }
  app.addEventListener('pointerdown', cancelDemo, true);
  app.addEventListener('keydown', cancelDemo, true);
  function demo() {
    const a = world.querySelector('[data-key="jr"]');
    if (!a || a.classList.contains('is-asked')) return;
    later(() => openPop(a, false), reduced ? 0 : 700);
    later(() => { closePop(); branch(a, true); }, reduced ? 0 : 1900);
  }

  /* ---------------------------------------------------------------- passages */
  let popFor = null;
  world.addEventListener('click', e => {
    const a = e.target.closest('.st-anchor');
    if (!a || a.classList.contains('is-asked')) return;
    e.stopPropagation();
    openPop(a, true);
  });
  function openPop(a, focus) {
    popFor = a;
    world.querySelectorAll('.st-anchor').forEach(x => x.classList.remove('is-hint'));
    a.classList.add('is-picked');
    const r = rel(a);
    pop.style.left = Math.max(8, r.x + r.w / 2 - 80) + 'px';
    pop.style.top = (r.y - 42) + 'px';
    world.append(pop);
    pop.classList.add('is-open');
    if (focus) popBtn.focus({ preventScroll: true });
  }
  function closePop() {
    pop.classList.remove('is-open');
    world.querySelectorAll('.st-anchor.is-picked').forEach(x => x.classList.remove('is-picked'));
    popFor = null;
  }
  document.addEventListener('click', e => { if (popFor && !pop.contains(e.target) && !e.target.closest('.st-anchor')) closePop(); });
  pop.addEventListener('keydown', e => { if (e.key === 'Escape') { const a = popFor; closePop(); a && a.focus(); } });
  popBtn.addEventListener('click', () => { const a = popFor; closePop(); if (a) branch(a, false); });

  function branch(a, auto) {
    const key = a.dataset.key;
    a.classList.add('is-asked');
    a.setAttribute('aria-disabled', 'true');
    const card = document.createElement('article');
    card.className = 'st-card st-card--branch is-new is-active';
    card.dataset.key = key;
    card.innerHTML = `<div class="st-card__head"><span class="st-card__q" aria-hidden="true">?</span><span class="st-card__title is-draft">${S.newq}</span></div>
      <div class="st-card__body"><p class="st-quote">${a.textContent}</p><div class="st-answer"></div></div>`;
    world.append(card);
    world.querySelectorAll('.st-card').forEach(c => c !== card && c.classList.remove('is-active'));
    layout();
    requestAnimationFrame(() => requestAnimationFrame(() => card.classList.remove('is-new')));
    seen(card);
    target = { kind: 'branch', key, card };
    to.textContent = `${S.main} ↳ ${a.textContent}`;
    sugg.hidden = true;
    step(2);
    comp.classList.add('is-ready');
    /* on a phone there is no composer to press, and on its own nobody presses: it sends once written */
    const g = gen;
    typeIn(S[key].q, () => {
      if (!(auto || noComposer())) return;
      setTimeout(() => { if (g === gen && target && target.card === card && ta.value.trim()) submit(); }, reduced ? 0 : 650);
    });
  }

  /* ---------------------------------------------------------------- the composer */
  function typeIn(text, then) {
    stopTyping();
    ta.value = '';
    sync();
    if (reduced) { ta.value = text; sync(); then && then(); return; }
    let i = 0;
    const chars = [...text];
    typing = setInterval(() => {
      ta.value += chars[i++];
      sync();
      if (i >= chars.length) { stopTyping(); then && then(); }
    }, 36);
  }
  function stopTyping() { if (typing) { clearInterval(typing); typing = null; } }
  function sync() {
    send.disabled = !ta.value.trim();
    /* the branch card's head shows the question as it is written */
    if (target && target.kind === 'branch') {
      const t = target.card.querySelector('.st-card__title');
      t.textContent = ta.value || S.newq;
      t.classList.toggle('is-draft', !ta.value);
    }
  }
  ta.addEventListener('keydown', e => {
    stopTyping();
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submit(); }
  });
  ta.addEventListener('pointerdown', stopTyping);
  ta.addEventListener('input', sync);
  send.addEventListener('click', submit);
  sugg.addEventListener('click', () => { target = { kind: 'main' }; to.textContent = S.main; typeIn(S.follow.q); comp.classList.add('is-ready'); sugg.hidden = true; });

  function submit() {
    stopTyping();
    const q = ta.value.trim();
    if (!q) return;
    const norm = s => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
    let card, answer, pathNote;
    if (target && target.kind === 'branch') {
      card = target.card;
      answer = norm(q) === norm(S[target.key].q) ? S[target.key].a : S.other;
      pathNote = S.sentBranch;
    } else {
      card = document.createElement('article');
      card.className = 'st-card st-card--main-next st-card--below is-new';
      card.innerHTML = `<div class="st-card__head"><span class="st-card__q" aria-hidden="true">?</span><span class="st-card__title"></span></div>
        <div class="st-card__body"><div class="st-answer"></div></div>`;
      world.append(card);
      mainCards.push(card);
      answer = norm(q) === norm(S.follow.q) ? S.follow.a : S.other;
      pathNote = S.sentMain(mainCards.length - 1);
      layout();
      requestAnimationFrame(() => requestAnimationFrame(() => card.classList.remove('is-new')));
      seen(card);
    }
    target = { kind: 'main' };
    ta.value = ''; sync();
    comp.classList.remove('is-ready');
    world.querySelectorAll('.st-card').forEach(c => c.classList.toggle('is-active', c === card));
    const title = card.querySelector('.st-card__title');
    title.textContent = q; title.classList.remove('is-draft');
    step(3);
    to.textContent = S.main;
    stream(card, answer, pathNote);
  }

  /* ---------------------------------------------------------------- streaming */
  let gen = 0;                  // a language change or "start over" ends every stream still running
  function stream(card, text, note) {
    busy++;
    const g = gen;
    const out = card.querySelector('.st-answer');
    out.innerHTML = `<span class="st-path"><i></i>${note}</span><p class="st-out" aria-live="polite"><span class="st-think" aria-label="${S.thinking}"><i></i><i></i><i></i></span></p>`;
    const p = out.querySelector('.st-out');
    layout();
    const toks = text.match(/\S+\s*/g) || [];
    const finish = () => {
      if (g !== gen) return;
      p.textContent = text;
      const foot = document.createElement('div');
      foot.className = 'st-card__foot';
      foot.innerHTML = `<span>${S.tokens(Math.round(text.length / 4))}</span><span>${S.copy}</span>`;
      card.append(foot);
      busy--;
      layout();
      done();
    };
    if (reduced) { setTimeout(finish, 200); return; }
    setTimeout(() => {
      if (g !== gen) return;
      p.textContent = '';
      const t = document.createTextNode('');
      const caret = document.createElement('span');
      caret.className = 'st-caret';
      p.append(t, caret);
      let i = 0;
      const tick = () => {
        if (g !== gen) return;
        const n = 1 + Math.floor(Math.random() * 3);
        t.data += toks.slice(i, i + n).join('');
        i += n;
        if (i % 6 < 3) { layout(); follow(card); }
        if (i >= toks.length) { caret.remove(); finish(); return; }
        setTimeout(tick, 40 + Math.random() * 60);
      };
      tick();
    }, 600);
  }
  /* while it plays on its own, the canvas keeps the answer being written in view (the visitor's own
     questions get the app's "New response" pill instead) */
  function follow(card) {
    if (demoOff) return;
    const v = view.getBoundingClientRect(), r = card.getBoundingClientRect();
    const over = r.bottom - v.bottom + 16;
    if (over <= 0) return;
    let to = view.scrollTop + Math.min(over, Math.max(0, r.top - v.top - 12));
    /* a branch beside the main card: keep the main card's title in view */
    const m = world.querySelector('.st-card--main').getBoundingClientRect();
    if (r.left >= m.right - 4) to = Math.min(to, view.scrollTop + m.top - v.top - 8);
    if (to > view.scrollTop) view.scrollTop = to;
  }
  function done() {
    if (busy) return;
    const open = world.querySelector('.st-anchor:not(.is-asked)');
    if (mainCards.length < 2) { sugg.textContent = S.ask + S.follow.q; sugg.hidden = false; }
    if (open) { open.classList.add('is-hint'); step(1); } else step(4);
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
  function restart() {
    stopTyping();
    gen++;
    build();
    target = { kind: 'main' }; busy = 0;
    ta.value = ''; sync();
    to.textContent = S.main;
    sugg.hidden = true; reset.hidden = true; pill.classList.remove('is-on');
    comp.classList.remove('is-ready');
    view.scrollTo(0, 0);
    step(1);
    fit();
  }
  reset.addEventListener('click', () => { restart(); world.querySelector('.st-anchor').focus({ preventScroll: true }); });
  document.addEventListener('st:lang', () => { cancelDemo(); S = T[lang()]; restart(); });

  build();
  target = { kind: 'main' };
  to.textContent = S.main;
  sync();
  step(1);
  new ResizeObserver(fit).observe(view);
  fit();
  document.fonts && document.fonts.ready.then(() => layout());
  /* it plays once the window is on screen, after the hero has entered */
  const io = new IntersectionObserver(es => {
    if (!es.some(e => e.isIntersecting)) return;
    io.disconnect();
    setTimeout(demo, reduced ? 0 : 900);
  }, { threshold: 0.35 });
  io.observe(app);
}

/* ---------------------------------------------------------------- the use-case tabs: one branch line each */
const uses = document.querySelector('.st-uses');
if (uses) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const draw = (panel, animate) => {
    if (!panel || panel.hidden) return;
    const m = panel.querySelector('.st-card--main'), b = panel.querySelector('.st-card--branch'), a = panel.querySelector('.st-mark');
    const path = panel.querySelector('.st-wire path'), dot = panel.querySelector('.st-wire circle');
    if (!m || !b || !a) return;
    const c = panel.getBoundingClientRect(), r = a.getBoundingClientRect();
    const stacked = b.offsetTop > m.offsetTop + m.offsetHeight - 4;
    if (stacked) {
      const sx = m.offsetLeft + 14, sy = m.offsetTop + m.offsetHeight, y1 = b.offsetTop + 18;
      path.setAttribute('d', `M${sx} ${sy} V${y1} H${b.offsetLeft}`);
      dot.setAttribute('cx', sx); dot.setAttribute('cy', sy);
    } else {
      const x0 = m.offsetLeft + m.offsetWidth, y0 = r.top - c.top + r.height / 2;
      const x1 = b.offsetLeft, y1 = b.offsetTop + 18, dx = Math.max(24, (x1 - x0) / 2);
      path.setAttribute('d', `M${r.right - c.left + 2} ${y0} H${x0} C${x0 + dx} ${y0} ${x1 - dx} ${y1} ${x1} ${y1}`);
      dot.setAttribute('cx', x0); dot.setAttribute('cy', y0);
    }
    if (!animate || reduced) return;
    panel.classList.remove('is-drawn');
    void panel.offsetWidth;
    requestAnimationFrame(() => panel.classList.add('is-drawn'));
  };
  const panels = [...uses.querySelectorAll('.st-use')];
  const current = () => panels.find(p => !p.hidden);
  /* the first panel stands drawn; a tab switch draws the new one's line */
  panels.forEach(p => {
    new MutationObserver(() => {
      if (p.hidden) return;
      if (!reduced) p.classList.add('is-drawable');
      draw(p, true);
    }).observe(p, { attributes: true, attributeFilter: ['hidden'] });
  });
  new ResizeObserver(() => draw(current(), false)).observe(uses);
  document.addEventListener('st:lang', () => requestAnimationFrame(() => draw(current(), false)));
  document.fonts && document.fonts.ready.then(() => draw(current(), false));
  draw(current(), false);
}

// the privacy flow: its pulses run on SVG animation; the button pauses and resumes them
document.querySelectorAll('.st-flow').forEach(f => {
  const svg = f.querySelector('.st-flow__wires'), b = f.querySelector('.st-flow__pause');
  if (!svg || !b) return;
  b.addEventListener('click', () => {
    const paused = b.getAttribute('aria-pressed') !== 'true';
    if (paused) svg.pauseAnimations(); else svg.unpauseAnimations();
    b.setAttribute('aria-pressed', String(paused));
  });
});
