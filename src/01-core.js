// ════════════════════════════════════════════════════════════════════
//  AFTER US — every brick, leaf and brush stroke is generated in code.
// ════════════════════════════════════════════════════════════════════
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const V3 = THREE.Vector3, Q = THREE.Quaternion, M4 = THREE.Matrix4, C3 = THREE.Color;
const TAU = Math.PI * 2, DEG = Math.PI / 180;

// ── seeded randomness ───────────────────────────────────────────────
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
class RNG {
  constructor(seed) { this.f = mulberry32((seed * 2654435761) >>> 0 ^ 0x9e3779b9); for (let i = 0; i < 4; i++) this.f(); }
  n() { return this.f(); }
  r(a = 0, b = 1) { return a + (b - a) * this.f(); }
  i(a, b) { return Math.floor(this.r(a, b + 1)); }
  pick(a) { return a[Math.floor(this.f() * a.length)]; }
  chance(p) { return this.f() < p; }
  s() { return this.f() * 2 - 1; }
  g() { let u = 0; for (let k = 0; k < 4; k++) u += this.f(); return (u - 2) / 0.577; }
}
const hash = (a, b = 0, c = 0) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147483647); h = Math.imul(h ^ h >>> 13, 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };

// ── 2D gradient noise + fbm (deterministic) ─────────────────────────
const _perm = new Uint8Array(512); { const r = new RNG(7); const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(r.n() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) _perm[i] = p[i & 255]; }
const _g2 = (h, x, y) => { const a = h * 0.0245436926; return Math.cos(a) * x + Math.sin(a) * y; };
function noise2(x, y) {
  const X = Math.floor(x), Y = Math.floor(y), xf = x - X, yf = y - Y;
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
  const xi = X & 255, yi = Y & 255;
  const aa = _perm[_perm[xi] + yi], ab = _perm[_perm[xi] + yi + 1], ba = _perm[_perm[xi + 1] + yi], bb = _perm[_perm[xi + 1] + yi + 1];
  const x1 = _g2(aa, xf, yf) + u * (_g2(ba, xf - 1, yf) - _g2(aa, xf, yf));
  const x2 = _g2(ab, xf, yf - 1) + u * (_g2(bb, xf - 1, yf - 1) - _g2(ab, xf, yf - 1));
  return (x1 + v * (x2 - x1)) * 1.4;
}
function fbm(x, y, oct = 4) { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < oct; i++) { s += a * noise2(x * f + i * 17.3, y * f - i * 9.1); n += a; a *= 0.5; f *= 2.03; } return s / n; }

// ── small maths ─────────────────────────────────────────────────────
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lin = (a, b, x) => clamp((x - a) / (b - a));
// irregular stop-motion quantisation: n steps whose timing wobbles per object
function quant(p, n, seed = 0) {
  if (p <= 0) return 0; if (p >= 1) return 1;
  const w = p + (0.32 / n) * Math.sin(p * n * 2.1 + seed * 7.31);
  return clamp(Math.floor(w * n) / n);
}
// fraction inside current stop-motion step (for "settling" wobble)
function stepFrac(p, n, seed = 0) { const w = p + (0.32 / n) * Math.sin(p * n * 2.1 + seed * 7.31); return w * n - Math.floor(w * n); }
const col = (h) => new C3(h);
const mixHex = (a, b, t) => new C3(a).lerp(new C3(b), t);

// ── palette ─────────────────────────────────────────────────────────
const PAL = {
  terracotta: '#b65a3c', sienna: '#8c4a2e', cream: '#efe3c6', mustard: '#c9a446', sage: '#9aab84',
  olive: '#6e7a43', forest: '#34492f', teal: '#4f7a74', bluegrey: '#8a9aa6', gold: '#e4bd5e',
  umber: '#5a3d2b', ink: '#2f2a23', moss: '#7d8f45', stone: '#b8ad98', rust: '#8e4a2c'
};

