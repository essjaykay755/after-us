// ════════════════════════════════════════════════════════════════════
//  PLATFORM LIFE — canopy, benches, clock, signs, lamps and the shed
// ════════════════════════════════════════════════════════════════════
const PF = { trees: [new V3(-10.6, 0, -0.9), new V3(11.3, 0, 0.55)], cx0: -10, cx1: 1.6 };
const CAN = { hi: W.floorY + 3.3, lo: W.floorY + 2.72 };
function canopyY(z) { return lerp(CAN.hi, CAN.lo, (z - W.bz1) / (1.45 - W.bz1)); }

function buildPlatform() {
  const r = new RNG(401), P = W.plat;
  // ── retaining wall (bricks) facing the tracks, and the east end ──
  const pb = [], bq = new Q();
  const run = (ox, oz, dx, dz, L, q) => {
    for (let row = 0; row < 6; row++) {
      const v = -0.25 + row * BRICK.pv, off = (row % 2) * BRICK.pu / 2;
      for (let s = off - BRICK.pu; s < L; s += BRICK.pu) {
        const s0 = Math.max(0, s), s1 = Math.min(L, s + BRICK.w); if (s1 - s0 < 0.1) continue;
        const u = (s0 + s1) / 2, p = new V3(ox + dx * u, v, oz + dz * u);
        const ev = r.chance(0.04) ? [{ k: 'fall', y0: r.r(35, 95), y1: 0, ...restAt(p.x + dz * r.r(0.3, 0.9), p.z - dx * 0 + r.r(0.3, 0.9) * (dx ? 1 : 0), 0.06, r), h: 0.1, n: 4 }] : null;
        if (ev) ev[0].y1 = ev[0].y0 + 0.8;
        pb.push(part(p, q.clone().multiply(qe(0, r.s() * 0.01, r.s() * 0.01)), new V3((s1 - s0) / BRICK.w, 1, 1), ev, r.i(0, 9999), { c: row === 5 ? r.pick(['#5d4a4c', '#6a4f48']) : r.pick(BRICK_COLS), tile: r.i(0, 3) }));
      }
    }
  };
  run(P.x0, P.z1 - BRICK.d / 2, 1, 0, P.x1 - P.x0, new Q());
  run(P.x1 - BRICK.d / 2, P.z1, 0, -1, P.z1 - P.z0, new Q().setFromAxisAngle(new V3(0, 1, 0), Math.PI / 2));
  const bset = new PartSet(scaleUV(softBox(BRICK.w, BRICK.h, BRICK.d, 0.035, 2, 0.006), 0.5, 0.5), MAT.brick, pb, { atlas: true }); scene.add(bset.mesh); reg(bset, 0.11);
  const core = new THREE.Mesh(softBox(P.x1 - P.x0 - 0.1, 1.2, P.z1 - P.z0 - 0.2, 0.05), paintMat({ color: '#6b5c4a', moss: 0.8, brush: 0.2 })); core.position.set((P.x0 + P.x1) / 2, W.floorY - 0.65, (P.z0 + P.z1) / 2 - 0.05); core.receiveShadow = true; scene.add(core);
  // west ramp
  const ramp = new THREE.Mesh(softBox(3.3, 0.3, P.z1 - P.z0 - 0.2, 0.06, 3, 0.02), MAT.stone); ramp.position.set(P.x0 - 1.45, W.floorY / 2 - 0.05, (P.z0 + P.z1) / 2); ramp.rotation.z = Math.atan2(W.floorY - groundH(P.x0 - 3, 0), 3); ramp.receiveShadow = true; ramp.castShadow = true; scene.add(ramp);

  // ── coping stones & paving slabs that heave as roots push up ──
  const cope = [], slabs = [];
  const heave = (x, z, p, rr, seed) => {
    const ev = [];
    for (const t of PF.trees) { const d = Math.hypot(x - t.x, z - t.z); if (d < 2.6) { const dir = new V3(x - t.x, 0, z - t.z).normalize(); ev.push({ k: 'pivot', y0: (t === PF.trees[0] ? 30 : 38) + d * 4, y1: 92, piv: new V3(-dir.x * 0.4, -0.05, -dir.z * 0.4), axis: new V3(dir.z, 0, -dir.x), ang: -(1 - d / 2.6) * 0.42, n: 7 }); ev.push({ k: 'move', y0: 40 + d * 4, y1: 95, d: new V3(0, (1 - d / 2.6) * 0.25, 0), n: 5 }); } }
    if (!ev.length && rr.chance(0.5)) ev.push({ k: 'pivot', y0: rr.r(30, 60), y1: rr.r(70, 100), piv: new V3(rr.s() * 0.4, 0, rr.s() * 0.4), axis: new V3(rr.s(), 0, rr.s()).normalize(), ang: rr.r(0.02, 0.07), n: 4 });
    if (ev.length) ev.sort((a, b) => a.y0 - b.y0);
    return ev.length ? ev : null;
  };
  for (let x = P.x0 + 0.45; x < P.x1 - 0.2; x += 0.92) cope.push(part(new V3(x, W.floorY - 0.05, P.z1 - 0.28), qe(0, r.s() * 0.012, r.s() * 0.01), new V3(1, 1, 1), heave(x, P.z1 - 0.3, null, r), r.i(0, 99), { c: mixHex('#ddd4c0', '#b8ad96', r.n()).getHex() }));
  for (let z = P.z0 + 0.42; z < P.z1 - 0.7; z += 0.86) for (let x = P.x0 + 0.45; x < P.x1 - 0.2; x += 0.9) {
    if (x > W.bx0 && x < W.bx1 && z < W.bz1 + 0.1) continue;
    slabs.push(part(new V3(x + r.s() * 0.02, W.floorY - 0.03, z + r.s() * 0.02), qe(r.s() * 0.008, r.s() * 0.02, r.s() * 0.008), new V3(1, 1, 1), heave(x, z, null, r), r.i(0, 99), { c: mixHex('#cfc6b2', '#a59a86', r.n()).getHex() }));
  }
  const cs = new PartSet(softBox(0.9, 0.16, 0.72, 0.04, 3, 0.01), MAT.stone, cope); scene.add(cs.mesh); reg(cs, 0.12);
  const ss = new PartSet(softBox(0.86, 0.08, 0.82, 0.03, 4, 0.008), MAT.stone, slabs); scene.add(ss.mesh); reg(ss, 0.13);
  // white edge line, painted, fading
  const line = new THREE.Mesh(new THREE.PlaneGeometry(P.x1 - P.x0, 0.12), paintMat({ color: '#efe9da', fade: 1, moss: 1.2, brush: 0.4, mossBias: 0.2 })); line.rotation.x = -Math.PI / 2; line.position.set((P.x0 + P.x1) / 2, W.floorY + 0.035, P.z1 - 0.12); scene.add(line);
  reg(new ObjPart(line, [{ k: 'hide', y0: 58, y1: 999 }]), 0.12);

  buildCanopy(r);
  buildFurniture(r);
  buildShed(r);
}

