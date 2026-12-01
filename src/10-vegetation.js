// ════════════════════════════════════════════════════════════════════
//  VEGETATION — the slow green tide: grasses, flowers, ferns, bushes,
//  moss, ivy that climbs leaf by leaf, vines that lower themselves
// ════════════════════════════════════════════════════════════════════
const VEG = {};
let _pathPts = null;
function distPath(x, z) {
  if (!_pathPts) _pathPts = [...pathPoints(LAYOUT.pathA, 0.6), ...pathPoints(LAYOUT.pathB, 0.6), ...pathPoints(LAYOUT.pathC, 0.6)];
  let d = 1e9; for (const p of _pathPts) { const dd = (p.x - x) ** 2 + (p.z - z) ** 2; if (dd < d) d = dd; } return Math.sqrt(d);
}
const nearTree = (x, z) => { let s = 0; for (const t of TREES) { const d = Math.hypot(t.base.x - x, t.base.z - z); s = Math.max(s, 1 - d / (t.H * 0.55)); } return clamp(s); };
function habitat(x, z) {
  if (islandEdge(x, z) > 0.95) return null;
  const n = 0.5 + 0.5 * noise2(x * 0.31 + 4, z * 0.31 - 2);
  if (x > W.bx0 - 0.05 && x < W.bx1 + 0.05 && z > W.bz0 - 0.05 && z < W.bz1 + 0.05) {
    if (x < W.bx0 + 0.5 || x > W.bx1 - 0.5 || z < W.bz0 + 0.5 || z > W.bz1 - 0.5) return null;
    return { k: 'floor', a: 47 + 18 * n, y: W.floorY, shade: 0.7 };
  }
  const S = LAYOUT.shed; if (Math.abs(x - S.x) < S.w / 2 + 0.15 && Math.abs(z - S.z) < S.d / 2 + 0.15) return { k: 'shed', a: 40 + 20 * n, y: groundH(x, z), shade: 0.5 };
  if (inRect(x, z, W.plat)) {
    const crack = z > W.plat.z1 - 0.75 || Math.abs(((x - W.plat.x0) % 0.9) - 0.45) > 0.38 || Math.abs(((z - W.plat.z0) % 0.86) - 0.43) > 0.36;
    const under = x > PF.cx0 && x < PF.cx1;
    return { k: 'plat', a: (crack ? 7 + 14 * n : 22 + 28 * n) - 8 * nearTree(x, z), y: W.floorY + 0.04, shade: under ? 0.6 : 0.2 };
  }
  if (x < W.plat.x0 && x > W.plat.x0 - 3.1 && z > W.plat.z0 && z < W.plat.z1) return { k: 'ramp', a: 15 + 15 * n, y: surfaceY(x, z) + 0.1, shade: 0.2 };
  const dt = Math.min(Math.abs(z - trackZ(x, 0)), Math.abs(z - trackZ(x, 1))), zc = (trackZ(x, 0) + trackZ(x, 1)) / 2;
  if (dt < 1.3) return { k: 'track', a: 4 + 26 * n * n, y: groundH(x, z) + 0.06, shade: 0.1 };
  if (Math.abs(z - zc) < 4.4) return { k: 'ballast', a: 3 + 22 * n, y: groundH(x, z), shade: 0.1 };
  const dp = distPath(x, z);
  if (dp < 1.0) return { k: 'path', a: 22 + 35 * n, y: groundH(x, z), shade: 0.2 };
  return { k: z < -10 ? 'bank' : 'meadow', a: 0, y: groundH(x, z), shade: nearTree(x, z), edge: dp < 2 };
}
// clustered sampler: drifts and clearings rather than an even spray
function scatter(n, seed, fn, o = {}) {
  const r = new RNG(seed), out = [], centres = [];
  for (let i = 0; i < (o.clusters || 40); i++) centres.push([r.r(-36, 36), r.r(-28, 30)]);
  let tries = 0;
  while (out.length < n && tries++ < n * 30) {
    let x, z;
    if (r.n() < (o.cluster ?? 0.6)) { const c = r.pick(centres); x = c[0] + r.g() * (o.spread || 2.2); z = c[1] + r.g() * (o.spread || 2.2); }
    else { x = r.r(-37, 37); z = r.r(-28, 30); }
    const dens = 0.5 + 0.5 * fbm(x * 0.09 + seed, z * 0.09, 3);
    if (r.n() > Math.pow(dens, o.densPow ?? 1.2) * 1.4) continue;
    const h = habitat(x, z); if (!h) continue;
    const it = fn(x, z, h, r); if (it) out.push(it);
  }
  return out;
}