// ── world layout ────────────────────────────────────────────────────
const W = {
  floorY: 1.1,              // platform & station floor height
  bx0: -6.6, bx1: 6.6,      // station walls (outer)
  bz0: -8.4, bz1: -2.3,
  wallTop: 5.15,            // top of brickwork (floor + 4.05)
  plat: { x0: -14.5, x1: 13.5, z0: -2.3, z1: 1.75 },
  gauge: 1.5,
};
const trackZ = (x, k) => (k === 0 ? 3.25 : 7.05) + 0.0011 * x * x - 0.012 * x;
const trackDZ = (x) => 0.0022 * x - 0.012;
// island outline (centre offset to the south so the foreground meadow breathes)
const ISL = { cx: 0, cz: 0.5, a: 37, b: 29 };
function islandR(theta) {
  const c = Math.cos(theta), s = Math.sin(theta);
  const base = 1 / Math.sqrt((c * c) / (ISL.a * ISL.a) + (s * s) / (ISL.b * ISL.b));
  const n = 0.055 * noise2(c * 1.6 + 3, s * 1.6 - 2) + 0.035 * noise2(c * 4.1 + 9, s * 4.1 + 1) + 0.012 * Math.sin(theta * 11.0);
  return base * (1 + n);
}
function islandEdge(x, z) { // 0 at centre, 1 at boundary
  const dx = x - ISL.cx, dz = z - ISL.cz; const th = Math.atan2(dz, dx);
  return Math.hypot(dx, dz) / islandR(th);
}
function inRect(x, z, r, m = 0) { return x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m; }
// ground height (terrain only, no platform)
function groundH(x, z) {
  let h = 0.35 * fbm(x * 0.045 + 3, z * 0.045 - 5, 3) + 0.12 * noise2(x * 0.21, z * 0.21);
  // rising bank behind the station
  h += 1.9 * smooth(-10, -24, z) * (0.7 + 0.3 * noise2(x * 0.08, 4));
  // foreground meadow gently undulates and dips
  h += 0.4 * smooth(12, 24, z) * noise2(x * 0.12 + 7, z * 0.1);
  // flatten station surroundings
  const st = 1 - smooth(0, 3.5, Math.max(Math.abs(x) - 14, Math.max(-9.5 - z, z - 1.0)));
  h = lerp(h, 0.05, st * 0.85);
  // track bed: raised embankment around both tracks
  const tz = (trackZ(x, 0) + trackZ(x, 1)) * 0.5;
  const d = Math.abs(z - tz);
  const bed = 1 - smooth(3.0, 6.0, d);
  h = lerp(h, 0.32, bed);
  // rounded diorama lip
  const e = islandEdge(x, z);
  h -= 0.9 * smooth(0.9, 1.0, e) ** 1.6;
  return h;
}
const B = { floor: { x0: W.bx0 + 0.3, x1: W.bx1 - 0.3, z0: W.bz0 + 0.3, z1: W.bz1 - 0.3 } };
// walkable surface height (platform / station floor / ground)
function surfaceY(x, z) {
  if (inRect(x, z, W.plat)) return W.floorY;
  if (inRect(x, z, { x0: W.bx0, x1: W.bx1, z0: W.bz0, z1: W.bz1 })) return W.floorY;
  // ramp at the platform's west end
  if (x < W.plat.x0 && x > W.plat.x0 - 3 && z > W.plat.z0 && z < W.plat.z1) return lerp(groundH(x, z), W.floorY, 1 - (W.plat.x0 - x) / 3);
  return groundH(x, z);
}

// ── renderer / scene / camera ───────────────────────────────────────
const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.14;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
let pixelRatio = Math.min(window.devicePixelRatio || 1, 1.75);
renderer.setPixelRatio(pixelRatio);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xd8cfb8, 120, 260);
const camera = new THREE.PerspectiveCamera(24, 1, 1, 600);
camera.position.set(56, 41, 79);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.dampingFactor = 0.06;
controls.enablePan = false;
controls.rotateSpeed = 0.55; controls.zoomSpeed = 0.7;
controls.minDistance = 22; controls.maxDistance = 150;
controls.minPolarAngle = 12 * DEG; controls.maxPolarAngle = 78 * DEG;
controls.target.set(0, 0.4, 5.5);

// lighting — warm low sun, cool painted sky fill
const sun = new THREE.DirectionalLight(0xffe0b0, 2.55);
sun.position.set(-44, 38, 26);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
const sc = sun.shadow.camera; sc.left = -46; sc.right = 46; sc.top = 40; sc.bottom = -40; sc.near = 10; sc.far = 140;
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.045; sun.shadow.radius = 3;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xbcd0da, 0x8c7552, 1.25);
scene.add(hemi);
const fill = new THREE.DirectionalLight(0x9fb4c8, 0.35); fill.position.set(30, 18, -30); scene.add(fill);

// shared uniforms for every painterly material
const U = {
  uTime: { value: 0 }, uStep: { value: 0 }, uAge: { value: 0 }, uYear: { value: 0 },
  uBrush: { value: null }, uNoise: { value: null }, uMossCol: { value: col('#748a43') }, uMossCol2: { value: col('#3f5a33') },
  uShadowTint: { value: col('#5d6f86') }, uWarm: { value: col('#ffd9a0') }, uWind: { value: 1 },
};

const nextFrame = () => new Promise(r => { let done = false; const f = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(f); setTimeout(f, 40); });
const loadBar = document.getElementById('loadbar'), loadMsg = document.getElementById('loadmsg');
async function progress(p, msg) { loadBar.style.width = (p * 100).toFixed(0) + '%'; if (msg) loadMsg.textContent = msg; await nextFrame(); }