function buildCanopy(r) {
  const x0 = PF.cx0, x1 = PF.cx1, zf = 1.45, L = Math.hypot(zf - W.bz1, CAN.hi - CAN.lo), ang = Math.atan2(CAN.hi - CAN.lo, zf - W.bz1);
  const qSlope = qe(ang, 0, 0); // tilt about x: front edge lower
  const zMid = (W.bz1 + zf) / 2, yMid = (CAN.hi + CAN.lo) / 2;
  // posts with lacy spandrel brackets
  const postX = [-9.7, -6.85, -4.0, -1.15, 1.3];
  const lathe = new THREE.LatheGeometry([new THREE.Vector2(0.001, 0), new THREE.Vector2(0.16, 0), new THREE.Vector2(0.16, 0.08), new THREE.Vector2(0.12, 0.12), new THREE.Vector2(0.12, 0.32), new THREE.Vector2(0.075, 0.42), new THREE.Vector2(0.068, 2.2), new THREE.Vector2(0.09, 2.26), new THREE.Vector2(0.075, 2.32), new THREE.Vector2(0.075, 2.5), new THREE.Vector2(0.15, 2.66), new THREE.Vector2(0.17, 2.7), new THREE.Vector2(0.001, 2.72)], 12);
  const br = new THREE.Shape(); br.moveTo(0, 0); br.lineTo(0.85, 0); br.quadraticCurveTo(0.12, -0.1, 0, -0.85); br.lineTo(0, 0);
  const hole = new THREE.Path(); hole.absarc(0.2, -0.2, 0.1, 0, TAU, true); br.holes.push(hole);
  const brG = new THREE.ExtrudeGeometry(br, { depth: 0.04, bevelEnabled: false, curveSegments: 8 }); brG.translate(0, 0, -0.02);
  postX.forEach((px, i) => {
    const g = new THREE.Group(); g.position.set(px, W.floorY, 1.08); scene.add(g);
    const m = new THREE.Mesh(mergeGeos([{ g: lathe }, { g: brG, m: mtx(0.06, 2.68, 0) }, { g: brG, m: mtx(-0.06, 2.68, 0, 0, Math.PI, 0) }]), MAT.sage); m.castShadow = true; g.add(m);
    const ev = [{ k: 'pivot', y0: r.r(38, 50), y1: r.r(80, 98), piv: new V3(), axis: new V3(r.s(), 0, 1).normalize(), ang: r.r(0.04, 0.12) * (r.chance(0.5) ? 1 : -1), n: 6 }];
    if (i === 1 || i === 3) { const fy = i === 1 ? 64 : 71; ev.push({ k: 'pivot', y0: fy, y1: fy + 2, piv: new V3(), axis: new V3(1, 0, r.s() * 0.3).normalize(), ang: 1.45, n: 6, ease: 2 }); }
    reg(new ObjPart(g, ev), 0.2 + i * 0.03); PF.posts = PF.posts || []; PF.posts.push(g);
  });
  // front beam (3 lengths)
  const beamSegs = [[x0, -5.4], [-5.4, -1.15], [-1.15, x1]], bm = [];
  beamSegs.forEach(([a, b], i) => {
    const cx = (a + b) / 2, len = b - a, fy = [56, 53, 58][i], end = i === 2 ? -1 : 1, rest = restAt(cx + r.s(), 1.0 + r.r(0, 1.5), 0.15, r);
    bm.push(part(new V3(cx, CAN.lo - 0.02, 1.2), new Q(), new V3(len / 4, 1, 1), [{ k: 'pivot', y0: fy - 4, y1: fy, piv: new V3(end * len / 2, 0, 0), axis: new V3(0, 0, 1), ang: end * 0.32, n: 4 }, { k: 'fall', y0: fy + 5, y1: fy + 6.2, to: rest.to, toq: qe(0, r.s() * 0.3, 0), h: 0.2, n: 5 }], i, { c: '#ffffff' }));
  });
  const beams = new PartSet(softBox(4, 0.3, 0.14, 0.03, 9, 0.01), MAT.cream, bm); scene.add(beams.mesh); reg(beams, 0.21);
  // joists & roof boards
  const js = [], bs = [];
  for (let x = x0 + 0.15; x <= x1; x += 0.95) {
    const fy = 52 + (x - x0) * 0.9 + r.r(0, 6), rest = restAt(x + r.s() * 0.4, zMid + r.s(), 0.1, r);
    js.push(part(new V3(x, yMid - 0.08, zMid), qSlope.clone(), new V3(1, 1, L / 3.9), [{ k: 'pivot', y0: fy, y1: fy + 1.5, piv: new V3(0, 0, -L / 2 + 0.1), axis: new V3(1, 0, 0), ang: 0.62, n: 5 }, { k: 'fall', y0: fy + r.r(8, 20), y1: 0, to: rest.to, toq: qe(0, r.s() * 0.3, 0), h: 0.1, n: 4 }], r.i(0, 99), { c: mixHex('#b59c7a', '#7f6a52', r.n()).getHex() }));
    js[js.length - 1].ev[1].y1 = js[js.length - 1].ev[1].y0 + 1;
  }
  for (let x = x0 + 0.16; x < x1 - 0.05; x += 0.315) {
    const fy = 25 + 30 * r.n() + (Math.abs(x + 4) < 3 ? -4 : 3), rest = restAt(x + r.s() * 0.6, zMid + r.s() * 1.8, 0.06 + r.n() * 0.15, r);
    const ev = [{ k: 'pivot', y0: fy - r.r(3, 8), y1: fy, piv: new V3(0, 0, -L / 2), axis: new V3(1, 0, 0), ang: -r.r(0.02, 0.08), n: 3 }, { k: 'fall', y0: fy, y1: fy + r.r(0.6, 1), to: rest.to, toq: rest.toq, h: 0.15, n: 5 }];
    if (r.chance(0.12)) ev.splice(1);
    bs.push(part(new V3(x, yMid + 0.03, zMid + 0.05), qSlope.clone().multiply(qe(0, r.s() * 0.01, r.s() * 0.02)), new V3(1, 1, 1), ev, r.i(0, 999), { c: mixHex('#c9c4b4', '#9a9a8c', r.n()).getHex() }));
  }
  const jset = new PartSet(softBox(0.09, 0.16, 3.9, 0.02, 3, 0.012), MAT.wood, js); scene.add(jset.mesh); reg(jset, 0.22);
  const bset = new PartSet(softBox(0.33, 0.035, L + 0.2, 0.012, 5, 0.008), MAT.wood, bs); scene.add(bset.mesh); reg(bset, 0.23);
  // dagger-board valance along the front and both ends
  const vs = new THREE.Shape(); vs.moveTo(-0.075, 0); vs.lineTo(0.075, 0); vs.lineTo(0.075, -0.36); vs.lineTo(0, -0.54); vs.lineTo(-0.075, -0.36); vs.lineTo(-0.075, 0);
  const vg = new THREE.ExtrudeGeometry(vs, { depth: 0.025, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1 });
  const val = [];
  const addVal = (p, q, seed) => {
    const fy = r.r(13, 52), rest = restAt(p.x + r.s() * 0.5, p.z + r.r(-0.4, 1.6), 0.03, r);
    const ev = [{ k: 'pivot', y0: fy - r.r(2, 6), y1: fy, piv: new V3(r.pick([-0.07, 0.07]), 0, 0), axis: new V3(0, 0, 1).applyQuaternion(q), ang: r.r(-0.4, 0.4), n: 3 }, { k: 'fall', y0: fy, y1: fy + r.r(0.4, 0.8), to: rest.to, toq: qe(-Math.PI / 2, r.n() * TAU, 0), h: 0.1, n: 5 }];
    if (r.chance(0.1)) ev.splice(1); // a few cling on
    val.push(part(p, q.clone(), new V3(1, 1, 1), ev, seed, { c: '#ffffff' }));
  };
  for (let x = x0 + 0.08; x < x1; x += 0.155) addVal(new V3(x, CAN.lo - 0.12, 1.53), new Q(), val.length);
  for (const ex of [x0 - 0.02, x1 + 0.02]) for (let z = W.bz1 + 0.12; z < 1.5; z += 0.155) addVal(new V3(ex, canopyY(z) - 0.08, z), qe(0, Math.PI / 2, 0), val.length);
  const vset = new PartSet(vg, MAT.cream, val); scene.add(vset.mesh); reg(vset, 0.24);
  // hanging "Waiting room" bracket lamp & name sign handled in furniture
}

