/* Address = where you are:  #  dishes   #/mapo-tofu  documents   #/mapo-tofu/object  opened */
const { dishes, objects } = window.TABLE;
const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const byId = Object.fromEntries(objects.map(o => [o.id, o]));
const SIZE = { S: .7, M: 1, L: 1.35 };
let now = { dish: null, obj: null }, lit = null, fromRect = null, top_ = 1;

const make = (tag, cls, attrs = {}) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  return e;
};
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const seedOf = t => [...t].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 2147483646, 7) + 1;
const go = (dish, obj) => { location.hash = dish ? '#/' + dish + (obj ? '/' + obj : '') : '#'; };

function torn(w, h) {
  const r = seeded(77), p = [], a = 5, j = () => r() * a;
  const edge = (n, f) => { for (let i = 0; i < n; i++) { const [x, y] = f(i / n); p.push(`${(x / w * 100).toFixed(2)}% ${(y / h * 100).toFixed(2)}%`); } };
  edge(w / 9, t => [t * w, j()]); edge(h / 9, t => [w - j(), t * h]);
  edge(w / 9, t => [w - t * w, h - j()]); edge(h / 9, t => [j(), h - t * h]);
  return `polygon(${p})`;
}

/* The thing itself, used on the table, opened and as a card */
function art(o, big, card) {
  const a = make('span', 'art ' + (o.look || ''));
  if (o.quote) {
    const tall = card, s = make('span', 'strip' + (tall ? ' tall' : ''));
    s.textContent = o.quote;
    s.style.clipPath = tall ? torn(190, 270) : torn(600, 172);
    a.append(s);
  } else a.append(make('img', '', { src: `img/${o.id}${big ? '' : '-s'}.webp`, alt: '', draggable: 'false' }));
  return a;
}
const setSize = (e, w, h) => { e.style.width = w + 'px'; e.style.height = h + 'px'; };
const fit = (ratio, w, h) => ratio > w / h ? [w, w / ratio] : [h * ratio, h];

/* ---------- dishes ---------- */
for (const d of dishes) {
  d.el = make('button', 'dish', { 'aria-label': d.title });
  d.el.append(make('img', 'shade', { alt: '', draggable: 'false', src: `img/dish-${d.id}-shade.webp` }));
  d.el.append(make('img', 'food', { alt: '', draggable: 'false', src: `img/dish-${d.id}-s.webp`,
    srcset: `img/dish-${d.id}-s.webp 800w, img/dish-${d.id}.webp 1500w`, sizes: 'min(67vh, 86vw)' }));
  d.el.onclick = () => now.dish ? go() : go(d.id);
  $('dishes').append(d.el);
}

function placeDishes() {
  const W = innerWidth, H = innerHeight, n = dishes.length;
  const cols = Math.min(n, Math.ceil(Math.sqrt(n * W / H))), rows = Math.ceil(n / cols);
  dishes.forEach((d, i) => {
    const size = Math.min(W / cols * .86, H / rows * .67);
    let x = W / cols * (i % cols + .5), y = H / rows * (Math.floor(i / cols) + .5), scale = 1;
    if (now.dish === d.id) {
      const big = Math.min(H * .71, W * .9);
      scale = big / size; x = W / 2; y = big * .131 - big / d.ratio / 2;
    }
    else if (now.dish) y = H + size;                        // the other dishes leave the table
    setSize(d.el, size, size / d.ratio);
    d.el.style.transform = `translate(${x - size / 2}px, ${y - size / d.ratio / 2}px) scale(${scale})`;
    d.el.classList.toggle('away', !!now.dish && now.dish !== d.id);
    d.el.setAttribute('aria-label', now.dish ? 'Back to the dishes' : d.title);
  });
}

/* ---------- documents ---------- */
objects.forEach((o, i) => {
  o.el = make('button', 'doc down', { 'aria-label': o.title, 'aria-describedby': 'how' });
  o.el.style.setProperty('--wait', i * .04 + 's');
  o.el.append(art(o));
  $('docs').append(o.el);
  hold(o);
});

