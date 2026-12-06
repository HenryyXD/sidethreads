/* The SideThreads canvas in the hero. It plays a short scene on its own and loops it while it is on screen:
   a passage is selected, a question is typed, a branch opens beside it, a second branch follows and the
   path sent as context lights up. A pause button stops it, it rests when it is off screen or the page's
   motion is paused, and under prefers-reduced-motion it shows the finished frame. Click a passage (or the
   composer) and it is yours: the same canvas flow, with answers written in advance (no model behind it). */
import { lang, motionOn } from './i18n.js?v=21';

const T = {
  en: {
    title: 'Plan a 10-day trip to Japan in April',
    body: '<b>Getting around:</b> between cities you could use a <button type="button" class="st-anchor" data-key="jr">JR Pass</button>; inside them, tap an IC card like <button type="button" class="st-anchor" data-key="suica">Suica</button> on trains and buses. <b>Days 1–4, Tokyo:</b> Asakusa, Shibuya and a day trip to Nikko. <b>Days 5–8, Kyoto</b>, about 2¼ hours away by shinkansen: Fushimi Inari early, Arashiyama, a day in Nara. <b>Days 9–10, Osaka</b>, then fly home from Kansai.',
    jr: { q: 'Is it worth it for this route?',
      a: 'Probably not. A 7-day JR Pass costs ¥50,000. Your long rides are Tokyo to Kyoto (about ¥14,000 one way on the Nozomi) and Kyoto to Osaka (under ¥600 on a local train). Even with the Nikko day trip, single tickets come to roughly half the pass.' },
    suica: { q: 'Do I need one in Kyoto?',
      a: 'Not strictly, but it saves a lot of fumbling for coins. Kyoto’s subway and city buses take Suica and the other IC cards, and so do most convenience stores. Many temples and small shops still want cash, so carry some yen too.' },
    follow: { q: 'Then what should I book first?',
      a: 'Your Kyoto hotel. Early April is cherry blossom season, and central rooms fill months ahead. Next, the shinkansen from Tokyo to Kyoto: reserved seats open a month before travel, and the seats with room for big suitcases go first.' },
    other: 'This page has no AI behind it, so its answers are written in advance. In SideThreads, your question goes to Claude with only the cards on its path as context, and the answer streams into this card as it is written.',
    main: 'Main', newq: 'New question', ask: 'Ask in Main: ',
    sentBranch: 'Sent: the main card, the passage and this question',
    sentMain: n => `Sent: ${n} card${n > 1 ? 's' : ''} above, no branches`,
    tokens: n => `~${n} tokens`, copy: 'Copy answer', thinking: 'Thinking',
  },
  pt: {
    title: 'Planeje 10 dias no Japão em abril',
    body: '<b>Transporte:</b> entre cidades, dá para usar o <button type="button" class="st-anchor" data-key="jr">JR Pass</button>; dentro delas, um cartão IC como o <button type="button" class="st-anchor" data-key="suica">Suica</button> nos trens e ônibus. <b>Dias 1–4, Tóquio:</b> Asakusa, Shibuya e um bate-volta a Nikko. <b>Dias 5–8, Kyoto</b>, a cerca de 2h15 de shinkansen: Fushimi Inari cedo, Arashiyama e um dia em Nara. <b>Dias 9–10, Osaka</b>, e a volta pelo aeroporto de Kansai.',
    jr: { q: 'Vale a pena para esse roteiro?',
      a: 'Provavelmente não. O JR Pass de 7 dias custa ¥50.000. Seus trechos longos são Tóquio–Kyoto (cerca de ¥14.000 só a ida, no Nozomi) e Kyoto–Osaka (menos de ¥600 no trem local). Mesmo com o bate-volta a Nikko, as passagens avulsas saem por mais ou menos metade do passe.' },
    suica: { q: 'Preciso de um em Kyoto?',
      a: 'Não é obrigatório, mas evita muita moeda na mão. O metrô e os ônibus de Kyoto aceitam o Suica e outros cartões IC, assim como a maioria das lojas de conveniência. Muitos templos e lojinhas ainda só aceitam dinheiro, então leve ienes também.' },
    follow: { q: 'Então, o que reservo primeiro?',
      a: 'O hotel em Kyoto. O começo de abril é a época das cerejeiras, e os quartos no centro esgotam com meses de antecedência. Depois, o shinkansen Tóquio–Kyoto: os assentos reservados abrem um mês antes da viagem, e os lugares com espaço para mala grande acabam primeiro.' },
    other: 'Esta página não tem IA por trás, então as respostas foram escritas antes. No SideThreads, sua pergunta vai para o Claude só com os cards do caminho como contexto, e a resposta aparece neste card enquanto é escrita.',
    main: 'Principal', newq: 'Nova pergunta', ask: 'Perguntar na Principal: ',
    sentBranch: 'Enviado: o card principal, o trecho e esta pergunta',
    sentMain: n => `Enviado: ${n} card${n > 1 ? 's' : ''} acima, sem ramos`,
    tokens: n => `~${n} tokens`, copy: 'Copiar resposta', thinking: 'Pensando',
  },
};