function bench(x, z, r, seed) {
  const g = new THREE.Group(); g.position.set(x, W.floorY, z); scene.add(g);
  const es = new THREE.Shape();
  es.moveTo(-0.28, 0); es.quadraticCurveTo(-0.24, 0.2, -0.3, 0.42); es.lineTo(0.22, 0.46); es.quadraticCurveTo(0.26, 0.7, 0.36, 0.92); es.quadraticCurveTo(0.44, 1.0, 0.38, 1.04);
  es.quadraticCurveTo(0.3, 0.96, 0.29, 0.86); es.quadraticCurveTo(0.24, 0.6, 0.27, 0.4); es.quadraticCurveTo(0.32, 0.2, 0.3, 0); es.lineTo(0.22, 0); es.quadraticCurveTo(0.2, 0.25, 0.16, 0.38);
  es.lineTo(-0.18, 0.36); es.quadraticCurveTo(-0.17, 0.15, -0.2, 0); es.lineTo(-0.28, 0);
  const eg = new THREE.ExtrudeGeometry(es, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 1, curveSegments: 6 }); eg.rotateY(-Math.PI / 2); eg.translate(0.025, 0, 0);
  // ends face along z (seat front toward +z)
  const ends = [];
  for (const sx of [-0.8, 0.8]) { const m = new THREE.Mesh(eg, MAT.iron); m.position.set(sx, 0, 0); m.rotation.y = Math.PI; m.castShadow = true; g.add(m); ends.push(m); }
  const slats = [];
  for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(softBox(1.85, 0.045, 0.12, 0.015, seed + i, 0.008), MAT.ox); m.position.set(0, 0.47, 0.18 - i * 0.15); m.castShadow = true; g.add(m); slats.push(m); }
  for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(softBox(1.85, 0.12, 0.04, 0.015, seed + 5 + i, 0.008), MAT.ox); m.position.set(0, 0.68 + i * 0.18, -0.29 - i * 0.04); m.rotation.x = -0.32; m.castShadow = true; g.add(m); slats.push(m); }
  slats.forEach((m, i) => {
    const fy = r.r(30, 62), tx = r.s() * 0.8, tz = r.r(-0.3, 0.8);
    const ev = [{ k: 'pivot', y0: fy - r.r(4, 10), y1: fy, piv: new V3(r.pick([-0.9, 0.9]), 0, 0), axis: new V3(0, 0, 1), ang: r.r(-0.3, 0.3), n: 3 }, { k: 'fall', y0: fy, y1: fy + 0.8, to: new V3(tx, 0.03 + i * 0.02, tz), toq: qe(0, r.s() * 0.6, 0), h: 0.1, n: 4 }];
    reg(new ObjPart(m, ev), 0.3 + i * 0.02);
  });
  reg(new ObjPart(ends[0], [{ k: 'pivot', y0: 52, y1: 70, piv: new V3(0, 0, 0), axis: new V3(0, 0, 1), ang: 0.25, n: 4 }, { k: 'pivot', y0: 74, y1: 75.5, piv: new V3(0, 0, 0), axis: new V3(0, 0, 1), ang: 1.2, n: 4 }]), 0.35);
  reg(new ObjPart(ends[1], [{ k: 'pivot', y0: 60, y1: 85, piv: new V3(0, 0, 0), axis: new V3(1, 0, 0), ang: 0.12, n: 4 }]), 0.36);
  return g;
}