function places(list) {
  const W = innerWidth, H = innerHeight, r = seeded(seedOf(list.map(o => o.id).join('')));
  if (W < H) {                                              // tall screen: loose rows
    const cols = list.length > 6 ? 3 : 2, rows = Math.ceil(list.length / cols);
    const top = Math.min(H * .71, W * .9) * .15, cw = W / cols, ch = (H - top - 34) / rows;
    list.forEach((o, i) => {
      const last = Math.floor(i / cols) === rows - 1 ? list.length - cols * (rows - 1) : cols;
      const k = { S: .74, M: .96, L: 1.12 }[o.size];
      const [w, h] = fit(o.ratio, cw * k, ch * k);
      o.at = { w, h, turn: (r() - .5) * 9,
        x: W / last * (i % cols + .5) + (r() - .5) * cw * .1, y: top + ch * (Math.floor(i / cols) + .5) + (r() - .5) * ch * .08 };
      o.at.x = Math.max(w / 2 + 4, Math.min(W - w / 2 - 4, o.at.x));
    });
    return;
  }
  const s = Math.min(W / 2400, H / 1350), taken = list.filter(o => o.x).map(o => [o.x, o.y]);
  for (const o of list) {
    let { x, y, turn } = o;
    if (!x) {                                               // a new object: the emptiest spot
      let best = -1;
      for (let i = 0; i < 300; i++) {
        const p = [250 + r() * 1900, 330 + r() * 780], d = Math.min(...taken.map(t => Math.hypot(t[0] - p[0], t[1] - p[1])), 9999);
        if (d > best) { best = d; [x, y] = p; }
      }
      taken.push([x, y]); turn = (r() - .5) * 8;
    }
    const w = (o.width || 380 * Math.sqrt(o.ratio)) * SIZE[o.size] * s;
    o.at = { w, h: w / o.ratio, x: x / 2400 * W, y: y / 1350 * H, turn };
  }
}

function placeDocs() {
  for (const d of dishes) places(objects.filter(o => o.dish === d.id));
  for (const o of objects) {
    setSize(o.el, o.at.w, o.at.h); setSize(o.el.firstChild, o.at.w, o.at.h);
    if (o.moved) { o.at.x = o.moved[0] * innerWidth; o.at.y = o.moved[1] * innerHeight; }
    o.el.style.setProperty('--turn', o.at.turn + 'deg');
    put(o);
  }
}
function put(o) {
  o.el.style.setProperty('--x', o.at.x + 'px');
  o.el.style.setProperty('--y', o.at.y + 'px');
}
function move(o, x, y) {
  o.at.x = Math.max(20, Math.min(innerWidth - 20, x));
  o.at.y = Math.max(20, Math.min(innerHeight - 20, y));
  o.moved = [o.at.x / innerWidth, o.at.y / innerHeight];
  put(o);
}
function light(id) {
  lit = id;
  for (const o of objects) {
    o.el.classList.toggle('dim', !!id && o.id !== id && !byId[id].links.includes(o.id));
    o.el.classList.toggle('lit', o.id === id);
  }
}
function open_(o) { fromRect = o.el.getBoundingClientRect(); go(o.dish, o.id); }

