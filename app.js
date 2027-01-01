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

/* A picture that did not arrive (weak connection) is asked for again, up to three times */
addEventListener('error', ev => {
  const i = ev.target, n = +(i.dataset?.again || 0);
  if (i.tagName !== 'IMG' || n > 2) return;
  i.dataset.again = n + 1;
  setTimeout(() => { i.src = i.src.split('?')[0] + '?' + (n + 1); }, 400 * 2 ** n);
}, true);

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

/* Finger: touching lights, dragging moves, tapping a lit document opens it.
   Mouse: hover lights, drag moves, one click opens. */
let lastUp = -1e4;
addEventListener('pointerup', () => { lastUp = performance.now(); }, true);
const byKey = ev => ev.detail === 0 && performance.now() - lastUp > 700;       // keyboard or screen reader
let holding = null;
function hold(o) {
  const e = o.el;
  let start = null, dragged = false, wasLit = false;
  e.addEventListener('pointerenter', ev => { if (ev.pointerType === 'mouse' && !holding) light(o.id); });
  e.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse' && !holding) light(null); });
  e.addEventListener('pointerdown', ev => {
    if (ev.button || holding) return;
    e.setPointerCapture(ev.pointerId);
    start = { px: ev.clientX, py: ev.clientY, x: o.at.x, y: o.at.y }; dragged = false; holding = o;
    wasLit = lit === o.id;
    if (ev.pointerType !== 'mouse') light(o.id);
  });
  e.addEventListener('pointermove', ev => {
    if (!start) return;
    const dx = ev.clientX - start.px, dy = ev.clientY - start.py;
    if (!dragged && Math.hypot(dx, dy) < (ev.pointerType === 'mouse' ? 5 : 14)) return;
    if (!dragged) { dragged = true; e.classList.add('held'); e.style.zIndex = ++top_; }
    move(o, start.x + dx, start.y + dy);
  });
  const end = ev => {
    if (!start) return;
    start = null; holding = null;
    e.classList.remove('held');
    if (dragged || ev.type !== 'pointerup') return;
    if (ev.pointerType === 'mouse' || wasLit) open_(o);
  };
  e.addEventListener('pointerup', end);
  e.addEventListener('pointercancel', end);
  e.addEventListener('lostpointercapture', end);
  e.addEventListener('click', ev => { if (byKey(ev)) open_(o); });
  e.addEventListener('focus', () => { if (e.matches(':focus-visible')) light(o.id); });
  e.addEventListener('blur', () => { if (lit === o.id) light(null); });
  e.addEventListener('keydown', ev => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key];
    if (d) { ev.preventDefault(); e.style.zIndex = ++top_; move(o, o.at.x + d[0] * 24, o.at.y + d[1] * 24); }
  });
}
$('table').addEventListener('pointerdown', ev => { if (!ev.target.closest('.doc')) light(null); });

/* ---------- special effects ----------
   One file each in effects/, switched on by `effect: name` in a note.  How to make one: README.md.
   Anything that goes wrong in an effect only removes the effect; the object then behaves as normal. */
const effects = {};
window.effect = (name, parts) => {
  effects[name] = parts;
  if (parts.css) { const s = make('style'); s.textContent = parts.css; document.head.append(s); }
  for (const o of objects) if (o.effect === name) {
    run(o, 'table', o.el);
    if (now.obj === o.id) endEffect = run(o, 'open', box.querySelector('.big'));
  }
};
let endEffect = null;
function run(o, part, holder) {
  const start = effects[o.effect]?.[part];
  if (!start || !holder) return null;
  const layer = make('div', 'effect effect-' + o.effect), stop = new AbortController();
  let tidy = null;
  const end = () => { stop.abort(); try { tidy?.(); } catch (e) { console.warn('effect', o.effect, e); } layer.remove(); };
  holder.append(layer);
  try { tidy = start({ layer, art: holder.firstChild, object: { id: o.id, title: o.title }, calm: calm.matches, signal: stop.signal }); }
  catch (e) { console.warn('effect', o.effect, e); end(); return null; }
  return end;
}
const stopEffect = () => { const end = endEffect; endEffect = null; end?.(); };

/* ---------- opened ---------- */
const box = $('open');

/* A finger tap also sends a late "click".  When that tap has just changed what is on screen,
   the click would land on something new, so it is ignored unless a new press started there. */
let pressed = true, changed = -1e4;
const screenChanged = () => { pressed = false; changed = performance.now(); };
addEventListener('pointerdown', () => { pressed = true; }, true);
addEventListener('click', ev => {
  const since = performance.now() - changed;
  // ... and so is the second half of a double-click, out of habit
  if ((!pressed && since < 900) || (ev.detail > 1 && since < 600)) { ev.stopPropagation(); ev.preventDefault(); }
}, true);

