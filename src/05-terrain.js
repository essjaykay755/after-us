// ════════════════════════════════════════════════════════════════════
//  THE ISLAND — a slice of countryside lifted out of the world
// ════════════════════════════════════════════════════════════════════
const LAYOUT = {
  oak: new V3(-11.4, 0, -7.4),
  shed: { x: 12.6, z: -6.6, w: 3.8, d: 3.0, rot: -0.1 },
  pathA: [[-27.5, 24.5], [-23, 20.3], [-20, 16], [-18.4, 11.5], [-17.6, 7], [-17.3, 3], [-16.6, 0.6], [-15.2, -0.1]],
  pathB: [[-16.6, 0.6], [-16.2, -4.5], [-13.5, -10.2], [-6, -11.8], [2.5, -12.4], [8.5, -10.8], [11.4, -8.4]],
  pathC: [[-20, 16], [-12, 18.2], [-2, 19.8], [8, 19.2], [17, 17.6], [25, 19.8], [31, 22.8]],
  fenceZ: 13.6, crossX: -17.4,
};
const toC = (v) => (v + 40) / 80 * 2048;
function pathPoints(pl, step = 0.35) {
  const curve = new THREE.CatmullRomCurve3(pl.map(([x, z]) => new V3(x, 0, z)), false, 'centripetal');
  return curve.getSpacedPoints(Math.ceil(curve.getLength() / step));
}
function paintPath(p, pl, width, cols, alpha = 1) {
  const pts = pathPoints(pl, 0.3), r = p.r;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], ang = Math.atan2(b.z - a.z, b.x - a.x);
    const w = width * (0.85 + 0.25 * noise2(i * 0.07, 3));
    p.stroke(toC(b.x), toC(b.z), ang + r.s() * 0.1, 26, w * 25.6, jit(cols[0], r, 0.03), 0.55 * alpha, 0.05, 0.4);
    if (i % 2 === 0) for (let k = 0; k < 3; k++) { const o = r.s() * w * 10; p.stroke(toC(b.x) - Math.sin(ang) * o, toC(b.z) + Math.cos(ang) * o, ang + r.s() * 0.15, r.r(14, 30), r.r(3, 7), r.pick(cols), 0.45 * alpha, 0.1, 0.8); }
  }
}
function buildGroundMaps() {
  const S = 2048;
  const tracksBand = (p, col, wide, alpha) => { const r = p.r; for (let x = -42; x < 42; x += 0.25) { const z0 = trackZ(x, 0) - wide, z1 = trackZ(x, 1) + wide; for (let z = z0; z < z1; z += 0.6) { const edge = Math.min(z - z0, z1 - z); p.stroke(toC(x + r.s() * 0.2), toC(z + r.s() * 0.2), r.s() * 0.4, r.r(10, 22), r.r(8, 16), jit(r.pick(col), r, 0.04), (edge < 0.8 ? 0.35 : 0.7) * alpha, 0.1, 0.6); } } };
  const ao = (p, rect, s = 1) => { const r = p.r; for (let i = 0; i < 260 * s; i++) { const side = r.i(0, 3), t = r.n(); let x, z; if (side === 0) { x = lerp(rect.x0, rect.x1, t); z = rect.z0; } else if (side === 1) { x = lerp(rect.x0, rect.x1, t); z = rect.z1; } else if (side === 2) { x = rect.x0; z = lerp(rect.z0, rect.z1, t); } else { x = rect.x1; z = lerp(rect.z0, rect.z1, t); } p.blot(toC(x + r.s() * 0.6), toC(z + r.s() * 0.6), r.r(10, 26), '#2e3020', 0.06); } };

  // ── Year 0: tended meadow, swept path, clean ballast ──
  const p0 = new Painter(S, S, 51, false).fill('#8e9b5c'); let r = p0.r;
  for (let i = 0; i < 260; i++) p0.blot(r.r(0, S), r.r(0, S), r.r(40, 160), jit(r.pick(['#a3a660', '#7e9468', '#6d7d45', '#98a56b', '#b2a965']), r, 0.04), r.r(0.18, 0.38), 0.5);
  for (let i = 0; i < 16000; i++) { const x = r.r(0, S), y = r.r(0, S); p0.stroke(x, y, -Math.PI / 2 + r.s() * 0.5, r.r(6, 15), r.r(1.5, 3.5), r.pick(['#b4b874', '#6f8048', '#5f7040', '#c2bb7a', '#8aa166']), r.r(0.25, 0.6), 0.2, 0.3); }
  for (let i = 0; i < 80; i++) { const x = r.r(0, S), y = r.r(S * 0.62, S); p0.stipple(x, y, r.r(14, 40), r.i(10, 30), r.pick(['#f0e6c8', '#e7c75a', '#d9a0a0', '#f5f0e0']), 0.85, 1, 2.4); }
  tracksBand(p0, ['#8f877a', '#a39a8a', '#7a7268', '#b0a593'], 2.5, 1);
  for (let x = -42; x < 42; x += 1.2) { const zc = (trackZ(x, 0) + trackZ(x, 1)) / 2; p0.stipple(toC(x), toC(zc), 100, 90, '#5c544a', 0.5, 0.8, 2.2); p0.stipple(toC(x), toC(zc), 100, 50, '#d8d0c0', 0.5, 0.8, 2); }
  for (let x = -42; x < 42; x += 0.5) for (const k of [0, 1]) p0.stroke(toC(x), toC(trackZ(x, k)), 0, 18, 22, '#5d5248', 0.18, 0, 0.6); // oil-dark centres
  paintPath(p0, LAYOUT.pathA, 2.1, ['#b08a5c', '#c39d69', '#9a7650', '#cfae7c']);
  paintPath(p0, LAYOUT.pathB, 1.7, ['#a98659', '#bf9a66', '#93714d']);
  paintPath(p0, LAYOUT.pathC, 1.5, ['#b08a5c', '#c4a06c', '#9a7650']);
  for (const rect of [{ x0: W.bx0, x1: W.bx1, z0: W.bz0, z1: W.bz1 }, W.plat, { x0: LAYOUT.shed.x - 2, x1: LAYOUT.shed.x + 2, z0: LAYOUT.shed.z - 1.6, z1: LAYOUT.shed.z + 1.6 }]) ao(p0, rect);
  for (let i = 0; i < 40; i++) p0.blot(toC(LAYOUT.oak.x + r.s() * 2), toC(LAYOUT.oak.z + r.s() * 2), r.r(20, 40), '#3a4428', 0.08);
  p0.grain(10, 0.3);

  // ── Year 100: forest floor, moss, leaf litter ──
  const p1 = new Painter(S, S, 52, false).fill('#55663a'); r = p1.r;
  for (let i = 0; i < 320; i++) p1.blot(r.r(0, S), r.r(0, S), r.r(40, 170), jit(r.pick(['#6f8a45', '#3e5232', '#7f8f48', '#4d6a44', '#5e6b3a', '#47605a']), r, 0.04), r.r(0.22, 0.45), 0.55);
  for (let i = 0; i < 1600; i++) p1.blot(r.r(0, S), r.r(0, S), r.r(6, 18), r.pick(['#8ea456', '#a2ad5f', '#4b6a3c']), r.r(0.2, 0.5), 0.6);
  for (let i = 0; i < 16000; i++) p1.stroke(r.r(0, S), r.r(0, S), -Math.PI / 2 + r.s() * 0.7, r.r(6, 18), r.r(1.5, 4), r.pick(['#8fa65c', '#3c5030', '#6b8248', '#a7ad66', '#2f4430']), r.r(0.25, 0.55), 0.25, 0.3);
  for (let i = 0; i < 9000; i++) { const x = r.r(0, S), y = r.r(0, S * 0.75); p1.stroke(x, y, r.n() * TAU, r.r(4, 9), r.r(2.5, 5), r.pick(['#c9a446', '#b0682f', '#8c4a2e', '#d6b25a', '#7a5a35']), r.r(0.35, 0.7), 0.1, 0.2); }
  for (let i = 0; i < 110; i++) p1.stipple(r.r(0, S), r.r(0, S), r.r(14, 40), r.i(10, 26), r.pick(['#f0e6c8', '#e7c75a', '#d9a0a0', '#b9c6e6']), 0.8, 1, 2.4);
  paintPath(p1, LAYOUT.pathA, 1.1, ['#7d6a48', '#6e5c3e'], 0.55);
  paintPath(p1, LAYOUT.pathC, 0.8, ['#7d6a48', '#6e5c3e'], 0.4);
  for (let x = -42; x < 42; x += 0.6) for (const k of [0, 1]) if (noise2(x * 0.2, k * 5) > 0.15) p1.stroke(toC(x), toC(trackZ(x, k)), 0, 22, 34, '#7b766a', 0.35, 0, 0.7);
  p1.grain(10, 0.3);

  // ── order of reclamation (0 = first to green, 1 = last) ──
  const po = new Painter(S, S, 53, false).fill('rgb(40,40,40)'); r = po.r;
  for (let i = 0; i < 200; i++) { const v = r.i(10, 90); po.blot(r.r(0, S), r.r(0, S), r.r(40, 140), `rgb(${v},${v},${v})`, 0.5, 0.6); }
  const gray = (v) => `rgb(${v},${v},${v})`;
  for (let x = -42; x < 42; x += 0.3) { const z0 = trackZ(x, 0) - 2.6, z1 = trackZ(x, 1) + 2.6; for (let z = z0; z < z1; z += 0.5) { const edge = Math.min(z - z0, z1 - z); const v = 70 + Math.min(edge, 2.5) * 40 + 30 * noise2(x * 0.3, z * 0.3); po.stroke(toC(x), toC(z), r.s() * 0.6, 20, 18, gray(clamp(v, 0, 210) | 0), 0.6, 0.2, 0.6); } }
  for (const pl of [LAYOUT.pathA, LAYOUT.pathB, LAYOUT.pathC]) { const pts = pathPoints(pl, 0.4); for (const q of pts) po.stroke(toC(q.x), toC(q.z), r.n() * TAU, 30, 40, gray(150 + r.i(-30, 60)), 0.5, 0.2, 0.5); }
  po.x.filter = 'blur(5px)'; po.x.drawImage(po.c, 0, 0); po.x.filter = 'none';
  for (let i = 0; i < 6000; i++) { const v = r.i(20, 220); po.stroke(r.r(0, S), r.r(0, S), r.n() * TAU, r.r(6, 20), r.r(2, 6), gray(v), 0.12, 0.3, 0.5); }

  const t0 = p0.tex(false), t1 = p1.tex(false), to = po.tex(false, false);
  for (const t of [t0, t1, to]) { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 8; }
  return { t0, t1, to };
}

