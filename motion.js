// Movement for the page. anime.js times it, and the angel (angel.js, three.js) leads it.
// Everything here is decoration: with this file missing, or motion turned off, the page is complete.
import { animate, createTimeline, stagger, splitText, createDrawable, spring } from './lib/anime.min.js';

const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const root = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)');
const centre = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
const wait = ms => new Promise(r => setTimeout(r, ms));
let angel = null;

// Run once, when an element comes into view or has already been scrolled past
const PASSED = '99999px 0px ';
function seen(el, run, margin = PASSED + '-8% 0px') {
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); run(el); } }, { rootMargin: margin });
  io.observe(el);
}

/* ---------- the opening: two hands meet, and the button between them becomes the angel ---------- */
function opening() {
  const hands = $('.hands img'), twin = hands.cloneNode(); twin.alt = '';
  hands.style.clipPath = 'inset(0 50.46% 0 0)'; twin.style.clipPath = 'inset(0 0 0 49.54%)'; hands.after(twin);
  const word = splitText('.mark', { chars: true }), hide = $$('.mark, .tag, .hands, .touch, .say > *');
  hide.forEach(el => { el.style.opacity = 0; }); root.classList.remove('intro');
  $('.mark').style.opacity = $('.hands').style.opacity = $('#title').style.opacity = 1;
  const t = createTimeline({ defaults: { ease: 'out(3)', duration: 900 }, onComplete: () => { word.revert(); twin.remove(); hands.style.clipPath = ''; [...hide, hands, ...$$('#title span')].forEach(el => { el.style.opacity = el.style.transform = ''; }); } });
  t.add(hands, { opacity: [0, 1], translateX: ['-7vw', 0], duration: 1500, ease: 'out(4)' }, 0)
    .add(twin, { opacity: [0, 1], translateX: ['7vw', 0], duration: 1500, ease: 'out(4)' }, 0)
    .add(word.chars, { opacity: [0, 1], translateY: ['.32em', 0], delay: stagger(42, { from: 'center' }) }, 150)
    .add('.tag', { opacity: [0, 1], translateY: [10, 0] }, 620)
    .add('#title span', { opacity: [0, 1], translateY: ['.4em', 0], delay: stagger(170) }, 760)
    .add('.touch', { opacity: [0, 1], scale: [0, 1], duration: 700, ease: 'outBack(2.4)' }, 1240)
    .add('.say > p', { opacity: [0, 1], translateY: [14, 0], delay: stagger(110) }, 1300);
  return wait(1500);
}

/* ---------- words and rows settle into place as they arrive ---------- */
function arrivals() {
  const below = el => el.getBoundingClientRect().top > innerHeight * .94;
  for (const h of $$('main h2').filter(below)) {
    h.style.opacity = 0;
    seen(h, () => { const s = splitText(h, { words: true }); h.style.opacity = ''; animate(s.words, { opacity: [0, 1], translateY: ['.42em', 0], duration: 900, ease: 'out(4)', delay: stagger(38), onComplete: () => s.revert() }); });
  }
  const items = $$('.figures dl > div, .trust, .who h3, .who li, .team li, .lede, .rows > div, .tell, .card, .ways-h, .ways li, .qa details, .garnet h2 + p, .hint, .ask li, main .go, .steps h3, .steps p, .aside').filter(below);
  items.forEach(el => { el.style.opacity = 0; });
  const io = new IntersectionObserver(es => {
    const now = es.filter(e => e.isIntersecting).map(e => e.target); if (!now.length) return;
    now.forEach(el => io.unobserve(el));
    animate(now, { opacity: [0, 1], translateY: [20, 0], duration: 760, ease: 'out(3)', delay: stagger(Math.min(48, 420 / now.length)), onComplete: () => now.forEach(el => { el.style.opacity = el.style.transform = ''; }) });
  }, { rootMargin: PASSED + '-5% 0px' });
  items.forEach(el => io.observe(el));
  addEventListener('beforeprint', () => [...items, ...$$('main h2')].forEach(el => { el.style.opacity = ''; }));
}