/* A picture with its label under it; without a label there is nothing, not even a gap */
function under(pic, label) {
  const t = make('div', 'thing'); t.append(pic);
  if (label) { const l = make('div', 'label'); l.innerHTML = label; t.append(l); }
  return t;
}

/* Additional reading: a note behind the paper.  Only its sticky tab shows; one tap pulls it out, another puts it back */
function note(o) {
  const n = make('div', 'note'), page = make('div', 'page'), tab = make('button', 'tab', { 'aria-label': 'More to read', 'aria-expanded': 'false' });
  page.innerHTML = o.reading.replace(/<br>/g, '</p><p>');
  const turn = () => tab.setAttribute('aria-expanded', n.classList.toggle('out'));
  tab.onclick = turn;
  page.onclick = ev => { if (!ev.target.closest('a')) turn(); };
  n.append(page, tab);
  return n;
}

function show(o) {
  screenChanged(); stopEffect();
  box.replaceChildren();
  box.hidden = false; box.scrollTop = 0;
  box.setAttribute('aria-label', o.title);
  const spread = make('div', 'spread'), big = make(o.quote || o.effect ? 'div' : 'button', 'big');
  big.append(art(o, true)); spread.append(under(big, o.label));
  if (!o.quote) { if (!o.effect) big.setAttribute('aria-label', 'Look closer: ' + o.title); big.onclick = ev => { if (!ev.target.closest('.play')) closer(o.id, o, o.ratio); }; }
  if (o.text || o.reading) {
    const paper = make('div', 'paper'), sheet = make('div', 'sheet', { tabindex: 0 });
    sheet.innerHTML = o.text || ''; paper.append(sheet);
    if (o.reading) paper.append(note(o));
    spread.append(paper);
  }
  if (o.sub) {
    const sub = make(o.subAlone ? 'button' : 'div', 'sub'), a = make('span', 'art');
    a.append(make('img', '', { src: `img/${o.id}-2.webp`, alt: 'Second picture: ' + o.title }));
    sub.append(a); spread.append(under(sub, o.subLabel));
    if (o.subAlone) { sub.setAttribute('aria-label', 'Look closer: second picture'); sub.onclick = () => closer(o.id + '-2', o, o.sub); }
  }
  const shut = make('button', 'shut', { 'aria-label': 'Close' });
  shut.textContent = '×'; shut.onclick = () => go(o.dish);
  box.append(spread, hand(o), shut);
  swipe(spread, () => go(o.dish));
  sizeOpen(o);
  endEffect = run(o, 'open', big);
  box.focus({ preventScroll: true });
  if (fromRect && !calm.matches) {
    const b = big.getBoundingClientRect(), f = fromRect;
    big.animate([{ transform: `translate(${f.left - b.left}px, ${f.top - b.top}px) scale(${f.width / b.width}, ${f.height / b.height})` }, { transform: 'none' }],
      { duration: 480, easing: 'cubic-bezier(.2,.75,.25,1)' });
  }
  fromRect = null;
}
/* Three ways to lay it out: side by side, upright tablet (all on one screen), phone (one long page) */
const layout = () => innerWidth < 700 ? 'tall' : innerWidth < innerHeight ? 'upright' : 'side';
function sizeOpen(o) {
  const W = innerWidth, H = innerHeight, how = layout(), q = s => box.querySelector(s);
  box.classList.toggle('tall', how === 'tall');
  box.classList.toggle('upright', how === 'upright');
  const set = (sel, ratio, w, h) => { const e = q(sel); if (e) { const s = fit(ratio, w, h); setSize(e, ...s); setSize(e.firstChild, ...s); e.parentNode.style.width = s[0] + 'px'; } };
  if (how === 'tall') {
    set('.big', o.ratio, W * .8, H * .56); set('.sub', o.sub, W * .86, H * .5);
  } else if (how === 'upright') {
    set('.big', o.ratio, W * (o.sub ? .46 : .76), H * (o.label ? .385 : .42)); set('.sub', o.sub, W * .36, H * .34);
  } else {
    set('.big', o.ratio, W * (o.sub ? .25 : .34), H * .7);
    set('.sub', o.sub, W * (o.sub > 1 ? .24 : .15), H * .42);
  }
  const sheet = q('.sheet');
  if (sheet) {
    const w = how === 'tall' ? W * .88 : how === 'upright' ? W * .86 : Math.max(290, W * .31, Math.min(400, W * .35));
    sheet.style.width = w + 'px';
    sheet.style.height = how === 'side' ? Math.min(w * 1.2, H * .71) + 'px' : 'auto';
    sheet.style.maxHeight = how === 'upright' ? H * .37 + 'px' : '';
    sheet.classList.toggle('long', sheet.scrollHeight > sheet.clientHeight + 2);
    const n = q('.note');
    q('.spread').style.paddingRight = '';
    if (n) {                                                  // pulled to the right, or down on upright screens
      const far = n.offsetWidth - 8, short = far + 48 - (W - sheet.getBoundingClientRect().right);
      if (how === 'side' && short > 0) q('.spread').style.paddingRight = short * 2 + 'px';   // move everything left to make room
      n.style.setProperty('--pull', how === 'side' ? far + 'px, 0' : `0, ${n.offsetHeight - 8}px`);
    }
  }
}

