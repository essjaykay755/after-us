// ════════════════════════════════════════════════════════════════════
//  TREES — branching tubes that unfold segment by segment, crowned with
//  painted leaf clumps that open in stop-motion increments
// ════════════════════════════════════════════════════════════════════
const SPECIES = {
  oak: { trunk: 0.5, levels: 3, kids: [6, 4, 3], angle: [0.95, 0.75, 0.7], ratio: [0.78, 0.62, 0.58], clear: 0.42, trop: 0.35, wiggle: 0.32, droop: 0.12, tip: [0.5, 0.45, 0.4, 0.3], tile: 0, cl: [1.3, 2.0], per: 4, bark: 'bark', leaf: ['#e8efc0', '#c9d6a0', '#f2f0c4', '#d6e0b0'], flare: 0.9, span: 0.32 },
  syc: { trunk: 0.55, levels: 3, kids: [5, 4, 3], angle: [0.7, 0.7, 0.62], ratio: [0.7, 0.6, 0.55], clear: 0.45, trop: 0.55, wiggle: 0.25, droop: 0.05, tip: [0.5, 0.45, 0.4, 0.3], tile: 1, cl: [1.4, 2.1], per: 4, bark: 'bark', leaf: ['#d2e0b2', '#bfd0a0', '#e2ebc4'], flare: 0.6, span: 0.35 },
  birch: { trunk: 0.9, levels: 3, kids: [7, 3, 2], angle: [0.65, 0.75, 0.6], ratio: [0.42, 0.55, 0.5], clear: 0.3, trop: 0.5, wiggle: 0.2, droop: 0.55, tip: [0.4, 0.45, 0.4, 0.3], tile: 2, cl: [1.0, 1.5], per: 3, bark: 'birch', leaf: ['#f4f2c8', '#e6ecbc', '#fff6cc'], flare: 0.25, span: 0.45 },
  thorn: { trunk: 0.55, levels: 2, kids: [6, 4], angle: [1.0, 0.85], ratio: [0.8, 0.6], clear: 0.25, trop: 0.4, wiggle: 0.45, droop: 0.2, tip: [0.5, 0.45, 0.35], tile: 3, cl: [1.0, 1.4], per: 3, bark: 'bark', leaf: ['#e0e6c0', '#cfd8b0'], flare: 0.4, span: 0.4 },
  poplar: { trunk: 1.0, levels: 2, kids: [16, 2], angle: [0.32, 0.35], ratio: [0.26, 0.5], clear: 0.12, trop: 0.9, wiggle: 0.12, droop: 0.0, tip: [0.3, 0.45, 0.35], tile: 1, cl: [1.3, 1.8], per: 4, bark: 'bark', leaf: ['#c4d6a8', '#b6c89c'], flare: 0.3, span: 0.5, stretch: 1.35 },
};

