// The angel: a cherub drawn in dots that carries the one button from section to section.
// This file only knows how to draw it and fly it. Where it goes is set in motion.js.
import { WebGLRenderer, OrthographicCamera, Scene, Points, BufferGeometry, BufferAttribute, ShaderMaterial, Vector2, Vector3, Vector4, DynamicDrawUsage } from './lib/three.min.js';
import { animate } from './lib/anime.min.js';

const FIGURE = 780;                       // width of the cherub in its own units
const HAND = [392, 268, 40], SASH = [-372, -82, 0];
const TRAIL = 720, LIFE = 2.2;            // dots left behind, and how many seconds they last
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const ramp = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const rgb = hex => new Vector3(...[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255));

// Dots turn cream wherever they pass over a garnet band
const PAINT = `
  uniform vec3 uInk, uPaper; uniform vec4 uBands;
  vec3 paint() { float y = gl_FragCoord.y; return (y > uBands.x && y < uBands.y) || (y > uBands.z && y < uBands.w) ? uPaper : uInk; }`;

const figureVertex = `
  attribute float aSize, aPart, aFlow; attribute vec3 aSeed;
  uniform float uTime, uForm, uScale, uDpr, uBeat, uFlap, uFold, uGust; uniform vec2 uDust, uPointer, uDrag;
  varying float vSize, vTone;
  vec3 turn(vec3 v, vec3 k, float a) { float c = cos(a); return v * c + cross(k, v) * sin(a) + k * dot(k, v) * (1. - c); }
  mat2 spin(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
  void main() {
    vec3 p = position;
    if (aPart > .5) {                                        // the wings beat around the shoulders
      float side = aPart < 1.5 ? -1. : 1.;
      vec3 hinge = side < 0. ? vec3(-55., 76., -34.) : vec3(130., 144., -50.), v = p - hinge;
      float far = length(v.xy) / 360., beat = sin(uBeat - far * 1.2);
      v = turn(v, vec3(-.316, -.949, 0.), -side * uFlap * (.38 + .5 * beat));
      v.xy = spin(side * (beat * .24 * uFlap - uFold * .5)) * v.xy;
      p = hinge + v;
    } else if (aFlow > 0.) {                                 // the sash and the hem trail in the wind
      float w = uTime * 3. - aFlow * 5.2;
      p.xy += vec2(.42, .9) * sin(w) * aFlow * (9. + 17. * uGust);
      p.z += cos(w * .8) * aFlow * 26.;
    }
    vec4 w = modelMatrix * vec4(p, 1.);
    float f = clamp(uForm * 1.7 - aSeed.x * .7, 0., 1.); f = f * f * (3. - 2. * f);
    vec2 d = spin((1. - f) * (2.2 + aSeed.y * 2.6)) * (w.xy - uDust) * f + (aSeed.yz - .5) * f * (1. - f) * uScale * 640.;
    w.xy = uDust + d - uDrag * aSeed.x * aSeed.x;
    vec2 away = w.xy - uPointer; float q = length(away); w.xy += away / max(q, 1.) * smoothstep(76., 0., q) * 15.;
    vTone = .74 + .26 * smoothstep(-130., 50., p.z);
    vSize = aSize * (.42 + 1.65 * uScale) * uDpr;
    gl_PointSize = max(vSize, 1.) + 2.;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const figureFragment = PAINT + `
  uniform float uAlpha; varying float vSize, vTone;
  void main() {
    float a = clamp(vSize * .5 + .5 - length(gl_PointCoord - .5) * (max(vSize, 1.) + 2.), 0., 1.);
    if (a <= 0.) discard;
    gl_FragColor = vec4(paint(), a * vTone * uAlpha);
  }`;

const trailVertex = `
  attribute float aBorn, aSize; attribute vec2 aPush; uniform float uTime, uScroll, uDpr; varying float vSize, vAlpha;
  void main() {
    float age = uTime - aBorn, k = 1. - age / ${LIFE.toFixed(1)}; vAlpha = age < 0. || k < 0. ? 0. : min(1., k * 1.6) * .82;
    vec2 p = vec2(position.x, uScroll - position.y) + aPush * (1. - exp(-3.2 * max(age, 0.))) / 3.2;
    vSize = aSize * (.45 + .55 * max(k, 0.)) * uDpr; gl_PointSize = vAlpha > 0. ? vSize + 2. : 0.;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 0., 1.);
  }`;
const trailFragment = PAINT + `
  uniform float uAlpha; varying float vSize, vAlpha;
  void main() { float a = clamp(vSize * .5 + .5 - length(gl_PointCoord - .5) * (vSize + 2.), 0., 1.); if (a * vAlpha <= 0.) discard; gl_FragColor = vec4(paint(), a * vAlpha * uAlpha); }`;

const lightVertex = `uniform float uDpr; void main() { gl_PointSize = 76. * uDpr; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const lightFragment = PAINT + `
  uniform float uTime, uDpr, uAlpha, uGlow;
  void main() {
    float d = length(gl_PointCoord - .5) * 76., t = fract(uTime / 3.4), r = 6.5 * uGlow;
    float a = clamp((r - d) * uDpr + .5, 0., 1.), ring = clamp(1.2 - abs(d - mix(r, 29., min(1., t * 1.4))) * uDpr, 0., 1.) * max(0., 1. - t * 1.4);
    a = max(a, ring * .75) * uAlpha; if (a <= 0.) discard; gl_FragColor = vec4(paint(), a);
  }`;

function dots({ dots: n, data }) {
  const raw = atob(data), bytes = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  const at = new Int16Array(bytes.buffer, 0, n * 3), pos = new Float32Array(n * 3), size = new Float32Array(n), part = new Float32Array(n), flow = new Float32Array(n), seed = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) { pos[i * 3 + k] = at[k * n + i] / 10; seed[i * 3 + k] = Math.random(); }
    size[i] = bytes[6 * n + i] / 100; part[i] = bytes[7 * n + i]; flow[i] = bytes[8 * n + i] / 255;
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('aSeed', new BufferAttribute(seed, 3));
  for (const [k, v] of Object.entries({ aSize: size, aPart: part, aFlow: flow })) g.setAttribute(k, new BufferAttribute(v, 1));
  return g;
}