/* ---------- the four plates gather themselves out of loose dots ---------- */
function gather(img) {
  const file = fetch(img.src).then(r => r.text());
  img.style.opacity = 0;
  seen(img, async () => {
    const svg = document.importNode(new DOMParser().parseFromString(await file, 'image/svg+xml').documentElement, true), bits = [];
    for (const path of $$('path[d*="h1M"]', svg)) {
      const dots = path.getAttribute('d').split(/(?=M)/), n = Math.max(1, Math.min(4, Math.round(dots.length / 70)));
      const parts = Array.from({ length: n }, (_, k) => { const c = path.cloneNode(); c.setAttribute('d', dots.filter((_, i) => i % n === k).join('')); return c; });
      path.replaceWith(...parts); bits.push(...parts);
    }
    const rest = [...svg.children].filter(el => !bits.includes(el));
    svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText = `position:absolute;overflow:visible;left:${img.offsetLeft}px;top:${img.offsetTop}px;width:${img.offsetWidth}px;height:${img.offsetHeight}px`;
    img.after(svg);
    bits.forEach(b => { b.style.transformOrigin = '50% 50%'; });
    const far = () => { const a = Math.random() * 6.283, r = 700 + Math.random() * 1900; return [Math.cos(a) * r, Math.sin(a) * r]; }, from = bits.map(far);
    animate(rest, { opacity: [0, 1], duration: 700, delay: 1300, ease: 'out(2)' });
    animate(bits, { opacity: [0, 1], translateX: (_, i) => [from[i][0], 0], translateY: (_, i) => [from[i][1], 0], rotate: (_, i) => [(i % 2 ? 1 : -1) * 34, 0], duration: () => 1300 + Math.random() * 700, delay: () => Math.random() * 260, ease: 'out(4)', onComplete: () => { img.style.opacity = ''; svg.remove(); } });
  }, PASSED + '-16% 0px');
}

/* ---------- one patient's visit: each card is drafted by the AI, then settled by a person ---------- */
function journey() {
  const list = $('.journey'), steps = $$('li', list).map(li => {
    const card = $('.card', li), state = $('.do span', card), press = $('.press', card), lines = $$('.ln', card), facts = $$('.row em', card), sign = $('.sign', card);
    const after = [state.textContent, press?.textContent];
    card.classList.add('draft-card'); state.textContent = state.dataset.before; if (press) press.textContent = press.dataset.before;
    lines.forEach(l => { l.style.setProperty('--set', 0); l.style.setProperty('--drawn', 0); }); facts.forEach(f => { f.style.opacity = 0; }); if (sign) sign.style.opacity = 0;
    return { li, card, state, press, lines, facts, sign, after, node: 0, done: false };
  });
  list.classList.add('live'); list.style.setProperty('--thread', '0px');

  function play(s) {
    s.done = true; s.li.classList.add('lit');
    const t = createTimeline({ defaults: { ease: 'out(3)', duration: 600 } }), bars = $$('.wave i', s.card), settle = 520 + s.lines.length * 170 + s.facts.length * 160 + (bars.length ? 500 : 0);
    if (bars.length) t.add(bars, { scaleY: [.25, 1, .5, 1.1, .7, 1], duration: 1500, ease: 'inOut(2)', delay: stagger(22) }, 100);
    if (s.lines.length) t.add(s.lines, { '--drawn': [0, 1], delay: stagger(170), duration: 620 }, bars.length ? 500 : 150);
    if (s.facts.length) t.add(s.facts, { opacity: [0, 1], translateX: [10, 0], delay: stagger(160) }, 150);
    if (s.sign) { t.add(s.sign, { opacity: [0, 1], duration: 10 }, 560).add(createDrawable($('path', s.sign)), { draw: ['0 0', '0 1'], duration: 1300, ease: 'inOut(2)' }, 560); }
    if (s.press) t.add(s.press, { scale: [1, .92, 1], duration: 420, ease: 'inOut(2)' }, settle);
    t.call(() => { s.card.classList.remove('draft-card'); [s.state.textContent] = s.after; if (s.press) s.press.textContent = s.after[1]; if (angel && s.press) { const [x, y] = centre(s.press); if (y > 0 && y < innerHeight) angel.burst(x, y, 16, 120); } }, settle + 200 + (s.sign ? 900 : 0));
    if (s.lines.length) t.add(s.lines, { '--set': [0, 1], delay: stagger(90), duration: 700, ease: 'inOut(3)' }, settle + 200);
  }

  // the thread is drawn down to wherever the reader is, and each step lights as it is reached
  let top = 0, height = 0;
  const measure = () => { const r = list.getBoundingClientRect(); top = r.top + scrollY; height = r.height; for (const s of steps) { const n = s.li.getBoundingClientRect(); s.node = n.top - r.top + (innerWidth > 860 ? n.height / 2 : 18); } };
  const reach = y => { const d = Math.max(0, Math.min(height, y - top)); list.style.setProperty('--thread', d + 'px'); for (const s of steps) if (!s.done && d >= s.node - 4) play(s); };
  new ResizeObserver(measure).observe(document.body); measure();
  const follow = () => { if (!angel?.at()?.thread) reach(scrollY + innerHeight * (innerWidth > 860 ? .52 : .62)); };   // the angel takes over while it holds the thread
  addEventListener('scroll', follow, { passive: true }); follow();
  return { reach, at: y => { let i = 0; steps.forEach((s, k) => { if (y - top >= s.node - 118) i = k; }); return i; } };
}