function buildFurniture(r) {
  bench(-7.6, -1.45, r, 11); bench(10.3, -1.55, r, 21); bench(-2.4, -1.45, r, 31);
  // ── platform clock: lathe post, two faces, hands that stop ──
  {
    const g = new THREE.Group(); g.position.set(7.7, W.floorY, 0.25); scene.add(g); PF.clock = g;
    const post = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0.001, 0), new THREE.Vector2(0.26, 0), new THREE.Vector2(0.26, 0.1), new THREE.Vector2(0.2, 0.14), new THREE.Vector2(0.2, 0.3), new THREE.Vector2(0.13, 0.36), new THREE.Vector2(0.1, 0.5), new THREE.Vector2(0.075, 0.6), new THREE.Vector2(0.07, 2.4), new THREE.Vector2(0.1, 2.45), new THREE.Vector2(0.08, 2.52), new THREE.Vector2(0.14, 2.7), new THREE.Vector2(0.001, 2.74)], 14), MAT.sage);
    post.castShadow = true; g.add(post);
    const head = new THREE.Group(); head.position.y = 3.18; g.add(head);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.22, 28), MAT.iron); drum.rotation.x = Math.PI / 2; drum.castShadow = true; head.add(drum);
    const hands = [];
    for (const sd of [1, -1]) {
      const face = new THREE.Mesh(new THREE.CircleGeometry(0.385, 28), MAT.clock); face.position.z = sd * 0.112; if (sd < 0) face.rotation.y = Math.PI; head.add(face);
      const bez = new THREE.Mesh(new THREE.TorusGeometry(0.405, 0.035, 6, 28), paintMat({ color: '#b58c4a', brush: 0.1, fade: 0.6, moss: 0.4 })); bez.position.z = sd * 0.115; head.add(bez);
      const mk = (len, wid, z, mat) => { const gg = softBox(wid, len, 0.012, 0.004); gg.translate(0, len / 2 - 0.04, 0); const m = new THREE.Mesh(gg, mat); m.position.z = sd * z; head.add(m); return m; };
      hands.push({ sd, h: mk(0.2, 0.035, 0.125, MAT.ink), m: mk(0.3, 0.025, 0.132, MAT.ink), s: mk(0.32, 0.008, 0.138, paintMat({ color: '#8d3a2c', brush: 0 })) });
    }
    const fin = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0.001, 0), new THREE.Vector2(0.06, 0), new THREE.Vector2(0.08, 0.08), new THREE.Vector2(0.001, 0.3)], 8), paintMat({ color: '#b58c4a', brush: 0.1 })); fin.position.y = 0.44; head.add(fin);
    PF.hands = hands;
    reg(new ObjPart(g, [{ k: 'pivot', y0: 55, y1: 90, piv: new V3(), axis: new V3(1, 0, 0.6).normalize(), ang: 0.06, n: 5 }]), 0.4);
  }
  // ── station name board on two posts ──
  {
    const x = -12.4, z = 1.05, g = new THREE.Group(); g.position.set(x, W.floorY, z); scene.add(g);
    const pl = new THREE.LatheGeometry([new THREE.Vector2(0.001, 0), new THREE.Vector2(0.08, 0), new THREE.Vector2(0.06, 0.1), new THREE.Vector2(0.055, 2.3), new THREE.Vector2(0.08, 2.36), new THREE.Vector2(0.001, 2.5)], 8);
    for (const px of [-1.35, 1.35]) { const m = new THREE.Mesh(pl, MAT.sage); m.position.x = px; m.castShadow = true; g.add(m); }
    const board = new THREE.Mesh(softBox(3.0, 0.62, 0.06, 0.02), MAT.sign); board.position.set(0, 1.9, 0); board.castShadow = true; g.add(board);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.62), MAT.sage); back.position.set(0, 1.9, -0.035); back.rotation.y = Math.PI; g.add(back);
    for (const b of [board, back]) reg(new ObjPart(b, [{ k: 'pivot', y0: 33, y1: 35.5, piv: new V3(1.4, 0.25, 0), axis: new V3(0, 0, 1), ang: b === back ? -0.85 : 0.85, n: 4 }, { k: 'pivot', y0: 61, y1: 62, piv: new V3(1.4, 0.25, 0), axis: new V3(0, 0, 1), ang: b === back ? -0.5 : 0.5, n: 3 }, { k: 'move', y0: 62, y1: 63, d: new V3(-0.2, -1.05, 0.2), n: 3 }]), 0.45);
  }
  // ── platform lamps ──
  for (const [x, z, s] of [[-13.6, 1.15, 1], [12.9, 1.15, 2], [-5.3, -11.6, 3]]) {
    const y0 = z < -5 ? groundH(x, z) : W.floorY, g = new THREE.Group(); g.position.set(x, y0, z); scene.add(g);
    const post = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0.001, 0), new THREE.Vector2(0.15, 0), new THREE.Vector2(0.13, 0.15), new THREE.Vector2(0.09, 0.3), new THREE.Vector2(0.055, 0.5), new THREE.Vector2(0.045, 2.6), new THREE.Vector2(0.07, 2.66), new THREE.Vector2(0.001, 2.7)], 10), MAT.sage);
    post.castShadow = true; g.add(post);
    const bar = new THREE.Mesh(softBox(0.6, 0.04, 0.04, 0.01), MAT.sage); bar.position.y = 2.45; g.add(bar);
    const lan = new THREE.Group(); lan.position.y = 2.7; g.add(lan);
    const fr = []; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) fr.push({ g: softBox(0.03, 0.42, 0.03, 0.006), m: mtx(a * 0.17, 0.21, b * 0.17) });
    fr.push({ g: softBox(0.4, 0.04, 0.4, 0.01), m: mtx(0, 0, 0) });
    const frame = new THREE.Mesh(mergeGeos(fr), MAT.ink); lan.add(frame);
    const roof = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0.32, 0), new THREE.Vector2(0.001, 0.26)], 4), MAT.ink); roof.rotation.y = Math.PI / 4; roof.position.y = 0.42; lan.add(roof);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), MAT.ink); knob.position.y = 0.72; lan.add(knob);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.32), paintMat({ color: '#e9dcae', emissive: '#6b5a2e', transparent: true, opacity: 0.75, brush: 0.05 })); glass.position.y = 0.21; lan.add(glass);
    lan.traverse(o => o.castShadow = true);
    reg(new ObjPart(glass, [{ k: 'hide', y0: 16 + s * 4, y1: 999 }]), 0.5);
    const rest = new V3(r.r(0.5, 1.2), -y0 + groundH(x + 1, z + 1) - 2.55 + 0.25, r.r(0.3, 1));
    reg(new ObjPart(lan, [{ k: 'pivot', y0: 30 + s * 4, y1: 34 + s * 4, piv: new V3(0, 0, 0), axis: new V3(1, 0, 0), ang: 0.4, n: 3 }, { k: 'fall', y0: 40 + s * 6, y1: 41 + s * 6, to: new V3(r.r(0.4, 1.0), 0.18, r.r(0.3, 0.9)), toq: qe(1.2, 0.5, 0.3), h: 0.2, n: 5 }]), 0.5);
    reg(new ObjPart(g, [{ k: 'pivot', y0: 35, y1: 90, piv: new V3(), axis: new V3(r.s(), 0, r.s()).normalize(), ang: r.r(0.06, 0.2), n: 6 }]), 0.51);
  }
  // ── milk churns & trolley-ish crate near the east bench ──
  {
    const churn = new THREE.LatheGeometry([new THREE.Vector2(0.001, 0), new THREE.Vector2(0.2, 0), new THREE.Vector2(0.21, 0.05), new THREE.Vector2(0.2, 0.45), new THREE.Vector2(0.12, 0.6), new THREE.Vector2(0.09, 0.66), new THREE.Vector2(0.11, 0.7), new THREE.Vector2(0.11, 0.76), new THREE.Vector2(0.001, 0.78)], 14);
    const cm = paintMat({ color: '#a9aea5', map: TEX.rust, rust: 0.3, steel: '#b9bdb5', moss: 0.6, brush: 0.15 });
    [[12.3, -1.2, 0], [12.75, -0.85, 1], [12.15, -0.6, 2]].forEach(([x, z, i]) => {
      const m = new THREE.Mesh(churn, cm); m.position.set(x, W.floorY, z); m.castShadow = true; scene.add(m);
      if (i !== 1) reg(new ObjPart(m, [{ k: 'pivot', y0: 22 + i * 9, y1: 23 + i * 9, piv: new V3(0.18, 0, 0), axis: new V3(r.s() * 0.4, 0, -1).normalize(), ang: 1.5, n: 4 }, { k: 'sink', y0: 40, y1: 100, d: 0.08 }]), 0.55);
    });
  }
}