function genTree(seed, sp, H, R0) {
  const r = new RNG(seed), B = [], C = [];
  const basis = (d) => { const u = Math.abs(d.y) < 0.9 ? new V3().crossVectors(d, new V3(0, 1, 0)).normalize() : new V3(1, 0, 0); const v = new V3().crossVectors(d, u).normalize(); return [u, v]; };
  function branch(p0, d0, len, rad, depth, t0, tSpan) {
    const n = Math.max(3, Math.min(14, Math.round(len / 0.4)));
    const pts = [p0.clone()]; let p = p0.clone(); const d = d0.clone(), bend = new V3(r.s(), 0, r.s()).multiplyScalar(sp.wiggle);
    const dirs = [d.clone()];
    for (let i = 1; i <= n; i++) {
      d.x += (r.s() * sp.wiggle * 0.6 + bend.x) / n * 2.2; d.z += (r.s() * sp.wiggle * 0.6 + bend.z) / n * 2.2;
      d.y += (depth ? sp.trop : 0.25) / n - (depth >= sp.levels - 1 ? sp.droop * 1.6 / n : 0);
      d.normalize(); p = p.clone().addScaledVector(d, len / n); pts.push(p); dirs.push(d.clone());
    }
    const r1 = rad * sp.tip[depth];
    B.push({ pts, r0: rad, r1, t0, t1: t0 + tSpan, depth });
    if (depth < sp.levels) {
      const k = sp.kids[depth]; let az = r.n() * TAU;
      for (let i = 0; i < k; i++) {
        const s = lerp(depth === 0 ? sp.clear : 0.3, 0.94, (i + 0.4 + 0.5 * r.n()) / k), fi = s * n, i0 = Math.floor(fi), f = fi - i0;
        const pos = pts[i0].clone().lerp(pts[Math.min(n, i0 + 1)], f), pd = dirs[Math.min(n, i0)];
        az += 2.39996 + r.s() * 0.35;
        const [u, v] = basis(pd), a = sp.angle[depth] * r.r(0.8, 1.2);
        const cd = pd.clone().multiplyScalar(Math.cos(a)).addScaledVector(u, Math.sin(a) * Math.cos(az)).addScaledVector(v, Math.sin(a) * Math.sin(az));
        cd.y += sp.trop * 0.4; cd.normalize();
        const taper = depth === 0 && sp.trunk > 0.8 ? (1.15 - s * 0.7) : (1 - 0.35 * (s - 0.5));
        const cl = len * sp.ratio[depth] * taper * r.r(0.82, 1.15), cr = lerp(rad, r1, s) * 0.62;
        branch(pos, cd, cl, cr, depth + 1, t0 + tSpan * s + r.r(0.01, 0.05), tSpan * 0.78 * (cl / len) + 0.08);
      }
    }
    if (depth >= sp.levels - 1) {
      const m = depth === sp.levels ? sp.per : 1;
      for (let i = 0; i < m; i++) {
        const s = depth === sp.levels ? lerp(0.4, 1, (i + r.n() * 0.6) / m) : 1, fi = s * n, i0 = Math.min(n, Math.floor(fi));
        const pos = pts[i0].clone().add(new V3(r.s(), r.s() * 0.6, r.s()).multiplyScalar(0.25));
        C.push({ p: pos, t: t0 + tSpan * s + 0.03, size: r.r(sp.cl[0], sp.cl[1]) * (depth === sp.levels ? 1 : 1.15), c: r.pick(sp.leaf), yaw: r.n() * TAU });
      }
    }
  }
  const lean = new V3(r.s() * 0.12, 1, r.s() * 0.12).normalize();
  branch(new V3(0, -0.15, 0), lean, H * sp.trunk, R0, 0, 0, sp.span);
  // normalise times to [0,1]
  let tm = 0; for (const b of B) tm = Math.max(tm, b.t1); for (const c of C) tm = Math.max(tm, c.t + 0.04);
  for (const b of B) { b.t0 /= tm; b.t1 /= tm; } for (const c of C) c.t /= tm;
  return { B, C };
}