/* ---------- implementation: five markers light in turn ---------- */
function timeline() {
  const steps = $$('.steps li'); steps.forEach(li => { li.style.setProperty('--pop', 0); li.style.setProperty('--run', 0); });
  const light = li => createTimeline().add(li, { '--pop': [0, 1], duration: 520, ease: 'outBack(2.2)' }, 0).add(li, { '--run': [0, 1], duration: 640, ease: 'inOut(2)' }, 180);
  if (innerWidth > 1180) seen($('.steps'), () => steps.forEach((li, i) => setTimeout(light, i * 560, li)), PASSED + '-22% 0px');
  else steps.forEach(li => seen(li, light, PASSED + '-24% 0px'));
}

/* ---------- security: the seal is pressed ---------- */
function seal() {
  const img = $('.secure img'); img.style.opacity = 0;
  seen(img, () => animate(img, { opacity: { to: 1, duration: 240 }, scale: [1.75, 1], rotate: [-22, 0], duration: 560, ease: 'in(3)', onComplete: () => {
    const [x, y] = centre(img); angel?.burst(x, y, 54, 420); animate(img, { scale: [.965, 1], duration: 700, ease: spring({ bounce: .5, duration: 500 }) });
  } }), PASSED + '-30% 0px');
}

/* ---------- pressing an approval ---------- */
for (const b of $$('.ask button')) b.addEventListener('click', () => {
  if (still.matches || root.classList.contains('paused')) return;
  animate(b, { scale: [.93, 1], duration: 600, ease: spring({ bounce: .55, duration: 420 }) });
  if (angel && b.closest('li').classList.contains('done')) { const [x, y] = centre(b); angel.burst(x, y, 30, 210); if ($$('.ask .done').length === 4) angel.twirl(); }
});