const ISLAND = {};
function buildIsland() {
  const maps = buildGroundMaps();
  MAT.ground = paintMat({ map: maps.t0, map1: maps.t1, order: maps.to, ground: true, brush: 0.14, brushScale: 0.09 });
  // ── top surface (polar grid, denser near the rim) ──
  const RINGS = 80, SEG = 240, P = [], UV = [], I = [];
  for (let i = 0; i <= RINGS; i++) {
    const t = 1 - Math.pow(1 - i / RINGS, 1.25);
    for (let j = 0; j < SEG; j++) {
      const th = j / SEG * TAU, R = islandR(th) * t;
      const x = ISL.cx + Math.cos(th) * R, z = ISL.cz + Math.sin(th) * R;
      P.push(x, groundH(x, z), z); UV.push((x + 40) / 80, 1 - (z + 40) / 80);
    }
  }
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < SEG; j++) {
    const a = i * SEG + j, b = i * SEG + (j + 1) % SEG, c = a + SEG, d = b + SEG; I.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); g.computeVertexNormals();
  const top = new THREE.Mesh(g, MAT.ground); top.receiveShadow = true; scene.add(top); ISLAND.top = top;

  // ── cut-away soil skirt with an uneven underside ──
  const K = 9, SP = [], SUV = [], SI = []; let per = 0, prev = null;
  for (let j = 0; j <= SEG; j++) {
    const th = j / SEG * TAU, R = islandR(th), ex = ISL.cx + Math.cos(th) * R, ez = ISL.cz + Math.sin(th) * R;
    if (prev) per += Math.hypot(ex - prev[0], ez - prev[1]); prev = [ex, ez];
    const topY = groundH(ex, ez), botY = -5.2 + 1.6 * noise2(Math.cos(th) * 2.2 + 5, Math.sin(th) * 2.2) - 0.8 * Math.abs(Math.sin(th * 3.0));
    for (let k = 0; k <= K; k++) {
      const t = k / K, inset = 1 - 0.09 * Math.pow(t, 1.4) - 0.03 * t * noise2(th * 3, k);
      const y = lerp(topY, botY, Math.pow(t, 0.9)) + (k > 0 && k < K ? 0.12 * noise2(th * 9, k * 2) : 0);
      SP.push(ISL.cx + Math.cos(th) * R * inset, y, ISL.cz + Math.sin(th) * R * inset); SUV.push(per / 16, 1 - t);
    }
  }
  for (let j = 0; j < SEG; j++) for (let k = 0; k < K; k++) { const a = j * (K + 1) + k, b = a + K + 1; SI.push(a, b, a + 1, b, b + 1, a + 1); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(SP, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(SUV, 2)); sg.setIndex(SI); sg.computeVertexNormals();
  const skirt = new THREE.Mesh(sg, MAT.soil); skirt.receiveShadow = true; skirt.castShadow = true; scene.add(skirt);
  // underside cap
  const cap = new THREE.Mesh(new THREE.CircleGeometry(1, 64), paintMat({ color: '#4a3628', brush: 0.1 }));
  cap.rotation.x = Math.PI / 2; cap.scale.set(ISL.a * 0.88, ISL.b * 0.88, 1); cap.position.set(ISL.cx, -5.6, ISL.cz); scene.add(cap);
  // dangling roots and a few protruding stones under the rim
  const tb = new TubeBatch(), rr = new RNG(61);
  for (let i = 0; i < 46; i++) {
    const th = rr.n() * TAU, R = islandR(th) * rr.r(0.86, 0.95), x = ISL.cx + Math.cos(th) * R, z = ISL.cz + Math.sin(th) * R;
    const pts = [], L = rr.r(1.5, 4.5); let p = new V3(x, -3.5 + rr.s() * 1.2, z), d = new V3(Math.cos(th) * 0.3, -1, Math.sin(th) * 0.3).normalize();
    for (let k = 0; k < 9; k++) { pts.push(p.clone()); d.x += rr.s() * 0.25; d.z += rr.s() * 0.25; d.normalize(); p.addScaledVector(d, L / 8); }
    const r0 = rr.r(0.04, 0.12); tb.add(pts, { r: (s) => r0 * (1 - s * 0.85), seg: 5 });
  }
  const roots = new THREE.Mesh(tb.build(false), paintMat({ color: '#4b3a2c', brush: 0.1 })); scene.add(roots);
}