const TREES = [], FOL = {};
function buildTrees() {
  // foliage clump instancing per species tile
  const folMat = (tile) => paintMat({ map: TEX.foliage, alphaTest: 0.42, side: THREE.DoubleSide, foliage: true, swayMode: 'flutter', sway: 0.035, brush: 0.12, brushScale: 0.3 });
  const defs = [
    // [species, x, z, height, radius, sproutYear (<0: present, value = g0), spanYears, seed]
    ['oak', LAYOUT.oak.x, LAYOUT.oak.z, 12.5, 0.8, -0.84, 0, 11],
    ['syc', -21, -15.5, 9, 0.45, -0.95, 0, 12], ['oak', 3.5, -19.5, 9.5, 0.5, -0.92, 0, 13], ['birch', 16.5, -15, 9, 0.22, -0.9, 0, 14],
    ['poplar', -4.2, -21.5, 12, 0.36, -0.93, 0, 15], ['syc', 25.5, -10.5, 7, 0.32, -0.88, 0, 16], ['birch', -27.5, -5, 8, 0.2, -0.9, 0, 17],
    ['birch', -29.5, 11, 6.5, 0.18, -0.85, 0, 18], ['thorn', 31, 13.5, 4, 0.2, -0.9, 0, 19], ['syc', -13, -19.5, 8, 0.35, -0.9, 0, 20],
    ['poplar', 11, -20.5, 10.5, 0.32, -0.9, 0, 21],
    // the succession
    ['birch', 17.2, 5.2, 8.5, 0.22, 9, 50, 31], ['oak', -22.3, 9.3, 8.5, 0.42, 14, 70, 32], ['syc', 15.8, -9.6, 8, 0.36, 10, 60, 33],
    ['syc', PF.trees[0].x, PF.trees[0].z, 8, 0.4, 16, 62, 34], ['birch', PF.trees[1].x, PF.trees[1].z, 7.5, 0.24, 12, 55, 35],
    ['birch', -4.9, -7.3, 7.8, 0.24, 26, 55, 36], ['thorn', 6.3, 17.3, 3.6, 0.18, 6, 35, 37], ['birch', -8.5, 21.2, 7, 0.2, 20, 50, 38],
    ['oak', 17.5, 22, 7, 0.36, 24, 70, 39], ['birch', -14.2, 4.6, 7.5, 0.2, 30, 55, 40], ['syc', 22.2, 2.6, 7.5, 0.32, 33, 60, 41],
    ['thorn', 4.2, -7.2, 2.8, 0.15, 44, 40, 42], ['thorn', -9.6, 15.2, 3.4, 0.17, 18, 40, 43], ['oak', -30.5, -12, 7, 0.38, -0.9, 0, 44],
    ['thorn', 27.5, -2.5, 3.6, 0.18, 22, 40, 45],
  ];
  // a few crowns carry warmer pigment so the century ends in more than one green
  const TINT = { 14: '#ffd77a', 35: '#ffcf6e', 16: '#f0a878', 41: '#e8946a', 38: '#f4dc8c', 12: '#d9b07e', 44: '#e6a27c', 18: '#ffe08a' };
  const clumpLists = {};
  for (const [spn, x, z, H, R0, sy, span, seed] of defs) {
    const sp = SPECIES[spn], { B, C } = genTree(seed, sp, H, R0);
    const tb = new TubeBatch();
    for (const b of B) tb.add(b.pts, { r: (s) => lerp(b.r0, b.r1, Math.pow(s, 0.85)), seg: b.depth === 0 ? 9 : b.depth === 1 ? 7 : 5, time: (s) => lerp(b.t0, b.t1, s), uvU: b.depth ? 1 : 2, uvV: 0.35, flare: b.depth === 0 ? sp.flare : 0 });
    const geo = tb.build();
    const mat = paintMat({ map: sp.bark === 'birch' ? TEX.birch : TEX.bark, grow: true, moss: sp.bark === 'birch' ? 0.25 : 0.7, brush: 0.16, mossBias: -0.15 });
    const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
    mesh.customDepthMaterial = depthFor(mat, { grow: true });
    const y = (x > W.plat.x0 && x < W.plat.x1 && z > W.plat.z0 && z < W.plat.z1) || (x > W.bx0 && x < W.bx1 && z > W.bz0 && z < W.bz1) ? W.floorY - 0.2 : groundH(x, z);
    mesh.position.set(x, y, z); mesh.rotation.y = hash(seed) * TAU; scene.add(mesh);
    const tree = { mesh, mat, geo, C, sp, spn, sy, span, seed, base: new V3(x, y, z), yaw: mesh.rotation.y, H, idx: [] };
    clumpLists[spn] = clumpLists[spn] || [];
    for (const c of C) { tree.idx.push(clumpLists[spn].length); clumpLists[spn].push({ tree, c }); }
    TREES.push(tree);
  }
  for (const spn in clumpLists) {
    const sp = SPECIES[spn], list = clumpLists[spn];
    const geo = clumpGeo(500 + sp.tile, sp.tile, { cards: 13, spread: 0.46, size: 0.78, stretch: sp.stretch || 1 });
    const im = new THREE.InstancedMesh(geo, folMat(sp.tile), list.length); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
    const c = new C3(); list.forEach((it, i) => { c.set(it.c.c); const tn = TINT[it.tree.seed]; if (tn) c.lerp(new C3(tn), 0.5 + 0.25 * hash(i * 7.1 + it.tree.seed)); im.setColorAt(i, c); im.setMatrixAt(i, new M4().makeScale(0, 0, 0)); });
    scene.add(im); FOL[spn] = { im, list };
  }
  buildRoots();
  reg({ last: -1, apply(y) { if (y === this.last) return; this.last = y; applyTrees(y); } }, 0.5);
}