/* ---------- where the angel goes ---------- */
// Each stop names an element and a spot beside it (page pixels), clear of the text.
function route(trip) {
  const list = [], add = (el, place, more = {}) => { if (typeof el === 'string') el = $(el); if (el) list.push({ el, place, ...more }); };
  const dock = { dock: true }, engraving = b => ({ x: b.x + b.w * 400 / 900, y: b.y + b.h / 2, size: b.w * 780 / 900 });   // lands exactly on its own portrait
  if (innerWidth > 860) {
    const margin = W => Math.max(W * .05, (W - 1280) / 2), lane = W => Math.min(330, Math.max(190, W * .22));
    const end = (dx, dy, k = .14, max = 200) => (b, W) => { const size = Math.min(max, W * k); return { x: W - margin(W) - size * .5 - dx, y: b.y + dy, size, face: -1 }; };
    add('.hero', (b, W) => { const dot = $('.touch').getBoundingClientRect(), size = Math.min(W * .18, dot.top + scrollY + 24 - 130, 290); return { x: W * .155, y: 68 + size * .52, size, face: 1 }; });
    add('.who', end(0, 92, .145, 205));
    add('.atlas', (b, W) => ({ x: b.x + b.w * .62, y: b.y - 62, size: Math.min(170, W * .12), face: -1 }));
    add('.atlas', (b, W) => ({ x: b.x + b.w * .02, y: b.y + b.h * .4, size: Math.min(150, W * .104), face: 1 }));
    add('#services .lede', (b, W) => { const size = Math.min(124, W * .086); return { x: Math.max(W / 2 + size * .66, b.x + b.w + size * .66), y: b.y + b.h * .5 + 16, size, face: -1 }; });
    add('.journey', (b, W) => ({ x: b.x + b.w / 2, y: b.y, y0: b.y + 40, y1: b.y + b.h - 92, size: lane(W) * .47 }), { thread: y => (trip.at(y) % 2 ? -1 : 1), hold: trip.reach });
    add('#services-h', end(0, -40));
    const pair = k => (b, W) => ({ x: W / 2, y: b.y + b.h * .5, size: Math.min(164, (W - 120) * .115), face: k });
    add($$('.quad img')[0], pair(1)); add($$('.quad img')[2], pair(-1));
    add('.cherubs img', (b, W) => ({ x: b.x + b.w * .56, y: b.y - 34, size: Math.min(176, W * .125), face: 1 }));
    add('.ask', (b, W) => ({ x: b.x + b.w * .6, y: b.y + b.h * .53, size: Math.min(170, W * .118), face: 1 }));
    add('.orbit', b => ({ x: b.x + b.w * .5, y: b.y + b.h * .5, size: Math.min(104, b.w * .17) }), { circle: { x: .46, y: .3, tilt: .22, time: 13 } });
    if (innerWidth > 1180) add('.steps', (b, W) => ({ x: b.x + b.w * .56, y: b.y - 74, size: Math.min(136, W * .1), face: 1 }), { glide: { x: () => $('.steps').offsetWidth * .37, time: 3 } });
    else add('.steps', (b, W) => ({ x: W - margin(W) - 100, y: b.y + b.h * .4, size: 170, face: -1 }));
    add('.secure img', (b, W) => ({ x: b.x + b.w + Math.min(78, W * .05), y: b.y + b.h * .2, size: Math.min(150, W * .105), face: -1 }));
    add('.pay > img', engraving, dock);
    add('#pricing-h', end(0, -22));
    add('#faq-h', (b, W) => ({ x: b.x + b.w * .36, y: b.y + b.h + 190, size: Math.min(230, W * .16), face: 1 }));
    add('#last-h', (b, W) => { const size = Math.min(220, W * .15); return { x: Math.max(size * .5 + 8, (W - Math.min(b.w, W * .56)) / 2 - size * .62), y: b.y + b.h * .62, size, face: 1 }; });
    add('footer > img', (b, W) => ({ x: W * .41, y: b.y + b.h * .13, size: Math.min(112, W * .078), face: 1 }));
  } else {
    const k = W => Math.min(1.35, W / 390), right = (el, dy, size) => add(el, (b, W) => ({ x: W - 16 - size * k(W) * .5, y: b.y + dy * k(W), size: size * k(W), face: -1 }));
    add('.hero', (b, W) => { const m = $('.mark').getBoundingClientRect().top + scrollY, size = Math.min(150 * k(W), m - 62); return { x: W / 2, y: 66 + size * .5, size, face: 1 }; });
    right('.team h2', -32, 66);
    add('.atlas', (b, W) => (W > 600 ? { x: b.x - 78, y: b.y + b.h * .34, size: 150, face: 1 } : { x: b.x + b.w * .66, y: b.y - 44 * k(W), size: 94 * k(W), face: -1 }));
    right('#journey-h', -40, 74); for (const h of $$('.tell h3')) right(h, 34, 74);
    right('#services-h', -40, 74);
    $$('.quad img').forEach((img, i) => add(img, (b, W) => ({ x: i % 2 ? b.x + b.w * .86 : b.x + b.w * .14, y: b.y + b.h * .08, size: 88 * k(W), face: i % 2 ? -1 : 1 })));
    add('.cherubs img', (b, W) => ({ x: b.x + b.w * .56, y: b.y - 34 * k(W), size: 100 * k(W), face: 1 }));
    right('#approve-h', -40, 74); right('#made-h', -40, 74);
    add('.orbit', (b, W) => ({ x: b.x + b.w * .5, y: b.y + b.h * .5, size: 60 * k(W) }), { circle: { x: .44, y: .3, tilt: .22, time: 12 } });
    right('#start-h', -40, 74); $$('.steps h3').forEach((h, i) => { if (i % 2 === 0) right(h, 34, 72); });
    add('.secure img', (b, W) => ({ x: W - 20 - 62 * k(W), y: b.y + b.h * .42, size: 118 * k(W), face: -1 }));
    right('#payments-h', -40, 74); add('.pay > img', engraving, dock);
    right('#pricing-h', -40, 74); right('#faq-h', 6, 74); add('#last-h', (b, W) => ({ x: W / 2, y: b.y - 46 * Math.min(1.08, k(W)), size: 80 * Math.min(1, k(W)), face: 1 }));
    add('footer > img', (b, W) => ({ x: W * .79, y: b.y + b.h * .1, size: 66 * Math.min(1, k(W)), face: -1 }));
  }
  return list;
}