/* Swipe down to put it back.  Long text and the phone page keep their normal scrolling. */
function swipe(el, done) {
  let y0 = null, dy = 0;
  el.addEventListener('pointerdown', ev => {
    if (ev.pointerType === 'mouse' || !ev.isPrimary || layout() === 'tall' || ev.target.closest('.long, .play, .note')) return;
    y0 = ev.clientY; dy = 0;
  });
  el.addEventListener('pointermove', ev => {
    if (y0 === null || !ev.isPrimary) return;
    dy = ev.clientY - y0;
    if (dy > 9) el.style.transform = `translateY(${dy - 9}px)`;
  });
  const end = ev => {
    if (y0 === null || !ev.isPrimary) return;
    y0 = null;
    if (Math.abs(dy) > 9) {                                 // it was a swipe, so not also a tap
      const stop = e => { e.stopPropagation(); e.preventDefault(); };
      el.addEventListener('click', stop, { capture: true });
      setTimeout(() => el.removeEventListener('click', stop, { capture: true }), 60);
    }
    if (ev.type === 'pointerup' && dy > 90) return done();
    if (el.style.transform && !calm.matches) el.animate([{ transform: el.style.transform }, { transform: 'none' }], { duration: 200, easing: 'ease-out' });
    el.style.transform = '';
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}

/* Look closer: one picture on the whole screen.  Pinch, drag, double-tap or wheel; tap the dark to go back. */
let shutCloser = null;
function closer(name, o, ratio) {
  const z = make('div', '', { id: 'closer' }), W = innerWidth, H = innerHeight;
  const img = make('img', '', { src: `img/${name}${o.sharp?.includes(name) ? '-l' : ''}.webp`, alt: o.title, draggable: 'false' });
  const x_ = make('button', 'shut', { 'aria-label': 'Close' }); x_.textContent = '×';
  const [w, h] = fit(ratio, W * .94, H * .94), last = document.activeElement;
  setSize(img, w, h); z.append(img, x_); box.append(z);
  let s = 1, x = (W - w) / 2, y = (H - h) / 2, moved = false, tap = 0, down = null;
  const on = new Map();
  const place = () => {
    const keep = (p, size, view) => size <= view ? (view - size) / 2 : Math.max(view - size, Math.min(0, p));
    x = keep(x, w * s, W); y = keep(y, h * s, H); draw();
  };
  const draw = () => { img.style.transform = `translate(${x}px, ${y}px) scale(${s})`; };
  const zoom = (to, px, py) => { to = Math.max(1, Math.min(7, to)); x = px - (px - x) * to / s; y = py - (py - y) * to / s; s = to; place(); };
  const mid = () => { const [a, b] = [...on.values()]; return b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) } : { ...a, d: 0 }; };
  z.addEventListener('pointerdown', ev => {
    if (ev.target === x_) return;
    z.setPointerCapture(ev.pointerId);
    on.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (on.size === 1) { moved = false; down = { x: ev.clientX, y: ev.clientY, dark: ev.target !== img }; }
    else moved = true;
  });
  z.addEventListener('pointermove', ev => {
    if (!on.has(ev.pointerId) || on.size > 2) return;
    const a = mid(); on.set(ev.pointerId, { x: ev.clientX, y: ev.clientY }); const b = mid();
    if (!moved && Math.hypot(ev.clientX - down.x, ev.clientY - down.y) < 9) { on.set(ev.pointerId, down); return; }
    moved = true;
    x += b.x - a.x; y += b.y - a.y;
    if (a.d && b.d) zoom(s * b.d / a.d, b.x, b.y);
    else if (s > 1) place();
    else { x = (W - w) / 2; y = Math.max((H - h) / 2, y); draw(); }              // whole picture: only down, to close
  });
  const end = ev => {
    if (!on.delete(ev.pointerId) || on.size) return;
    if (ev.type === 'pointerup' && !moved) {
      if (down.dark) return shutCloser();
      if (ev.timeStamp - tap < 350) { tap = 0; zoom(s > 1 ? 1 : 2.6, ev.clientX, ev.clientY); } else tap = ev.timeStamp;
    } else if (s === 1 && y - (H - h) / 2 > 90) return shutCloser();
    place();
  };
  z.addEventListener('pointerup', end);
  z.addEventListener('pointercancel', end);
  z.addEventListener('wheel', ev => { ev.preventDefault(); zoom(s * Math.exp(-ev.deltaY * .002), ev.clientX, ev.clientY); }, { passive: false });
  z.addEventListener('click', ev => ev.stopPropagation());
  shutCloser = () => { screenChanged(); shutCloser = null; z.remove(); last?.focus?.({ preventScroll: true }); };
  x_.onclick = () => shutCloser();
  place(); x_.focus({ preventScroll: true });
}