export async function createAngel({ bands }) {
  const small = matchMedia('(max-width: 860px)').matches;
  const data = await (await fetch(`art/${small ? 'angel-small' : 'angel'}.json`)).json();
  const canvas = document.createElement('canvas'); canvas.className = 'angel'; canvas.setAttribute('aria-hidden', 'true');
  const gl = new WebGLRenderer({ canvas, alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
  gl.setClearColor(0, 0);

  const shared = { uTime: { value: 0 }, uDpr: { value: 1 }, uScroll: { value: 0 }, uAlpha: { value: 1 }, uBands: { value: new Vector4() }, uInk: { value: rgb('#7c2039') }, uPaper: { value: rgb('#f4ede0') } };
  const make = (vertexShader, fragmentShader, uniforms = {}) => new ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...shared, ...uniforms }, transparent: true, depthTest: false, depthWrite: false });
  const U = { uForm: { value: 0 }, uScale: { value: .3 }, uBeat: { value: 0 }, uFlap: { value: .5 }, uFold: { value: 0 }, uGust: { value: 0 }, uDust: { value: new Vector2() }, uPointer: { value: new Vector2(-9e3, 9e3) }, uDrag: { value: new Vector2() } };
  const scene = new Scene(), camera = new OrthographicCamera(0, 1, 0, -1, -2e3, 2e3);

  const trailGeo = new BufferGeometry(), T = { position: new Float32Array(TRAIL * 3), aBorn: new Float32Array(TRAIL).fill(-99), aSize: new Float32Array(TRAIL), aPush: new Float32Array(TRAIL * 2) };
  for (const [k, v] of Object.entries(T)) { const a = new BufferAttribute(v, v.length / TRAIL); a.setUsage(DynamicDrawUsage); trailGeo.setAttribute(k, a); }
  const trail = new Points(trailGeo, make(trailVertex, trailFragment)), figure = new Points(dots(data), make(figureVertex, figureFragment, U));
  const glow = { value: 1 }, light = new Points(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(3), 3)), make(lightVertex, lightFragment, { uGlow: glow, uAlpha: { value: 0 } }));
  for (const o of [trail, figure, light]) { o.frustumCulled = false; scene.add(o); }
  figure.rotation.order = 'ZYX';

  const me = { x: 0, y: 0, vx: 0, vy: 0, size: 60, yaw: 0, roll: 0, spin: 0, form: 0, alpha: 1, face: 1, beat: 0, flap: .5, fold: 0, gust: 0, side: 1, docked: false, light: 0 };
  let stops = [], active = null, W = 0, H = 0, dpr = 0, next = 0, travelled = 0, last = 0, running = false, clock = 0, dust = null, edges = [], page = scrollY;
  const pointer = { x: -9e3, y: -9e3 }, hand = new Vector3(), tail = new Vector3(), tailWas = new Vector2();

  // Page positions are measured once and after every change of layout, never while scrolling
  function measure() {
    const w = document.documentElement.clientWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, 2);
    if (w !== W || h !== H || d !== dpr) {
      W = w; H = h; dpr = d; gl.setPixelRatio(d); gl.setSize(w, h, false);
      camera.right = w; camera.bottom = -h; camera.updateProjectionMatrix(); shared.uDpr.value = d;
    }
    const y0 = scrollY, box = el => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top + y0, w: r.width, h: r.height }; };
    for (const s of stops) { const b = box(s.el); Object.assign(s, { w: b.w }, s.place(b, W, H)); }
    edges = [...document.querySelectorAll(bands)].slice(0, 2).map(el => { const b = box(el); return [b.y, b.y + b.h]; });
  }

  function choose() {
    if (!stops.length) return;
    const focus = scrollY + H * .46, shown = s => s.y - scrollY > 60 && s.y - scrollY < H - s.size * .25, gap = s => Math.abs(s.y - focus) - (s === active ? 70 : 0);
    let best = stops.find(s => s.thread && focus > s.y0 && focus < s.y1);
    if (!best) { const spots = stops.filter(s => !s.thread), pool = spots.filter(shown); best = (pool.length ? pool : spots).reduce((a, b) => (gap(b) < gap(a) ? b : a)); }
    if (scrollY + H > document.documentElement.scrollHeight - 6) best = stops[stops.length - 1];
    if (best !== active) { active = best; me.side = -me.side; best.t = 0; best.arrived = false; if (me.docked) leave(); }
  }
  const leave = () => { me.docked = false; animate(me, { alpha: 1, duration: 420, ease: 'out(2)' }); };

  function puff(x, y, size, vx = 0, vy = 0) {
    const i = next; next = (next + 1) % TRAIL;
    T.position[i * 3] = x; T.position[i * 3 + 1] = y; T.aBorn[i] = clock; T.aSize[i] = size; T.aPush[i * 2] = vx; T.aPush[i * 2 + 1] = vy;
    for (const k in T) trailGeo.attributes[k].needsUpdate = true;
  }

  // Where the angel should be right now, in screen pixels
  function target(s, dt) {
    let x = s.x, y = s.y - scrollY, size = s.size, face = s.face;
    if (s.thread) { face = s.thread(scrollY + H * .52); x -= Math.cos(me.yaw) * size * .503; y = H * .52 + size * .344; }        // the raised hand holds the end of the thread
    if (s.circle) { const c = s.circle, a = clock * 6.283 / c.time, u = Math.cos(a) * c.x * s.w, v = Math.sin(a) * c.y * s.w; x += u * Math.cos(c.tilt) - v * Math.sin(c.tilt); y += u * Math.sin(c.tilt) + v * Math.cos(c.tilt); size *= 1 + .24 * Math.sin(a); face = Math.sin(a) > 0 ? -1 : 1; }
    if (s.glide) { if (s.arrived) s.t = Math.min(1, s.t + dt / s.glide.time); x += ramp(0, 1, s.t) * s.glide.x(); }
    return { x, y, size, face };
  }

  function step(dt) {
    choose(); const s = active; page += (scrollY - page) * ease(9, dt); if (!s) return;           // `page` is the scroll position without its jolts
    const to = target(s, dt), dx = to.x - me.x, dy = to.y - me.y, dist = Math.hypot(dx, dy) || 1;
    const pace = Math.min(clamp(W * 1.3, 800, 1800), dist * (s.thread ? 5.5 : 3.8)), bend = s.thread || s.circle ? 0 : ramp(60, 520, dist) * .5 * me.side, k = ease(s.thread ? 9 : 5.4, dt);
    me.vx += ((dx - dy * bend) / dist * pace - me.vx) * k; me.vy += ((dy + dx * bend) / dist * pace - me.vy) * k;
    me.x += me.vx * dt; me.y = clamp(me.y + me.vy * dt, -me.size, H + me.size);
    const speed = Math.hypot(me.vx, me.vy), rush = ramp(110, 820, speed) * (s.thread ? .5 : 1), dive = clamp(me.vy / 1000, 0, 1);
    if (dist < 30) s.arrived = true;

    if (s.dock && !me.docked && me.form > .98 && dist < 5 && speed < 60) { me.docked = true; animate(me, { alpha: 0, duration: 900, ease: 'inOut(2)' }); }
    if (me.docked && dist > 60) leave();

    if (s.thread || s.circle || s.dock || speed < 60) me.face = to.face || me.face; else if (Math.abs(me.vx) > 130) me.face = Math.sign(me.vx);
    if (s.dock) me.face = 1;
    const quiet = s.dock ? 0 : 1 - rush, look = clamp((pointer.x > -1e3 ? (pointer.x - me.x) / W : Math.sin(clock * .5) * .3) * .7, -.3, .3) * quiet * (s.thread ? .3 : 1);
    me.yaw += ((me.face > 0 ? 0 : Math.PI) + look - me.yaw) * ease(s.thread ? 3.4 : 4.6, dt);
    const lean = clamp(Math.atan2(-me.vy, Math.abs(me.vx) + 1) - .66, -1.2, .45) * rush * (s.thread || s.circle ? 0 : 1);
    me.roll += (me.face * lean - me.roll) * ease(5, dt);
    me.size += (to.size - me.size) * ease(s.dock ? 5 : 2.8, dt);
    const folding = s.dock && dist < 90;
    me.flap += ((folding ? 0 : mix(.62, 1.05, rush) * (1 - .5 * dive)) - me.flap) * ease(4, dt);
    me.fold += (dive * rush - me.fold) * ease(5, dt); me.gust += (rush - me.gust) * ease(3, dt);
    me.beat += dt * mix(5, 14, rush) * (folding ? .4 : 1);
  }

  function draw() {
    const scale = me.size / FIGURE, hover = active?.dock || active?.thread ? 0 : 1 - me.gust;
    figure.position.set(me.x + Math.sin(clock * .9) * 4 * hover, -me.y + Math.sin(clock * 1.5) * 7 * hover, 0);
    figure.rotation.set(0, me.yaw + me.spin, me.roll); figure.scale.setScalar(scale); figure.updateMatrixWorld();
    hand.set(...HAND).applyMatrix4(figure.matrixWorld); tail.set(...SASH).applyMatrix4(figure.matrixWorld);
    if (dust) U.uDust.value.set(dust.x, scrollY - dust.y); else U.uDust.value.set(hand.x, hand.y);
    U.uForm.value = me.form; U.uScale.value = scale; U.uBeat.value = me.beat; U.uFlap.value = me.flap; U.uFold.value = me.fold; U.uGust.value = me.gust;
    U.uPointer.value.set(pointer.x, -pointer.y); U.uDrag.value.set(me.vx, -me.vy).multiplyScalar(.05 * me.gust);
    shared.uTime.value = clock; shared.uScroll.value = scrollY; shared.uAlpha.value = me.alpha;
    if (active?.thread && me.form > .98) active.hold(scrollY - hand.y);
    light.position.set(hand.x, hand.y, 0); light.material.uniforms.uAlpha.value = me.light * me.alpha;
    const b = edges.flatMap(([a, z]) => [(H - (z - scrollY)) * dpr, (H - (a - scrollY)) * dpr]); shared.uBands.value.set(b[0] ?? -1, b[1] ?? -1, b[2] ?? -1, b[3] ?? -1);

    // the dotted path left behind, drawn in page space so it stays where it was made
    const px = tail.x, py = page - tail.y, run = Math.hypot(px - tailWas.x, py - tailWas.y);
    if (me.form > .7 && me.alpha > .5 && me.gust > .06 && run < 400) {
      travelled += run; const nx = -(py - tailWas.y) / (run || 1), ny = (px - tailWas.x) / (run || 1);
      for (const n = Math.floor(travelled / 8), i = { v: 1 }; i.v <= Math.min(n, 12); i.v++) {
        const t = i.v / n, x = mix(tailWas.x, px, t), y = mix(tailWas.y, py, t), o = (Math.random() - .5) * 16; puff(x, y, 2.9); if (Math.random() < .7) puff(x + nx * o, y + ny * o, 1.3 + Math.random() * 1.2);
      }
      travelled %= 8;
    }
    tailWas.set(px, py);
    gl.render(scene, camera);
  }

  function frame(now) { if (!running) return; const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; clock += dt; step(dt); draw(); requestAnimationFrame(frame); }

  addEventListener('resize', measure);
  new ResizeObserver(measure).observe(document.body);
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { pointer.x = e.clientX; pointer.y = e.clientY; } }, { passive: true });
  document.addEventListener('pointerleave', () => { pointer.x = pointer.y = -9e3; });
  addEventListener('pointerdown', e => { if (!e.target.closest('a, button') && Math.hypot(e.clientX - me.x, e.clientY - me.y) < me.size * .36) api.twirl(); });

  const api = {
    me,
    get stops() { return stops; },
    set stops(list) { stops = list; measure(); choose(); },
    at: () => active,
    play() { if (running) return; running = true; last = 0; requestAnimationFrame(frame); },
    stop() { running = false; gl.clear(); },
    // gather out of one dot: the hero's button, or a point in the air where it is needed
    form(from, ms = 2600) {
      choose(); const r = from?.getBoundingClientRect(), p = r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : target(active, 0);
      dust = { x: p.x, y: p.y + scrollY }; me.x = p.x; me.y = p.y; me.size = 40; tailWas.set(p.x, p.y);
      animate(me, { light: 1, duration: 700, delay: ms * .7 });
      return animate(me, { form: 1, duration: ms, ease: 'inOut(1.6)', onComplete: () => { dust = null; } });
    },
    twirl() { if (me.spinning) return; me.spinning = true; api.burst(hand.x, -hand.y, 26); animate(me, { spin: me.spin + Math.PI * 2 * me.face, duration: 1200, ease: 'inOut(2.4)', onComplete: () => { me.spin = 0; me.spinning = false; } }); },
    burst(x, y, n = 30, reach = 190) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = reach * (.35 + Math.random()); puff(x, y + scrollY, 1.6 + Math.random() * 2.6, Math.cos(a) * v, Math.sin(a) * v); } },
  };
  canvas.angel = api;                     // a handle for tests and the console
  document.body.prepend(canvas);
  return api;
}