// ── plant geometries ──
function flowerGeo(kind, seed) {
  const r = new RNG(seed), L = [], stemC = '#5f6e38';
  const stem = (h, bend = 0.1) => { const tb = new TubeBatch(), pts = []; for (let i = 0; i <= 5; i++) { const t = i / 5; pts.push(new V3(bend * t * t, h * t, bend * 0.4 * t * t)); } tb.add(pts, { r: (s) => 0.012 * (1 - s * 0.5), seg: 3 }); const g = tb.build(false); g.deleteAttribute('aCenter'); g.deleteAttribute('aDie'); g.deleteAttribute('aHang'); return g; };
  const petals = (n, len, wid, col, cup = 0.2) => { const list = []; for (let i = 0; i < n; i++) { const g = new THREE.PlaneGeometry(wid, len, 1, 2); g.translate(0, len / 2, 0); const p = g.attributes.position; for (let k = 0; k < p.count; k++) p.setZ(k, -cup * (p.getY(k) / len) ** 2 * len); g.computeVertexNormals(); list.push({ g, m: mtx(0, 0, 0, -Math.PI / 2 + 0.25, i / n * TAU, 0), c: col }); } return list; };
  const at = (list, x, y, z, rx = 0, rz = 0) => list.map(it => ({ g: it.g, m: mtx(x, y, z, rx, 0, rz).multiply(it.m), c: it.c }));
  const leaf = (y, a, s, col = '#6b7d40') => { const g = new THREE.PlaneGeometry(0.05 * s, 0.22 * s, 1, 2); g.translate(0, 0.11 * s, 0); return { g, m: mtx(0, y, 0, 0, a, 0.9), c: col }; };
  if (kind === 'daisy') { const h = r.r(0.32, 0.5); L.push({ g: stem(h), c: stemC }, leaf(0.02, 0, 1), leaf(0.03, 2, 0.9)); L.push(...at(petals(12, 0.065, 0.022, '#f3ecd8', 0.1), 0.1, h, 0.04, 0.35, 0)); L.push({ g: new THREE.SphereGeometry(0.024, 6, 4), m: mtx(0.1, h + 0.012, 0.04), c: '#e0a83a' }); }
  if (kind === 'butter') { const h = r.r(0.28, 0.45); L.push({ g: stem(h, 0.06), c: stemC }, leaf(0.02, 1, 1.1)); L.push(...at(petals(5, 0.05, 0.05, '#e9bd3c', 0.6), 0.06, h, 0.024)); }
  if (kind === 'campion') { const h = r.r(0.45, 0.7); L.push({ g: stem(h, 0.12), c: stemC }, leaf(0.05, 0, 1.2), leaf(0.2, 2.5, 1)); L.push(...at(petals(5, 0.06, 0.045, '#d68f97', 0.25), 0.12, h, 0.05, 0.4, 0)); L.push({ g: new THREE.ConeGeometry(0.025, 0.06, 6), m: mtx(0.12, h - 0.03, 0.05, Math.PI), c: '#8a5a50' }); }
  if (kind === 'fox') { const h = r.r(0.9, 1.4); L.push({ g: stem(h, 0.05), c: stemC }); for (let i = 0; i < 5; i++) L.push(leaf(0.02, i * 1.3, 2.2, '#5d7040')); const bell = new THREE.LatheGeometry([new THREE.Vector2(0.001, 0), new THREE.Vector2(0.02, 0.01), new THREE.Vector2(0.03, 0.06), new THREE.Vector2(0.038, 0.1), new THREE.Vector2(0.03, 0.1)], 7); for (let i = 0; i < 11; i++) { const t = i / 11, y = h * (0.45 + t * 0.52), s = 1 - t * 0.55; L.push({ g: bell, m: mtx(0.05 * t * t, y, 0.02, 1.9, i * 2.4, 0, s, s, s), c: r.pick(['#b06a9a', '#c27aa8', '#a45c8c']) }); } }
  if (kind === 'parsley') { const h = r.r(0.7, 1.0); L.push({ g: stem(h, 0.05), c: stemC }, leaf(0.05, 0, 1.6), leaf(0.1, 2, 1.4)); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, ex = Math.cos(a) * 0.14, ez = Math.sin(a) * 0.14; L.push({ g: new THREE.CylinderGeometry(0.004, 0.004, 0.16, 3), m: mtx(0.05 + ex / 2, h + 0.04, ez / 2, 0, -a, 1.1), c: stemC }); L.push({ g: new THREE.IcosahedronGeometry(0.04, 0), m: mtx(0.05 + ex, h + 0.08, ez, 0, 0, 0, 1, 0.45, 1), c: '#f2eee0' }); } }
  if (kind === 'corn') { const h = r.r(0.4, 0.6); L.push({ g: stem(h, 0.08), c: stemC }, leaf(0.04, 1, 1.3)); L.push(...at(petals(9, 0.05, 0.02, '#6f8fbf', 0.1), 0.08, h, 0.03, 0.2, 0)); L.push({ g: new THREE.SphereGeometry(0.018, 6, 4), m: mtx(0.08, h + 0.01, 0.03), c: '#4b5a8a' }); }
  return mergeGeos(L, true);
}
function frondPlant(tile, n, len, wid, droop, seed) {
  const r = new RNG(seed), L = [], T = tileUV(tile);
  for (let i = 0; i < n; i++) {
    const g = new THREE.PlaneGeometry(wid, len, 1, 6); g.translate(0, len / 2, 0); tileUVs(g, T);
    const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const t = p.getY(k) / len; p.setZ(k, -droop * len * t * t); p.setY(k, p.getY(k) * (1 - droop * 0.35 * t)); }
    g.computeVertexNormals();
    const nn = g.attributes.normal; for (let k = 0; k < nn.count; k++) { nn.setXYZ(k, nn.getX(k) * 0.4, 0.9, nn.getZ(k) * 0.4); }
    L.push({ g, m: mtx(0, 0, 0, -r.r(0.35, 0.8), i / n * TAU + r.s() * 0.3, r.s() * 0.15, r.r(0.8, 1.15), r.r(0.85, 1.15), 1) });
  }
  return mergeGeos(L);
}
function bushGeo(tile, seed, blobs = 5, size = 1) {
  const r = new RNG(seed), L = [];
  for (let i = 0; i < blobs; i++) { const g = clumpGeo(seed * 7 + i, tile, { cards: 9, spread: 0.32, size: 0.9 }); const s = r.r(0.8, 1.2) * size; L.push({ g, m: mtx(r.s() * 0.6 * size, 0.45 * size + r.r(0, 0.5) * size, r.s() * 0.6 * size, 0, r.n() * TAU, 0, s, s * 0.85, s) }); }
  return mergeGeos(L);
}
function mossLump(seed) { const g = new THREE.SphereGeometry(1, 12, 6, 0, TAU, 0, Math.PI / 2), p = g.attributes.position, r = new RNG(seed); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.25 * noise2(x * 2.5 + seed, z * 2.5) + 0.1 * noise2(x * 7, z * 7 + seed); p.setXYZ(i, x * k, y * 0.38 * k, z * k); } g.computeVertexNormals(); return g; }