function treeGrowth(t, y) {
  if (t.sy < 0) return quant(lerp(-t.sy, 1, y / 100), 14, t.seed);
  if (y < t.sy) return 0;
  return quant(Math.pow(lin(t.sy, t.sy + t.span, y), 0.8), 34, t.seed);
}
const _tm = new M4(), _tq = new Q(), _ts = new V3(), _tv = new V3(), _cm = new M4(), _cq = new Q();
function applyTrees(y) {
  const dirty = new Set();
  for (const t of TREES) {
    const g = treeGrowth(t, y);
    if (g === t.g) continue; t.g = g; dirty.add(t.spn);
    t.mesh.visible = g > 0;
    t.mesh.geometry.setDrawRange(0, revealCount(t.geo.userData.times, g));
    t.mat.userData.u.uThick.value = 0.22 + 0.78 * Math.pow(g, 0.9);
    const S = 0.48 + 0.52 * Math.pow(g, 0.6);
    // tiny "repositioned by hand" tilt on each new frame of growth
    const f = t.sy < 0 ? 1 : stepFrac(Math.pow(lin(t.sy, t.sy + t.span, y), 0.8), 34, t.seed);
    const wob = g < 1 && t.sy >= 0 ? 0.035 * Math.exp(-f * 3) * Math.sin(t.seed + g * 40) : 0;
    t.mesh.scale.setScalar(S); t.mesh.rotation.set(wob, t.yaw, -wob * 0.7, 'YXZ');
    t.mesh.updateMatrix(); t.S = S;
    const F = FOL[t.spn];
    for (let k = 0; k < t.C.length; k++) {
      const c = t.C[k], open = quant(clamp((g - c.t) / 0.07), 3, k + t.seed);
      if (open <= 0) { F.im.setMatrixAt(t.idx[k], _cm.makeScale(0, 0, 0)); continue; }
      _tv.copy(c.p).applyMatrix4(t.mesh.matrix);
      _cq.setFromEuler(new THREE.Euler(0, c.yaw, 0));
      const sz = c.size * S * (0.35 + 0.65 * open) * (0.85 + 0.15 * g);
      _ts.set(sz, sz, sz);
      F.im.setMatrixAt(t.idx[k], _cm.compose(_tv, _cq, _ts));
    }
  }
  for (const s of dirty) FOL[s].im.instanceMatrix.needsUpdate = true;
}

// roots heave out of the ground around big trees and across the rails
function buildRoots() {
  const tb = new TubeBatch(), r = new RNG(611);
  const railBump = (x, z) => { let y = surfaceY(x, z); for (const k of [0, 1]) for (const sd of [-1, 1]) if (Math.abs(z - (trackZ(x, k) + sd * W.gauge / 2)) < 0.14) y = Math.max(y, groundH(x, z) + 0.38); return y; };
  const roots = [[TREES[0], 9, 25, 70, 3.5], [TREES[11], 6, 35, 80, 3.2], [TREES[12], 7, 40, 85, 3.4], [TREES[14], 6, 40, 85, 2.6], [TREES[13], 5, 45, 85, 2.8], [TREES[15], 5, 45, 90, 2.4], [TREES[16], 5, 50, 90, 2.5]];
  for (const [t, n, y0, y1, L] of roots) {
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + r.s() * 0.4, len = L * r.r(0.6, 1.25), pts = []; let ang = a;
      const st = y0 + r.r(0, 10), en = Math.min(100, y1 + r.r(-8, 8));
      for (let k = 0; k <= 12; k++) {
        const s = k / 12; ang += r.s() * 0.15;
        const x = t.base.x + Math.cos(ang) * (0.2 + s * len), z = t.base.z + Math.sin(ang) * (0.2 + s * len);
        const y = railBump(x, z) + 0.06 + (1 - s) * 0.35 * (t.H / 10) - (s > 0.75 ? (s - 0.75) * 0.6 : 0) + 0.04 * Math.sin(s * 9 + i);
        pts.push(new V3(x, y, z));
      }
      const r0 = r.r(0.12, 0.22) * (t.H / 9);
      tb.add(pts, { r: (s) => r0 * (1 - s * 0.8), seg: 6, time: (s) => lerp(st, en, s), uvV: 0.5 });
    }
  }
  const geo = tb.build(), mat = paintMat({ map: TEX.bark, color: '#c8b8a0', moss: 0.9, brush: 0.18, mossBias: 0.05 });
  const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh);
  reg({ last: -1, apply(y) { const q = Math.floor(y * 2) / 2; if (q === this.last) return; this.last = q; mesh.geometry.setDrawRange(0, revealCount(geo.userData.times, q)); } }, 0.55);
}