const CANCEL = Symbol('cancel');
const NS = 'http://www.w3.org/2000/svg';
const go = p => p.catch(e => { if (e !== CANCEL) throw e; });

export function mountDemo(app) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = s => app.querySelector(s);
  const view = $('.st-view'), sizer = $('.st-sizer'), world = $('.st-world');
  const pop = $('.st-pop'), popBtn = pop.querySelector('button');
  const ta = $('.st-comp textarea'), send = $('.st-send'), to = $('.st-comp__to b'), comp = $('.st-comp');
  const sugg = $('.st-sugg'), reset = $('.st-reset'), pill = $('.st-new'), pauseBtn = $('[data-demo-pause]');
  const guide = [...app.querySelectorAll('.st-guide > span')];
  let S = T[lang()];

  let k = 1, compact = false, busy = 0, gen = 0, typeTok = 0;
  let manual = false, userPaused = false, inView = false;
  let target = null;            // { kind: 'main' } or { kind: 'branch', key, card }
  let mainCards = [];
  let popFor = null;
  const W0 = 880;               // the world's width before it is scaled to the view

  /* ---------------------------------------------------------------- when it runs */
  const running = () => manual || (!userPaused && inView && !document.hidden && motionOn());
  function setState() {
    const s = manual ? 'manual' : reduced ? 'static' : userPaused ? 'paused' : !motionOn() ? 'paused' : (!inView || document.hidden) ? 'offscreen' : 'playing';
    app.dataset.demo = s;
    pauseBtn.setAttribute('aria-pressed', String(userPaused));
  }
  const sleep = (ms, g) => new Promise((res, rej) => {
    let left = ms;
    const t = setInterval(() => {
      if (g !== gen) { clearInterval(t); rej(CANCEL); return; }
      if (running()) left -= 40;
      if (left <= 0) { clearInterval(t); res(); }
    }, 40);
  });

  /* ---------------------------------------------------------------- the first card, in the page's language */
  function build() {
    world.innerHTML = `<article class="st-card st-card--main">
      <div class="st-card__head"><span class="st-card__q" aria-hidden="true">?</span><span class="st-card__title">${S.title}</span></div>
      <div class="st-card__body"><p>${S.body}</p></div>
      <div class="st-card__foot"><span>${S.tokens(118)}</span><span>${S.copy}</span></div></article>`;
    world.append(pop);
    pop.classList.remove('is-open'); popFor = null;
    mainCards = [world.querySelector('.st-card--main')];
    world.classList.remove('is-fading');
    pill.classList.remove('is-on');
    target = { kind: 'main' };
    busy = 0; ta.value = ''; sync(); to.textContent = S.main;
    sugg.hidden = true; reset.hidden = true; comp.classList.remove('is-ready');
    view.scrollTo(0, 0);
    step(1);
    fit();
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
      wires = document.createElementNS(NS, 'svg');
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

  function step(n) {
    guide.forEach((g, i) => { g.classList.toggle('is-on', i === n - 1); g.classList.toggle('is-done', i < n - 1 || n > guide.length); });
  }

  /* the path that was sent lights up: the main card, the branch asked last, and the line between them */
  function lightPath() {
    const cards = world.querySelectorAll('.st-card--branch');
    const last = cards[cards.length - 1];
    if (!last) return;
    world.querySelectorAll('.st-card').forEach(c => c.classList.remove('is-active'));
    mainCards[0].classList.add('is-path');
    last.classList.add('is-path');
    world.querySelectorAll('.st-wire path').forEach(p => p.classList.toggle('is-flow', p.dataset.w === last.dataset.key));
    step(4);
    view.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  }

  /* ---------------------------------------------------------------- passages */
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
  popBtn.addEventListener('click', () => { const a = popFor; closePop(); if (a) go(branch(a, false)); });

  /* a new branch card for a passage, with its question still empty */
  function makeBranch(a) {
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
    return card;
  }
  async function branch(a, auto, g = gen) {
    const key = a.dataset.key;
    const card = makeBranch(a);
    seen(card);
    target = { kind: 'branch', key, card };
    to.textContent = `${S.main} ↳ ${a.textContent}`;
    sugg.hidden = true;
    step(2);
    comp.classList.add('is-ready');
    if (manual && !noComposer()) ta.focus({ preventScroll: true });
    await typeIn(S[key].q, g);
    /* on a phone there is no composer to press, and on its own nobody presses: it sends once written */
    if (!(auto || noComposer())) return;
    await sleep(reduced ? 0 : 650, g);
    if (target && target.card === card && ta.value.trim()) await submit(g);
  }

  /* ---------------------------------------------------------------- the composer */
  async function typeIn(text, g = gen) {
    const my = ++typeTok;
    ta.value = ''; sync();
    if (reduced) { ta.value = text; sync(); return; }
    for (const ch of [...text]) {
      await sleep(36, g);
      if (my !== typeTok) return;
      ta.value += ch; sync();
    }
  }
  const stopTyping = () => { typeTok++; };
  function sync() {
    send.disabled = !ta.value.trim();
    if (target && target.kind === 'branch') {
      const t = target.card.querySelector('.st-card__title');
      t.textContent = ta.value || S.newq;
      t.classList.toggle('is-draft', !ta.value);
    }
  }
  ta.addEventListener('keydown', e => {
    stopTyping();
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); go(submit()); }
  });
  ta.addEventListener('pointerdown', stopTyping);
  ta.addEventListener('input', sync);
  send.addEventListener('click', () => go(submit()));
  sugg.addEventListener('click', () => { target = { kind: 'main' }; to.textContent = S.main; go(typeIn(S.follow.q)); comp.classList.add('is-ready'); sugg.hidden = true; });

  async function submit(g = gen) {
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
    await stream(card, answer, pathNote, g);
  }

  /* ---------------------------------------------------------------- streaming */
  async function stream(card, text, note, g) {
    busy++;
    const out = card.querySelector('.st-answer');
    out.innerHTML = `<span class="st-path"><i></i>${note}</span><p class="st-out" aria-live="off"><span class="st-think" aria-label="${S.thinking}"><i></i><i></i><i></i></span></p>`;
    const p = out.querySelector('.st-out');
    layout();
    const toks = text.match(/\S+\s*/g) || [];
    if (!reduced) {
      await sleep(600, g);
      p.textContent = '';
      const t = document.createTextNode('');
      const caret = document.createElement('span');
      caret.className = 'st-caret';
      p.append(t, caret);
      let i = 0;
      while (i < toks.length) {
        const n = 1 + Math.floor(Math.random() * 3);
        t.data += toks.slice(i, i + n).join('');
        i += n;
        if (i % 6 < 3) { layout(); follow(card); }
        await sleep(40 + Math.random() * 60, g);
      }
      caret.remove();
    } else await sleep(200, g);
    p.textContent = text;
    const foot = document.createElement('div');
    foot.className = 'st-card__foot';
    foot.innerHTML = `<span>${S.tokens(Math.round(text.length / 4))}</span><span>${S.copy}</span>`;
    card.append(foot);
    busy--;
    layout();
    follow(card);
    done();
  }
  /* while it plays on its own, the canvas keeps the answer being written in view */
  function follow(card) {
    if (manual) return;
    const v = view.getBoundingClientRect(), r = card.getBoundingClientRect();
    const over = r.bottom - v.bottom + 16;
    if (over <= 0) return;
    let toTop = view.scrollTop + Math.min(over, Math.max(0, r.top - v.top - 12));
    const m = world.querySelector('.st-card--main').getBoundingClientRect();
    if (r.left >= m.right - 4) toTop = Math.min(toTop, view.scrollTop + m.top - v.top - 8);
    if (toTop > view.scrollTop) view.scrollTop = toTop;
  }
  function done() {
    if (busy) return;
    const open = world.querySelector('.st-anchor:not(.is-asked)');
    if (manual) {
      if (mainCards.length < 2) { sugg.textContent = S.ask + S.follow.q; sugg.hidden = false; }
      if (open) { open.classList.add('is-hint'); step(1); } else step(4);
      reset.hidden = false;
    }
  }

  /* ---------------------------------------------------------------- "New response", never a jump */
  function seen(card) {
    if (!manual) return;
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

  /* ---------------------------------------------------------------- the scripted scene */
  async function ask(key, g) {
    const a = world.querySelector(`[data-key="${key}"]`);
    a.classList.add('is-sweep');
    await sleep(800, g);
    openPop(a, false);
    await sleep(900, g);
    popBtn.classList.add('is-press');
    await sleep(260, g);
    popBtn.classList.remove('is-press');
    closePop();
    a.classList.remove('is-sweep');
    await branch(a, true, g);
  }
  async function scene(g) {
    build();
    await sleep(1100, g);
    await ask('jr', g);
    await sleep(1300, g);
    await ask('suica', g);
    await sleep(900, g);
    lightPath();
    await sleep(6000, g);
    world.classList.add('is-fading');
    await sleep(450, g);
  }
  async function script(g) {
    try { while (g === gen) await scene(g); } catch (e) { if (e !== CANCEL) throw e; }
  }
  /* the finished frame: both branches asked, answers written, the path lit */
  function finalFrame() {
    build();
    for (const key of ['jr', 'suica']) {
      const a = world.querySelector(`[data-key="${key}"]`);
      const card = makeBranch(a);
      card.classList.remove('is-new', 'is-active');
      const t = card.querySelector('.st-card__title');
      t.textContent = S[key].q; t.classList.remove('is-draft');
      card.querySelector('.st-answer').innerHTML = `<span class="st-path"><i></i>${S.sentBranch}</span><p class="st-out">${S[key].a}</p>`;
      card.insertAdjacentHTML('beforeend', `<div class="st-card__foot"><span>${S.tokens(Math.round(S[key].a.length / 4))}</span><span>${S.copy}</span></div>`);
    }
    target = { kind: 'main' };
    layout();
    lightPath();
    reset.hidden = true;
  }

  /* ---------------------------------------------------------------- start, take over, start over */
  function start() {
    gen++;
    stopTyping();
    if (manual) { build(); return; }
    if (reduced) { finalFrame(); setState(); return; }
    setState();
    go(script(gen));
  }
  function takeOver(key) {
    if (manual) return;
    manual = true;
    gen++;
    stopTyping();
    build();
    setState();
    const a = key && world.querySelector(`[data-key="${key}"]`);
    if (a) openPop(a, true);
  }
  app.addEventListener('pointerdown', e => {
    if (manual) return;
    const a = e.target.closest('.st-anchor');
    if (a) { e.preventDefault(); takeOver(a.dataset.key); return; }
    if (e.target.closest('.st-comp, .st-sugg, .st-reset, .st-pop')) takeOver();
  }, true);
  app.addEventListener('keydown', e => {
    if (manual || !e.target.closest) return;
    const a = e.target.closest('.st-anchor');
    if (a && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); takeOver(a.dataset.key); }
    else if (e.target.closest('.st-comp') && e.key.length === 1) takeOver();
  }, true);
  reset.addEventListener('click', () => { gen++; stopTyping(); build(); world.querySelector('.st-anchor').focus({ preventScroll: true }); });
  pauseBtn.addEventListener('click', () => { userPaused = !userPaused; setState(); });
  document.addEventListener('st:lang', () => { S = T[lang()]; start(); });
  document.addEventListener('st:motion', setState);
  document.addEventListener('visibilitychange', setState);

  build();
  new ResizeObserver(fit).observe(view);
  document.fonts && document.fonts.ready.then(() => layout());
  new IntersectionObserver(es => { inView = es.some(e => e.isIntersecting); setState(); }, { threshold: 0.25 }).observe(app);
  start();
}