function buildVegetation() {
  const r = new RNG(701);
  const grassMat = paintMat({ vertexColors: true, side: THREE.DoubleSide, swayMode: 'grass', sway: 0.06, brush: 0.12, foliage: true });
  // ── grasses ──
  const lawn = scatter(3600, 1, (x, z, h, rr) => {
    if (h.k === 'floor' || h.k === 'shed') return null;
    const a = h.a + rr.r(0, 6); return { p: new V3(x, h.y - 0.02, z), yaw: rr.n() * TAU, s: rr.r(0.7, 1.25), b: a, m: a + rr.r(5, 12), g0: h.a === 0 ? 0.45 : undefined, seed: rr.n() * 100 };
  }, { cluster: 0.2, densPow: 0.4 });
  VEG.lawn = new GrowSet(tuftGeo(11, { blades: 7, h: 0.42, w: 0.07, spread: 0.12, lean: 0.4, base: '#46572e', tip: '#9fae5f', tip2: '#b9b46a' }), grassMat, lawn, { steps: 4, min: 0.0 });
  const tall = scatter(2600, 2, (x, z, h, rr) => {
    const a = (h.k === 'meadow' ? 3 + 15 * rr.n() : h.a + rr.r(2, 14)) + (h.k === 'bank' ? 10 : 0);
    if (a > 92) return null; return { p: new V3(x, h.y - 0.02, z), yaw: rr.n() * TAU, s: rr.r(0.8, 1.4), b: a, m: a + rr.r(6, 16), seed: rr.n() * 100, hg: true };
  }, { cluster: 0.65, spread: 2.6 });
  VEG.tall = new GrowSet(tuftGeo(12, { blades: 6, h: 1.0, w: 0.06, spread: 0.16, lean: 0.55, base: '#4c5c30', tip: '#c3bb6e', tip2: '#93a865' }), grassMat, tall, { steps: 5 });
  const seeds = scatter(1000, 3, (x, z, h, rr) => {
    if (h.k === 'floor') return null; const a = Math.max(h.a, 6) + rr.r(4, 25); if (a > 95) return null;
    return { p: new V3(x, h.y - 0.02, z), yaw: rr.n() * TAU, s: rr.r(0.8, 1.3), b: a, m: a + rr.r(5, 12), seed: rr.n() * 100, hg: true };
  }, { cluster: 0.7, spread: 2 });
  VEG.seeds = new GrowSet(tuftGeo(13, { blades: 4, h: 1.25, w: 0.04, spread: 0.1, lean: 0.35, base: '#55633a', tip: '#cdb97a', seed: 0.9, seedCol: '#dcc68a' }), grassMat, seeds, { steps: 5 });

  // ── wildflower drifts ──
  const flowerMat = paintMat({ vertexColors: true, side: THREE.DoubleSide, swayMode: 'step', sway: 0.08, brush: 0.1, foliage: true });
  const fl = [['daisy', 1100, 0], ['butter', 800, 0], ['campion', 520, 12], ['fox', 220, 20], ['parsley', 340, 15], ['corn', 360, 8]];
  VEG.flowers = [];
  fl.forEach(([kind, n, lag], i) => {
    const items = scatter(n, 20 + i, (x, z, h, rr) => {
      if (kind === 'fox' && h.shade < 0.2 && h.k !== 'floor') return null;
      const a = h.a + lag + rr.r(0, 22) + (h.k === 'meadow' && !h.edge ? 0 : 6); if (a > 96) return null;
      return { p: new V3(x, h.y - 0.02, z), yaw: rr.n() * TAU, s: rr.r(0.9, 1.4) * (kind === 'fox' ? 1.25 : 1.55), b: a < 2 ? 0 : a, m: a + rr.r(3, 8), g0: a < 2 ? 1 : undefined, seed: rr.n() * 100, hg: true };
    }, { cluster: 0.85, spread: 1.4, clusters: 26 });
    const gs = new GrowSet(flowerGeo(kind, 30 + i), flowerMat, items, { steps: 4 }); VEG.flowers.push(gs);
  });

  // ── ferns, broad leaves, bushes ──
  const folM = (sway = 0.04) => paintMat({ map: TEX.foliage, alphaTest: 0.42, side: THREE.DoubleSide, foliage: true, swayMode: 'flutter', sway, brush: 0.12, brushScale: 0.3 });
  const ferns = scatter(380, 4, (x, z, h, rr) => {
    if (h.shade < 0.3 && rr.n() > 0.15) return null; const a = Math.max(h.a, 18) + rr.r(4, 30); if (a > 95) return null;
    return { p: new V3(x, h.y - 0.03, z), yaw: rr.n() * TAU, s: rr.r(0.8, 1.5), b: a, m: a + rr.r(6, 14), seed: rr.n() * 100, c: rr.pick(['#e6ecc8', '#d4dfb4', '#f0f0cc']) };
  }, { cluster: 0.75, spread: 1.6 });
  VEG.ferns = new GrowSet(frondPlant(5, 9, 0.95, 0.42, 0.55, 51), folM(0.05), ferns, { steps: 6, colors: true, settle: 0.1 });
  const broad = scatter(200, 5, (x, z, h, rr) => {
    if (!['plat', 'ballast', 'floor', 'path', 'ramp', 'meadow', 'bank', 'shed'].includes(h.k) || (h.k === 'meadow' && !h.edge && rr.n() < 0.8)) return null;
    const a = Math.max(h.a, 12) + rr.r(5, 30); if (a > 95) return null;
    return { p: new V3(x, h.y - 0.03, z), yaw: rr.n() * TAU, s: rr.r(0.7, 1.2), b: a, m: a + rr.r(5, 12), seed: rr.n() * 100, c: rr.pick(['#eef0d0', '#dfe7c0']) };
  }, { cluster: 0.7, spread: 1.8 });
  VEG.broad = new GrowSet(frondPlant(6, 6, 0.75, 0.48, 0.45, 52), folM(0.04), broad, { steps: 5, colors: true, settle: 0.1 });
  const bushes = scatter(120, 6, (x, z, h, rr) => {
    if (h.k === 'meadow' && !h.edge && rr.n() < 0.7) return null; if (h.k === 'track') return null;
    const a = Math.max(h.a, 10) + rr.r(4, 30); if (a > 90) return null;
    return { p: new V3(x, h.y - 0.05, z), yaw: rr.n() * TAU, s: rr.r(0.7, 1.3), b: a, m: a + rr.r(12, 28), seed: rr.n() * 100, c: rr.pick(['#e8eccc', '#d6e0b8', '#c8d4ac']) };
  }, { cluster: 0.6, spread: 3 });
  VEG.bushA = new GrowSet(bushGeo(3, 61, 5, 1), folM(0.03), bushes.filter((_, i) => i % 2 === 0), { steps: 7, colors: true, settle: 0.08 });
  VEG.bushB = new GrowSet(bushGeo(0, 62, 6, 1.1), folM(0.03), bushes.filter((_, i) => i % 2 === 1), { steps: 7, colors: true, settle: 0.08 });
  for (const s of [VEG.bushA, VEG.bushB, VEG.ferns, VEG.broad]) s.mesh.castShadow = true;

  // ── stones & moss ──
  const stones = scatter(150, 7, (x, z, h, rr) => {
    if (!['meadow', 'bank', 'path'].includes(h.k)) return null; const s = rr.r(0.12, 0.5) * (rr.n() < 0.1 ? 2 : 1);
    return part(new V3(x, h.y + s * 0.15, z), qe(rr.s() * 0.2, rr.n() * TAU, rr.s() * 0.2), new V3(s, s, s), null, 0, { c: rr.pick(['#d6cdb8', '#bdb3a0', '#c9b9a0', '#aea595']) });
  }, { cluster: 0.8, spread: 1.2 });
  VEG.stones = [0, 1].map(v => { const ps = new PartSet(rockGeo(300 + v, { detail: 1 }), MAT.rock, stones.filter((_, i) => i % 2 === v)); scene.add(ps.mesh); return ps; });
  const moss = [];
  for (const st of stones) if (r.chance(0.7)) moss.push({ p: st.p.clone().add(new V3(0, st.s.x * 0.25, 0)), yaw: r.n() * TAU, s: st.s.x * r.r(0.6, 0.9), b: r.r(10, 50), m: r.r(55, 90), seed: r.n() * 50, c: r.pick(['#d8e0a8', '#c0d090', '#e6e4b0']) });
  moss.push(...scatter(500, 8, (x, z, h, rr) => {
    if (!['plat', 'floor', 'track', 'ramp', 'bank', 'shed'].includes(h.k)) return null; const a = Math.max(h.a, 8) + rr.r(0, 25);
    return { p: new V3(x, h.y - 0.02, z), yaw: rr.n() * TAU, s: rr.r(0.15, 0.45), b: a, m: a + rr.r(15, 40), seed: rr.n() * 50, c: rr.pick(['#d8e0a8', '#c0d090', '#e6e4b0', '#b8c890']) };
  }, { cluster: 0.7, spread: 1.5 }));
  VEG.moss = new GrowSet(mossLump(3), MAT.mossClump, moss, { steps: 4, colors: true });

  // ── fallen leaves gathering beneath crowns ──
  const lv = [], lt = tileUV(7);
  for (const t of TREES) {
    const n = Math.round(t.H * 14); for (let i = 0; i < n; i++) {
      const a = r.n() * TAU, d = Math.sqrt(r.n()) * t.H * 0.5, x = t.base.x + Math.cos(a) * d, z = t.base.z + Math.sin(a) * d; const h = habitat(x, z); if (!h) continue;
      const b = Math.max(t.sy < 0 ? 15 : t.sy + 15, 15) + r.r(0, 50); if (b > 98) continue;
      lv.push({ p: new V3(x, h.y + 0.03, z), q: qe(-Math.PI / 2 + r.s() * 0.25, r.n() * TAU, r.s() * 0.25), yaw: 0, s: r.r(0.12, 0.22), b, m: b + 1, seed: r.n() * 30, c: r.pick(['#d6a640', '#c17a3a', '#a65a30', '#9a8a48', '#c9a85a', '#8e6a3a']) });
    }
  }
  const lg = new THREE.PlaneGeometry(1, 0.55); tileUVs(lg, lt);
  VEG.leaves = new GrowSet(lg, paintMat({ map: TEX.foliage, alphaTest: 0.4, side: THREE.DoubleSide, brush: 0.1 }), lv, { steps: 2, colors: true });

  // ── saplings ──
  const sapStem = (() => { const tb = new TubeBatch(), pts = []; for (let i = 0; i <= 6; i++) pts.push(new V3(0.04 * Math.sin(i), i * 0.22, 0.03 * Math.cos(i * 1.3))); tb.add(pts, { r: (s) => 0.03 * (1 - s * 0.7), seg: 5 }); return tb.build(false); })();
  const sapLeaf = mergeGeos([0, 1, 2, 3].map(i => ({ g: clumpGeo(70 + i, 2, { cards: 6, spread: 0.2, size: 0.7 }), m: mtx(0.1 * Math.sin(i * 2), 0.55 + i * 0.25, 0.1 * Math.cos(i * 2), 0, 0, 0, 1 - i * 0.12, 1 - i * 0.12, 1 - i * 0.12) })));
  const saps = scatter(70, 9, (x, z, h, rr) => {
    if (h.k === 'path') return null; const a = Math.max(h.a, 8) + rr.r(0, 45); if (a > 85) return null;
    return { p: new V3(x, h.y - 0.05, z), yaw: rr.n() * TAU, s: rr.r(0.9, 1.6), b: a, m: a + rr.r(15, 30), seed: rr.n() * 70, c: rr.pick(['#f0f0c8', '#e0e8bc']), hg: true };
  }, { cluster: 0.5, spread: 3 });
  VEG.sapStem = new GrowSet(sapStem, paintMat({ map: TEX.bark, color: '#b8a088', brush: 0.1 }), saps, { steps: 6 });
  VEG.sapLeaf = new GrowSet(sapLeaf, folM(0.05), saps, { steps: 6, colors: true });

  const all = [VEG.lawn, VEG.tall, VEG.seeds, ...VEG.flowers, VEG.ferns, VEG.broad, VEG.bushA, VEG.bushB, VEG.moss, VEG.leaves, VEG.sapStem, VEG.sapLeaf];
  all.forEach((s, i) => { scene.add(s.mesh); reg(s, 0.3 + (i * 0.137) % 0.7); });

  buildIvy();
  buildVines();
}

