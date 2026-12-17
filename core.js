// The Core in three dimensions: a dotted sphere, the two rings of "your configuration", and the Loop with the one button on it.
// Same proportions as art/core.svg, which stays in place whenever this cannot run.
import { WebGLRenderer, OrthographicCamera, Scene, Points, BufferGeometry, BufferAttribute, ShaderMaterial, Vector2 } from './lib/three.min.js';

const W = 640, H = 560, R = 98, rad = d => d * Math.PI / 180;
const RINGS = [[188, 62, -24, 8, 2.9, -.05], [170, 51, -24, 8, 1.7, .07], [286, 128, 17, 9.4, 2.4, .032]]; // width, height, turn, spacing, dot, speed

const vertex = `
  attribute vec4 aRing; attribute float aSize; uniform float uTime, uPx; uniform vec2 uTilt; varying float vSize, vInk, vShow;
  mat3 about(vec3 k, float a) { float c = cos(a), s = sin(a), t = 1. - c; return mat3(t*k.x*k.x+c, t*k.x*k.y+s*k.z, t*k.x*k.z-s*k.y, t*k.x*k.y-s*k.z, t*k.y*k.y+c, t*k.y*k.z+s*k.x, t*k.x*k.z+s*k.y, t*k.y*k.z-s*k.x, t*k.z*k.z+c); }
  void main() {
    vec3 p = position; float r = aSize; vInk = 1.;
    mat3 look = about(vec3(0., 1., 0.), uTilt.x) * about(vec3(1., 0., 0.), uTilt.y);
    if (aRing.x < 1.) {                                          // the sphere turns, lit from the upper left
      p = look * about(normalize(vec3(.28, .94, .12)), uTime * .13) * p;
      vec3 n = p / ${R.toFixed(1)}; float dark = .05 + .95 * pow(clamp(1. - max(0., dot(n, vec3(-.52, .58, .63))), 0., 1.), 1.6);
      r = mix(.75, 2.2, dark); vShow = smoothstep(.0, .16, n.z); vInk = 0.;
    } else {                                                     // the rings pass behind it and in front of it
      float a = aRing.z + uTime * aRing.w; p = about(vec3(0., 0., 1.), -aRing.y) * vec3(aRing.x * cos(a), -position.x * sin(a), position.y * sin(a));
      p = look * p; vShow = p.z < 0. && length(p.xy) < ${(R + 3).toFixed(1)} ? 0. : 1.;
    }
    vSize = r * 2. * uPx; gl_PointSize = vShow > 0. ? vSize + 2. : 0.; gl_Position = projectionMatrix * vec4(p.xy, 0., 1.);
  }`;
const fragment = `
  varying float vSize, vInk, vShow;
  void main() { float a = clamp(vSize * .5 + .5 - length(gl_PointCoord - .5) * (vSize + 2.), 0., 1.) * vShow; if (a <= 0.) discard; gl_FragColor = vec4(mix(vec3(.329, .267, .227), vec3(.431, .165, .235), vInk), a); }`;

export function createCore(holder) {
  const canvas = document.createElement('canvas'); canvas.className = 'sphere'; canvas.setAttribute('aria-hidden', 'true');
  const gl = new WebGLRenderer({ canvas, alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }); gl.setClearColor(0, 0);
  const pos = [], ring = [], size = [], N = innerWidth > 860 ? 2700 : 1700;
  for (let i = 0; i < N; i++) { const y = 1 - 2 * (i + .5) / N, q = Math.sqrt(1 - y * y), a = i * 2.399963; pos.push(R * q * Math.cos(a), R * y, R * q * Math.sin(a)); ring.push(0, 0, 0, 0); size.push(1); }
  const on = (w, h, turn, a, speed, dot) => { pos.push(h, w * Math.sqrt(1 - (h / w) ** 2), 0); ring.push(w, rad(turn), a, speed); size.push(dot); };
  for (const [w, h, turn, gap, dot, speed] of RINGS) { const n = Math.round(w * 6.283 / gap); for (let i = 0; i < n; i++) on(w, h, turn, i / n * 6.2832, speed, dot); }
  on(286, 128, 17, 0, .24, 9.5);
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('aRing', new BufferAttribute(new Float32Array(ring), 4)); g.setAttribute('aSize', new BufferAttribute(new Float32Array(size), 1));
  const u = { uTime: { value: 0 }, uPx: { value: 1 }, uTilt: { value: new Vector2() } }, points = new Points(g, new ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, uniforms: u, transparent: true, depthTest: false, depthWrite: false }));
  points.frustumCulled = false; const scene = new Scene().add(points), camera = new OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, -1, 1);
  holder.querySelector('picture').after(canvas); holder.classList.add('solid');

  let running = false, last = 0, wide = 0; const aim = new Vector2();
  const fit = () => { const w = holder.clientWidth, d = Math.min(devicePixelRatio || 1, 2); if (w === wide) return; wide = w; gl.setPixelRatio(d); gl.setSize(w, w * H / W, false); u.uPx.value = w * d / W; };
  const frame = now => { if (!running) return; const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; u.uTime.value += dt; u.uTilt.value.lerp(aim, 1 - Math.exp(-3 * dt)); gl.render(scene, camera); requestAnimationFrame(frame); };
  new ResizeObserver(fit).observe(holder); fit();
  holder.addEventListener('pointermove', e => { const r = holder.getBoundingClientRect(); aim.set(((e.clientX - r.left) / r.width - .5) * .9, ((e.clientY - r.top) / r.height - .5) * .7); });
  holder.addEventListener('pointerleave', () => aim.set(0, 0));
  return { play() { if (!running) { running = true; last = 0; requestAnimationFrame(frame); } }, stop() { running = false; } };
}