/* Mouse: hover lights, drag moves, double-click opens.  Finger: tap lights, tap again opens, drag moves. */
let lastTap = { id: null, t: 0 }, holding = null;
function hold(o) {
  const e = o.el;
  let start = null, dragged = false;
  e.addEventListener('pointerenter', ev => { if (ev.pointerType === 'mouse' && !holding) light(o.id); });
  e.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse' && !holding) light(null); });
  e.addEventListener('pointerdown', ev => {
    if (ev.button || holding) return;
    e.setPointerCapture(ev.pointerId);
    start = { px: ev.clientX, py: ev.clientY, x: o.at.x, y: o.at.y }; dragged = false; holding = o;
  });
  e.addEventListener('pointermove', ev => {
    if (!start) return;
    const dx = ev.clientX - start.px, dy = ev.clientY - start.py;
    if (!dragged && Math.hypot(dx, dy) < (ev.pointerType === 'mouse' ? 4 : 9)) return;
    if (!dragged) { dragged = true; e.classList.add('held'); e.style.zIndex = ++top_; }
    move(o, start.x + dx, start.y + dy);
  });
  const end = ev => {
    if (!start) return;
    start = null; holding = null;
    e.classList.remove('held');
    if (dragged || ev.type !== 'pointerup') { lastTap.id = null; return; }
    if (ev.pointerType === 'mouse') {
      if (lastTap.id === o.id && ev.timeStamp - lastTap.t < 500) { lastTap.id = null; open_(o); }
      else lastTap = { id: o.id, t: ev.timeStamp };
    } else if (lit === o.id) open_(o);
    else light(o.id);
  };
  e.addEventListener('pointerup', end);
  e.addEventListener('pointercancel', end);
  e.addEventListener('click', ev => { if (ev.detail === 0) open_(o); });       // keyboard, screen reader
  e.addEventListener('focus', () => { if (e.matches(':focus-visible')) light(o.id); });
  e.addEventListener('blur', () => { if (lit === o.id) light(null); });
  e.addEventListener('keydown', ev => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key];
    if (d) { ev.preventDefault(); e.style.zIndex = ++top_; move(o, o.at.x + d[0] * 24, o.at.y + d[1] * 24); }
  });
}
$('table').addEventListener('pointerdown', ev => { if (!ev.target.closest('.doc')) light(null); });

/* ---------- opened ---------- */
const box = $('open');
function show(o) {
  box.replaceChildren();
  box.hidden = false; box.scrollTop = 0;
  box.setAttribute('aria-label', o.title);
  const spread = make('div', 'spread'), big = make('div', 'big');
  big.append(art(o, true)); spread.append(big);
  if (o.text) {
    const sheet = make('div', 'sheet', { tabindex: 0 });
    sheet.innerHTML = o.text; spread.append(sheet);
  }
  if (o.sub) {
    const sub = make('div', 'sub'), a = make('span', 'art');
    a.append(make('img', '', { src: `img/${o.id}-2.webp`, alt: 'Second picture: ' + o.title }));
    sub.append(a); spread.append(sub);
  }
  const shut = make('button', '', { id: 'shut', 'aria-label': 'Close' });
  shut.textContent = '×'; shut.onclick = () => go(o.dish);
  box.append(spread, hand(o), shut);
  sizeOpen(o);
  box.focus({ preventScroll: true });
  if (fromRect && !calm.matches) {
    const b = big.getBoundingClientRect(), f = fromRect;
    big.animate([{ transform: `translate(${f.left - b.left}px, ${f.top - b.top}px) scale(${f.width / b.width}, ${f.height / b.height})` }, { transform: 'none' }],
      { duration: 480, easing: 'cubic-bezier(.2,.75,.25,1)' });
  }
  fromRect = null;
}
function sizeOpen(o) {
  const W = innerWidth, H = innerHeight, tall = W < H || W < 700, q = s => box.querySelector(s);
  box.classList.toggle('tall', tall);
  const set = (sel, ratio, w, h) => { const e = q(sel); if (e) { const s = fit(ratio, w, h); setSize(e, ...s); setSize(e.firstChild, ...s); } };
  const wide = o.sub > 1;
  if (tall) {
    set('.big', o.ratio, W * .8, H * .56); set('.sub', o.sub, W * .86, H * .5);
  } else {
    set('.big', o.ratio, W * (o.sub ? .25 : .34), H * .7);
    set('.sub', o.sub, W * (wide ? .24 : .15), H * .42);
  }
  const sheet = q('.sheet');
  if (sheet) {
    const w = tall ? Math.min(W * .88, 620) : Math.max(290, W * .31);
    sheet.style.width = w + 'px';
    sheet.style.height = tall ? 'auto' : Math.min(w * 1.2, H * .71) + 'px';
  }
}