// ── ivy: stems revealed along their paths, leaves unfolding one by one ──
function buildIvy() {
  const r = new RNG(801), tb = new TubeBatch(), leaves = [], zero = { s: () => 0 }, lt = tileUV(4);
  const Z = new V3(0, 0, 1);
  const leafAt = (p, nrm, up, b, d, size) => {
    const q = new Q().setFromUnitVectors(Z, nrm); const roll = Math.atan2(up.dot(new V3(1, 0, 0).applyQuaternion(q)), up.dot(new V3(0, 1, 0).applyQuaternion(q)));
    q.multiply(qe(0, 0, -roll + r.s() * 0.7)).multiply(qe(r.r(-0.5, 0.2), r.s() * 0.4, 0));
    leaves.push({ p, q, yaw: 0, s: size, b, m: b + r.r(1.5, 4), d, dd: 0.6, seed: r.n() * 40, unfold: 1.3, c: r.pick(['#f0f2e0', '#e2ead0', '#d0dcc0', '#f4f0d8']) });
  };
  for (const w of ST.walls) {
    const nStems = Math.round(w.L / 0.62);
    for (let i = 0; i < nStems; i++) {
      const start = r.r(8, 42) + (w.id === 0 && i / nStems < 0.62 ? 12 : 0) + (w.id === 0 ? 0 : -3);
      const rate = r.r(0.07, 0.14);
      const grow = (u, v, ang, maxLen, t0, depth) => {
        const pts = [], uv = [];
        for (let k = 0; k < maxLen / 0.1; k++) {
          const top = w.top(u) - 0.12; if (v > top) break;
          pts.push(w.pos(u, v, 0.035 + 0.01 * Math.sin(k))); uv.push([u, v]);
          ang += r.s() * 0.35 - ang * 0.08; u = clamp(u + Math.sin(ang) * 0.1, 0.08, w.L - 0.08); v += Math.cos(ang) * 0.1;
          if (depth < 2 && k > 4 && r.chance(0.05)) grow(u, v, ang + r.pick([-1.1, 1.1]), maxLen * 0.45, t0 + k * 0.1 / rate, depth + 1);
        }
        if (pts.length < 3) return;
        const Lp = pts.length * 0.1;
        tb.add(pts, { r: (s) => (depth ? 0.018 : 0.03) * (1 - s * 0.5), seg: 4, time: (s) => t0 + s * Lp / rate, die: (s, P) => { const uu = new V3().subVectors(P, w.o).dot(w.d); return w.fallYear(uu, P.y - W.floorY, zero) + 0.3; } });
        for (let k = 1; k < pts.length; k++) for (const sd of [-1, 1]) {
          if (r.n() < 0.18) continue;
          const [uu, vv] = uv[k], nrm = w.n.clone().addScaledVector(w.d, sd * 0.35).add(new V3(0, 0.25, 0)).normalize();
          const p = w.pos(uu + sd * 0.06, vv + r.s() * 0.03, 0.05 + r.n() * 0.05);
          leafAt(p, nrm, new V3(0, 1, 0), t0 + k * 0.1 / rate + r.r(0.5, 3), w.fallYear(uu, vv, zero) + r.r(0, 0.6), r.r(0.17, 0.3) * (1.15 - vv / 8));
        }
      };
      grow((i + 0.5) / nStems * w.L + r.s() * 0.3, 0.02, r.s() * 0.3, r.r(2.5, 6.5), start, 0);
    }
  }
  // spiral ivy on the clock post and the landmark oak
  const helix = (cx, cz, y0, y1, R, turns, t0, rate, ph) => {
    const pts = []; for (let k = 0; k <= 60; k++) { const t = k / 60, a = ph + t * turns * TAU, y = lerp(y0, y1, t); pts.push(new V3(cx + Math.cos(a) * R(y), y, cz + Math.sin(a) * R(y))); }
    const Lp = (y1 - y0) * 1.4; tb.add(pts, { r: (s) => 0.025 * (1 - s * 0.5), seg: 4, time: (s) => t0 + s * Lp / rate });
    for (let k = 2; k < pts.length; k++) { const p = pts[k], nrm = new V3(p.x - cx, 0.3, p.z - cz).normalize(); for (let j = 0; j < 2; j++) leafAt(p.clone().addScaledVector(nrm, 0.06), nrm.clone().applyAxisAngle(new V3(0, 1, 0), r.s() * 0.8).normalize(), new V3(0, 1, 0), t0 + k / 60 * Lp / rate + r.r(0.5, 3), 999, r.r(0.16, 0.26)); }
  };
  const ck = PF.clock.position;
  helix(ck.x, ck.z, W.floorY + 0.1, W.floorY + 2.6, (y) => 0.11, 2.2, 28, 0.1, 0); helix(ck.x, ck.z, W.floorY + 0.1, W.floorY + 2.0, (y) => 0.11, -1.6, 36, 0.08, 2);
  const oak = TREES[0];
  for (let i = 0; i < 4; i++) helix(oak.base.x, oak.base.z, oak.base.y + 0.1, oak.base.y + r.r(3, 5.2), (y) => 0.55 - (y - oak.base.y) * 0.04, r.r(0.7, 1.3) * (i % 2 ? 1 : -1), 18 + i * 7, 0.09, i * 1.6);

  const geo = tb.build(), mesh = new THREE.Mesh(geo, MAT.ivyStem); mesh.castShadow = true; mesh.frustumCulled = false; scene.add(mesh);
  mesh.customDepthMaterial = depthFor(MAT.ivyStem, { die: true });
  reg({ last: -1, apply(y) { const q = Math.floor(y * 3) / 3; if (q === this.last) return; this.last = q; mesh.geometry.setDrawRange(0, revealCount(geo.userData.times, q)); } }, 0.6);
  const lg = new THREE.PlaneGeometry(1, 1); lg.translate(0, 0.42, 0); tileUVs(lg, lt);
  VEG.ivy = new GrowSet(lg, paintMat({ map: TEX.foliage, alphaTest: 0.45, side: THREE.DoubleSide, foliage: true, swayMode: 'flutter', sway: 0.03, brush: 0.1, brushScale: 0.4 }), leaves, { steps: 3, colors: true, settle: 0.15 });
  VEG.ivy.mesh.castShadow = true; scene.add(VEG.ivy.mesh); reg(VEG.ivy, 0.62);
  VEG.ivyCount = leaves.length;
}