// ── maintenance shed: clinker weatherboards, corrugated roof ──
function buildShed(r) {
  const S = LAYOUT.shed, rq = qe(0, S.rot, 0), w = S.w, d = S.d, H = 2.3, rise = 0.85;
  const gy = groundH(S.x, S.z) - 0.02;
  const toW = (x, y, z) => new V3(x, y, z).applyQuaternion(rq).add(new V3(S.x, gy, S.z));
  const boards = [], posts = [];
  // walls: [origin local, dir local, length, outward normal local, lean]
  const walls = [
    { o: [-w / 2, -d / 2 - 0.0], d: [1, 0], L: w, n: [0, -1], lean: null, id: 'back' },
    { o: [w / 2, d / 2], d: [-1, 0], L: w, n: [0, 1], lean: { y0: 50, y1: 58, ang: 0.34 }, id: 'front' },
    { o: [w / 2, -d / 2], d: [0, 1], L: d, n: [1, 0], lean: { y0: 47, y1: 50, ang: 1.45 }, id: 'east', gable: true },
    { o: [-w / 2, d / 2], d: [0, -1], L: d, n: [-1, 0], lean: { y0: 70, y1: 90, ang: 0.12 }, id: 'west', gable: true },
  ];
  for (const wl of walls) {
    const dW = new V3(wl.d[0], 0, wl.d[1]).applyQuaternion(rq), nW = new V3(wl.n[0], 0, wl.n[1]).applyQuaternion(rq);
    const q = new Q().setFromRotationMatrix(new M4().makeBasis(dW, new V3(0, 1, 0), nW));
    const base = toW(wl.o[0], 0, wl.o[1]);
    const rows = Math.ceil((H + (wl.gable ? rise : 0)) / 0.19);
    for (let k = 0; k < rows; k++) {
      const y = 0.12 + k * 0.19;
      let a = 0, b = wl.L;
      if (y > H) { const f = 1 - (y - H) / rise; if (f <= 0.08) break; a = wl.L / 2 * (1 - f); b = wl.L - a; }
      const segs = wl.id === 'front' && y < 1.95 ? [[a, 1.4], [2.4, b]] : [[a, b]];
      for (const [s0, s1] of segs) {
        if (s1 - s0 < 0.15) continue;
        const u = (s0 + s1) / 2, p = base.clone().addScaledVector(dW, u).addScaledVector(nW, 0.04).setY(gy + y);
        const ev = [];
        if (wl.lean) { const pivW = base.clone().addScaledVector(dW, u).setY(gy); const pivL = pivW.sub(p).applyQuaternion(q.clone().invert()); ev.push({ k: 'pivot', y0: wl.lean.y0, y1: wl.lean.y1, piv: pivL, axis: dW.clone(), ang: wl.lean.ang, n: 5, seed: 1 }); }
        const fy = r.r(52, 140);
        if (fy < 100) { const rest = restAt(p.x + nW.x * r.r(0.4, 1.4), p.z + nW.z * r.r(0.4, 1.4), 0.04, r); ev.push({ k: 'fall', y0: fy, y1: fy + 0.8, to: rest.to, toq: qe(0, Math.atan2(-dW.z, dW.x) + r.s() * 0.4, 0), h: 0.2, n: 4 }); }
        boards.push(part(p, q.clone().multiply(qe(-0.09, 0, 0)), new V3((s1 - s0) / 3.8, 1, 1), ev.length ? ev : null, wl.lean ? 7 : r.i(0, 99), { c: mixHex('#d3c3a6', '#9e8a70', r.n()).getHex() }));
      }
    }
  }
  const bset = new PartSet(softBox(3.8, 0.21, 0.035, 0.01, 12, 0.008), MAT.wood, boards); scene.add(bset.mesh); reg(bset, 0.25);
  for (const [x, z] of [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]]) {
    const p = toW(x, H / 2, z), lean = x > 0 ? [{ k: 'pivot', y0: 47, y1: 52, piv: new V3(0, -H / 2, 0), axis: new V3(0, 0, 1).applyQuaternion(rq), ang: -0.9, n: 5 }] : null;
    posts.push(part(p, rq.clone(), new V3(1, 1, 1), lean, 3, { c: '#a8916f' }));
  }
  const pset = new PartSet(softBox(0.13, H, 0.13, 0.02), MAT.woodDark, posts); scene.add(pset.mesh); reg(pset, 0.25);
  // door & window
  const door = new THREE.Mesh(mergeGeos([{ g: softBox(0.95, 1.85, 0.05, 0.02) }, { g: softBox(0.08, 1.9, 0.04, 0.01), m: mtx(0, 0, 0.04, 0, 0, 0.52) }, { g: softBox(0.9, 0.1, 0.04, 0.01), m: mtx(0, 0.7, 0.04) }, { g: softBox(0.9, 0.1, 0.04, 0.01), m: mtx(0, -0.7, 0.04) }]), MAT.ox);
  door.position.copy(toW(-0.4, 0.98, d / 2 + 0.06)); door.quaternion.copy(rq); door.castShadow = true; scene.add(door);
  const dr = restAt(S.x - 0.6, S.z + d / 2 + 1.2, 0.04, r);
  reg(new ObjPart(door, [{ k: 'pivot', y0: 14, y1: 18, piv: new V3(-0.47, 0, 0), axis: new V3(0, 1, 0), ang: -0.7, n: 4 }, { k: 'pivot', y0: 30, y1: 32, piv: new V3(-0.47, 0.9, 0), axis: new V3(0, 0, 1).applyQuaternion(rq), ang: -0.2, n: 3 }, { k: 'fall', y0: 49, y1: 50, to: dr.to, toq: qe(-Math.PI / 2, S.rot + 0.4, 0), h: 0.2, n: 4 }]), 0.26);
  // corrugated iron roof
  const cg = new THREE.PlaneGeometry(1.06, 1, 18, 1); { const p = cg.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.03 * Math.sin(p.getX(i) / 1.06 * TAU * 6)); cg.rotateX(-Math.PI / 2); cg.computeVertexNormals(); }
  const corr = paintMat({ map: TEX.rust, side: THREE.DoubleSide, moss: 0.7, brush: 0.2 });
  const sheets = [], sl = Math.hypot(d / 2 + 0.3, rise + 0.1), pitch = Math.atan2(rise + 0.1, d / 2 + 0.3);
  for (const side of [1, -1]) for (let i = 0; i < 4; i++) {
    const x = -w / 2 - 0.15 + (i + 0.5) * 1.02, zc = side * (d / 2 + 0.3) / 2, yc = H + rise - (rise + 0.1) / 2 + 0.06;
    const p = toW(x, yc, zc), q = rq.clone().multiply(qe(side * pitch, 0, 0));
    const east = x > 0, ev = [];
    if (side > 0 && i === 2) { const rest = restAt(S.x + 2.4, S.z + 3.6, 0.08, r); ev.push({ k: 'move', y0: 26, y1: 31, d: new V3(0, -0.25, 0.5).applyQuaternion(rq), n: 4 }, { k: 'fall', y0: 36, y1: 37.2, to: rest.to, toq: qe(0.15, 0.9, 0.1), h: 1.0, n: 6 }); }
    else if (east) { const rest = restAt(S.x + r.r(0.4, 1.6), S.z + side * r.r(0.2, 1.2), 0.12 + r.n() * 0.2, r); ev.push({ k: 'pivot', y0: 46.5, y1: 48.5, piv: new V3(0, 0, -side * sl / 2).applyQuaternion(new Q()), axis: new V3(0, 0, 1).applyQuaternion(rq), ang: -0.35, n: 4 }, { k: 'fall', y0: 49, y1: 50, to: rest.to, toq: qe(r.s() * 0.3, S.rot + r.s() * 0.3, r.s() * 0.3), h: 0.2, n: 5 }); }
    else { ev.push({ k: 'pivot', y0: r.r(70, 80), y1: r.r(85, 99), piv: new V3(0, 0, side * sl / 2), axis: new V3(1, 0, 0).applyQuaternion(rq), ang: side * 0.25, n: 4 }); }
    sheets.push(part(p, q, new V3(1, 1, sl + 0.1), ev, i + side * 10, { c: r.pick(['#ffffff', '#e8e0d8', '#d8ccc0']) }));
  }
  const sset = new PartSet(cg, corr, sheets); scene.add(sset.mesh); reg(sset, 0.27);
  // barrels by the shed
  const barrel = new THREE.LatheGeometry(Array.from({ length: 9 }, (_, i) => { const t = i / 8; return new THREE.Vector2(i === 0 || i === 8 ? 0.001 : 0.27 + 0.05 * Math.sin(Math.PI * t), t * 0.85); }), 16);
  [[S.x - 2.6, S.z + 1.0], [S.x - 2.15, S.z + 1.6]].forEach(([x, z], i) => {
    const m = new THREE.Mesh(mergeGeos([{ g: barrel }, { g: new THREE.TorusGeometry(0.31, 0.015, 4, 20), m: mtx(0, 0.2, 0, Math.PI / 2) }, { g: new THREE.TorusGeometry(0.31, 0.015, 4, 20), m: mtx(0, 0.65, 0, Math.PI / 2) }]), MAT.woodDark);
    m.position.set(x, groundH(x, z), z); m.castShadow = true; scene.add(m);
    if (i === 1) reg(new ObjPart(m, [{ k: 'pivot', y0: 38, y1: 39, piv: new V3(0.3, 0, 0), axis: new V3(0.3, 0, -1).normalize(), ang: 1.45, n: 4 }, { k: 'sink', y0: 45, y1: 100, d: 0.1 }]), 0.28);
    else reg(new ObjPart(m, [{ k: 'sink', y0: 40, y1: 100, d: 0.12, n: 4 }]), 0.28);
  });
}