/* ---------- the guide: go to the next part, or stop the movement ---------- */
function guide(core) {
  const parts = [['#services', 'Services'], ['#included', 'Full service list'], ['#approve', 'Approval'], ['#made', 'Configuration'], ['#start', 'Implementation'], ['#security', 'Security'], ['#payments', 'Payments'], ['#pricing', 'Pricing'], ['#questions', 'Questions'], ['.last', 'Book a call']].map(([s, name]) => ({ el: $(s), name }));
  const bar = document.createElement('div'); bar.className = 'guide greet';
  bar.innerHTML = '<button type="button" class="pause" aria-label="Pause motion"><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M6 4v10M12 4v10"/></svg><span>Pause motion</span></button><button type="button" class="on"><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3.5 6.5L9 12l5.5-5.5"/></svg><span></span></button>';
  const [pause, go] = bar.children, menu = document.createElement('button'); menu.type = 'button'; menu.className = 'still-motion'; menu.textContent = 'Pause motion';
  document.body.append(bar); $('#nav').append(menu); animate(bar, { opacity: [0, 1], translateY: [16, 0], duration: 700, ease: 'out(3)' });
  const y = el => el.getBoundingClientRect().top + scrollY - 72, next = () => (scrollY > root.scrollHeight - innerHeight - 8 ? null : parts.find(s => y(s.el) > scrollY + 24));
  const samples = $('.ask'), label = () => {
    const n = next(), text = n ? `Next: ${n.name}` : 'Back to the top', r = samples.getBoundingClientRect();
    $('span', go).textContent = text; go.setAttribute('aria-label', text); go.classList.toggle('up', !n); bar.classList.toggle('greet', scrollY < 120);
    bar.classList.toggle('away', scrollY < innerHeight * .5 || (r.top < innerHeight - 20 && r.bottom > innerHeight - 70));   // on phones, never over the first screen or the sample buttons
  };
  let ride = null; const stop = () => { ride?.pause(); ride = null; };
  go.addEventListener('click', () => {
    const n = next(), to = n ? Math.min(y(n.el), root.scrollHeight - innerHeight) : 0, at = { v: scrollY }; stop();
    if (root.classList.contains('paused')) return scrollTo({ top: to, behavior: 'instant' });
    ride = animate(at, { v: to, duration: Math.min(2600, 900 + Math.abs(to - scrollY) * .42), ease: 'inOut(2.4)', onUpdate: () => scrollTo({ top: at.v, behavior: 'instant' }) });
  });
  for (const e of ['wheel', 'touchstart', 'keydown']) addEventListener(e, stop, { passive: true });
  addEventListener('scroll', label, { passive: true }); label();

  const set = off => {
    root.classList.toggle('paused', off); const text = off ? 'Resume motion' : 'Pause motion';
    $('span', pause).textContent = menu.textContent = text; pause.setAttribute('aria-label', text); $('path', pause).setAttribute('d', off ? 'M6 4l8 5-8 5z' : 'M6 4v10M12 4v10');
    core.hold(off); off ? angel.stop() : angel.play();
    try { localStorage.setItem('metrodora-motion', off ? 'off' : 'on'); } catch { /* private mode */ }
  };
  for (const b of [pause, menu]) b.addEventListener('click', () => set(!root.classList.contains('paused')));
  try { if (localStorage.getItem('metrodora-motion') === 'off') set(true); } catch { /* private mode */ }
}

/* ---------- the Core turns in three dimensions while it is on screen ---------- */
function sphere() {
  const box = $('.orbit'); let core = null, near = false, held = false; const update = () => core && (near && !held ? core.play() : core.stop());
  seen(box, async () => { try { core = (await import('./core.js')).createCore(box); core.play(); requestAnimationFrame(update); } catch { /* the drawing stays */ } }, PASSED + '70% 0px');
  new IntersectionObserver(([e]) => { near = e.isIntersecting; update(); }).observe(box);
  return { hold(off) { held = off; update(); } };
}

/* ---------- start ---------- */
if (still.matches) root.classList.remove('intro');
else {
  root.classList.add('moving');
  const fresh = root.classList.contains('intro') && performance.now() < 2300, ready = import('./angel.js').catch(() => null);
  const opened = fresh ? opening() : Promise.resolve(root.classList.remove('intro'));
  const trip = journey(), core = sphere(); arrivals(); timeline(); seal();
  $$('.quad img').forEach(img => seen(img, gather, PASSED + '60% 0px'));
  ready.then(async m => {
    if (!m) return;
    try { angel = await m.createAngel({ bands: '.garnet' }); } catch { return; }   // no WebGL: the page simply has no angel
    await opened; angel.stops = route(trip); angel.play();
    const from = fresh && scrollY < 80 ? $('.touch') : null; if (from) { const [x, y] = centre(from); angel.burst(x, y, 40, 230); }
    angel.form(from); await wait(900); guide(core);
    let narrow = innerWidth <= 860; addEventListener('resize', () => { if (innerWidth <= 860 !== narrow) { narrow = !narrow; angel.stops = route(trip); } });
  });
}