// ── hanging vines from the canopy, ruins and the old oak ──
function buildVines() {
  const r = new RNG(901), tb = new TubeBatch(), leaves = [], zero = { s: () => 0 }, lt = tileUV(7);
  const strand = (top, len, t0, rate, die) => {
    const pts = [], n = Math.max(4, Math.round(len / 0.12)), sw = new V3(r.s() * 0.15, 0, r.s() * 0.15);
    for (let k = 0; k <= n; k++) { const t = k / n; pts.push(top.clone().add(new V3(sw.x * t * t, -len * t, sw.z * t * t))); }
    tb.add(pts, { r: (s) => 0.014 * (1 - s * 0.4), seg: 3, time: (s) => t0 + s * len / rate, die: () => die, hang: (s) => s });
    for (let k = 1; k <= n; k++) if (r.n() < 0.75) { const p = pts[k].clone().add(new V3(r.s() * 0.05, 0, r.s() * 0.05)); leaves.push({ p, q: qe(r.r(0.3, 1.2), r.n() * TAU, r.s() * 0.5), yaw: 0, s: r.r(0.09, 0.15), b: t0 + (k / n) * len / rate + r.r(0.3, 2), m: 0, d: die, dd: 0.5, seed: r.n() * 50, unfold: 1, c: r.pick(['#a7c070', '#8fae60', '#c0c878']) }); leaves[leaves.length - 1].m = leaves[leaves.length - 1].b + 2; }
  };
  for (let x = PF.cx0 + 0.3; x < PF.cx1 - 0.2; x += r.r(0.25, 0.6)) strand(new V3(x, CAN.lo - 0.1, 1.53), r.r(0.5, 2.2), r.r(24, 42), r.r(0.08, 0.16), 52 + r.r(0, 6));
  for (const w of ST.walls) for (let u = 0.4; u < w.L - 0.3; u += r.r(0.3, 0.8)) {
    const fh = w.floorH(u); if (fh < 1.5) continue;
    strand(w.pos(u, Math.min(fh, w.top(u)) - 0.05, 0.08), r.r(0.6, Math.min(2.4, fh - 0.3)), r.r(60, 82), r.r(0.08, 0.14), 999);
  }
  const oak = TREES[0];
  for (let i = 0; i < 26; i++) { const c = r.pick(oak.C); if (c.p.y < 4) continue; const top = c.p.clone().applyAxisAngle(new V3(0, 1, 0), oak.yaw).add(oak.base); strand(top, r.r(1.2, 3.2), r.r(40, 70), r.r(0.08, 0.14), 999); }
  for (const t of [TREES[14], TREES[16]]) for (let i = 0; i < 10; i++) { const c = r.pick(t.C); const top = c.p.clone().applyAxisAngle(new V3(0, 1, 0), t.yaw).add(t.base); strand(top, r.r(1, 2.4), t.sy + 45 + r.r(0, 12), 0.1, 999); }
  const geo = tb.build(), mat = paintMat({ color: '#56603a', die: true, hang: true, sway: 0.05, brush: 0.05 });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; scene.add(mesh);
  reg({ last: -1, apply(y) { const q = Math.floor(y * 3) / 3; if (q === this.last) return; this.last = q; mesh.geometry.setDrawRange(0, revealCount(geo.userData.times, q)); } }, 0.64);
  const lg = new THREE.PlaneGeometry(1, 0.55); tileUVs(lg, lt);
  VEG.vineLeaves = new GrowSet(lg, paintMat({ map: TEX.foliage, alphaTest: 0.4, side: THREE.DoubleSide, foliage: true, swayMode: 'flutter', sway: 0.06, brush: 0.1 }), leaves, { steps: 2, colors: true });
  scene.add(VEG.vineLeaves.mesh); reg(VEG.vineLeaves, 0.66);
}