/* Related objects, held like a hand of cards */
function hand(o) {
  const h = make('div', '', { id: 'hand' }), list = o.links.map(id => ({ ...byId[id] })), n = list.length;
  const H = Math.max(95, innerHeight * (layout() === 'upright' ? .16 : .2)), step = Math.min(H * .5, innerWidth * .8 / Math.max(n, 1)), turn = Math.min(4.6, 26 / Math.max(n, 1));
  let up = -1, mouse = true;
  const pick = i => { fromRect = list[i].card.getBoundingClientRect(); go(o.dish, list[i].id); };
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
    c.addEventListener('click', ev => { if (byKey(ev)) pick(i); else if (mouse && up >= 0) pick(up); });
  });
  // The raised card covers its neighbours, so the choice follows the pointer's place along the hand
  const at = x => Math.max(0, Math.min(n - 1, Math.round((x - innerWidth / 2) / step + (n - 1) / 2)));
  h.addEventListener('pointermove', ev => {
    if (ev.pointerType === 'mouse' && (up < 0 || ev.clientY > h.getBoundingClientRect().bottom - H * .8)) pop(at(ev.clientX));
  });
  h.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse') pop(-1); });
  // Finger: slide along the hand and the cards rise one by one; tap the raised one to open it
  let slide = null;
  h.addEventListener('pointerdown', ev => {
    mouse = ev.pointerType === 'mouse';
    if (mouse || slide) return;
    h.setPointerCapture(ev.pointerId);
    const again = up >= 0 && list[up].card.contains(ev.target);
    slide = { id: ev.pointerId, x: ev.clientX, again, moved: false };
    if (!again) pop(at(ev.clientX));
  });
  h.addEventListener('pointermove', ev => {
    if (slide?.id !== ev.pointerId) return;
    if (Math.abs(ev.clientX - slide.x) > 9) slide.moved = true;
    if (slide.moved) pop(at(ev.clientX));
  });
  const end = ev => {
    if (slide?.id !== ev.pointerId) return;
    const open = ev.type === 'pointerup' && slide.again && !slide.moved;
    slide = null;
    if (open) pick(up);
  };
  h.addEventListener('pointerup', end);
  h.addEventListener('pointercancel', end);
  return h;
}

box.addEventListener('click', ev => { if (ev.target === box || ev.target.classList.contains('spread')) go(now.dish); });
addEventListener('keydown', ev => {
  if (ev.key === 'Escape' && shutCloser) return shutCloser();
  if (ev.key === 'Escape' && now.dish) now.obj ? go(now.dish) : go();
  if (ev.key === 'Tab' && now.obj) {                        // keep Tab inside the opened document
    const f = [...($('closer') || box).querySelectorAll('a[href], button, [tabindex="0"]')], a = document.activeElement;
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
  shutCloser = null;
  placeDishes(); light(null);
  for (const o of objects) o.el.classList.toggle('down', o.dish !== dish);
  if (now.obj) show(byId[now.obj]);
  else {
    stopEffect();
    box.hidden = true; box.replaceChildren();
  }
  $('table').inert = !!now.obj;
  if (before.obj && !now.obj && dish) byId[before.obj].el.focus({ preventScroll: true });
}
addEventListener('hashchange', route);
addEventListener('resize', () => { placeDishes(); placeDocs(); if (shutCloser) shutCloser(); if (now.obj) { sizeOpen(byId[now.obj]); $('hand').replaceWith(hand(byId[now.obj])); } });
placeDocs(); route();
for (const name of new Set(objects.map(o => o.effect).filter(Boolean)))        // a missing file is simply no effect
  document.head.append(make('script', '', { src: `effects/${name}.js` }));