/* Related objects, held like a hand of cards */
function hand(o) {
  const h = make('div', '', { id: 'hand' }), list = o.links.map(id => ({ ...byId[id] })), n = list.length;
  const H = Math.max(95, innerHeight * .2), step = Math.min(H * .5, innerWidth * .8 / Math.max(n, 1)), turn = Math.min(4.6, 26 / Math.max(n, 1));
  let up = -1;
  const pose = i => {
    const c = list[i].card, k = i - (n - 1) / 2, on = i === up;
    c.style.transform = `translate(${k * step}px, ${(on ? -H * .98 : -H * .8 + k * k * H * .02)}px) rotate(${on ? 0 : k * turn}deg) scale(${on ? 1.16 : 1})`;
    c.style.zIndex = on ? 99 : i;
  };
  const pop = i => { if (i === up) return; up = i; list.forEach((_, j) => pose(j)); };
  list.forEach((l, i) => {
    const [w, hh] = l.quote ? [H * .7, H] : fit(l.ratio, H * .95, H);
    const c = l.card = make('button', 'card', { 'aria-label': l.title });
    const a = art(l, false, true);
    setSize(a, w, hh); setSize(c, w, hh); c.style.left = -w / 2 + 'px'; 
    c.append(a); h.append(c); pose(i);
    c.addEventListener('focus', () => { if (c.matches(':focus-visible')) pop(i); });
    c.addEventListener('blur', () => pop(-1));
    c.addEventListener('click', ev => {
      const j = ev.detail === 0 ? i : up;
      if (j < 0) return pop(i);
      fromRect = list[j].card.getBoundingClientRect(); go(o.dish, list[j].id);
    });
  });
  // The raised card covers its neighbours, so the choice follows the pointer's place along the hand
  const at = x => Math.max(0, Math.min(n - 1, Math.round((x - innerWidth / 2) / step + (n - 1) / 2)));
  h.addEventListener('pointermove', ev => {
    if (ev.pointerType === 'mouse' && (up < 0 || ev.clientY > h.getBoundingClientRect().bottom - H * .8)) pop(at(ev.clientX));
  });
  h.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse') pop(-1); });
  h.addEventListener('pointerdown', ev => {                 // finger: first tap raises, second opens
    if (ev.pointerType === 'mouse') return;
    const i = list.findIndex(l => l.card.contains(ev.target));
    if (i !== up) { pop(i); h.addEventListener('click', e => { e.stopPropagation(); e.preventDefault(); }, { capture: true, once: true }); }
  });
  return h;
}

box.addEventListener('click', ev => { if (ev.target === box || ev.target.classList.contains('spread')) go(now.dish); });
addEventListener('keydown', ev => {
  if (ev.key === 'Escape' && now.dish) now.obj ? go(now.dish) : go();
  if (ev.key === 'Tab' && now.obj) {                        // keep Tab inside the opened document
    const f = [...box.querySelectorAll('a[href], button, [tabindex="0"]')], a = document.activeElement;
    if (ev.shiftKey && (a === f[0] || a === box)) { ev.preventDefault(); f.at(-1).focus(); }
    else if (!ev.shiftKey && a === f.at(-1)) { ev.preventDefault(); f[0].focus(); }
  }
});

/* ---------- where are we ---------- */
function route() {
  const [, d, id] = location.hash.split('/'), before = now;
  const dish = dishes.find(x => x.id === d) ? d : null;
  now = { dish, obj: dish && byId[id]?.dish === dish ? id : null };
  document.body.classList.toggle('first', !dish);
  placeDishes(); light(null);
  for (const o of objects) o.el.classList.toggle('down', o.dish !== dish);
  if (now.obj) show(byId[now.obj]);
  else {
    box.hidden = true; box.replaceChildren();
  }
  $('table').inert = !!now.obj;
  if (before.obj && !now.obj && dish) byId[before.obj].el.focus({ preventScroll: true });
}
addEventListener('hashchange', route);
addEventListener('resize', () => { placeDishes(); placeDocs(); if (now.obj) { sizeOpen(byId[now.obj]); $('hand').replaceWith(hand(byId[now.obj])); } });
placeDocs(); route();
