// ════════════════════════════════════════════════════════════════════
//  THE RAILWAY — rails, sleepers, ballast, signal, wires and fences
// ════════════════════════════════════════════════════════════════════
const TL = [];                      // timeline-driven groups: {apply(year), phase}
const reg = (o, phase = Math.random()) => { o.phase = phase; TL.push(o); return o; };
const RAIL = {};

function trackRange(k) {
  let x0 = 0, x1 = 0;
  while (islandEdge(x1, trackZ(x1, k)) < 0.93) x1 += 0.1;
  while (islandEdge(x0, trackZ(x0, k)) < 0.93) x0 -= 0.1;
  return [x0, x1];
}
// sweep a 2D profile [[n,y],...] along a polyline in XZ with given heights
function sweepProfile(path, prof, uvLen = 2) {
  const P = [], N = [], T = [], I = []; let vc = 0;
  const frames = path.map((p, i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)]; const t = new V3().subVectors(b, a).normalize(); return { p, t, s: new V3(-t.z, 0, t.x).normalize() }; });
  let acc = 0; const lens = frames.map((f, i) => (i ? acc += f.p.distanceTo(frames[i - 1].p) : 0));
  for (let e = 0; e < prof.length; e++) {
    const a = prof[e], b = prof[(e + 1) % prof.length], en = [b[1] - a[1], -(b[0] - a[0])]; const el = Math.hypot(en[0], en[1]) || 1; en[0] /= el; en[1] /= el;
    for (let i = 0; i < frames.length; i++) {
      const f = frames[i];
      for (const q of [a, b]) { P.push(f.p.x + f.s.x * q[0], f.p.y + q[1], f.p.z + f.s.z * q[0]); N.push(f.s.x * en[0], en[1], f.s.z * en[0]); T.push(lens[i] / uvLen, e / prof.length); }
      if (i > 0) { const k = vc + (i - 1) * 2; I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
    vc += frames.length * 2;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I);
  return g;
}

function buildRailway() {
  const r = new RNG(101);
  // ── rails ──
  const s = 1.25, prof = [[-0.08, 0], [0.08, 0], [0.08, 0.022], [0.022, 0.045], [0.02, 0.13], [0.042, 0.142], [0.044, 0.185], [-0.044, 0.185], [-0.042, 0.142], [-0.02, 0.13], [-0.022, 0.045], [-0.08, 0.022]].map(([a, b]) => [a * s, b * s]);
  const railGeos = [];
  RAIL.ranges = [trackRange(0), trackRange(1)];
  for (const k of [0, 1]) {
    const [x0, x1] = RAIL.ranges[k];
    for (const side of [-1, 1]) {
      const path = [];
      for (let x = x0; x <= x1; x += 0.4) { const z = trackZ(x, k), dz = trackDZ(x), n = new V3(-dz, 0, 1).normalize(); const px = x + n.x * side * W.gauge / 2, pz = z + n.z * side * W.gauge / 2; path.push(new V3(px, groundH(x, z) + 0.13, pz)); }
      railGeos.push({ g: sweepProfile(path, prof) });
    }
  }
  const rails = new THREE.Mesh(mergeGeos(railGeos), MAT.rail); rails.castShadow = true; rails.receiveShadow = true; scene.add(rails);
  reg(new ObjPart(rails, [{ k: 'sink', y0: 30, y1: 100, d: 0.1, n: 5 }]), 0.1);

  // ── sleepers & chairs ──
  const sl = [], ch = [];
  for (const k of [0, 1]) {
    const [x0, x1] = RAIL.ranges[k];
    for (let x = x0 + 0.3; x < x1 - 0.2; x += 0.66 + r.s() * 0.04) {
      const z = trackZ(x, k), yaw = -Math.atan(trackDZ(x)) + r.s() * 0.03, y = groundH(x, z) + 0.03;
      const ev = [];
      const old = r.n();
      if (old < 0.45) ev.push({ k: 'pivot', y0: r.r(25, 60), y1: r.r(65, 95), piv: new V3(r.s() * 0.1, 0, r.pick([-1, 1]) * 1.1), axis: new V3(r.s(), r.s() * 0.3, r.s()).normalize(), ang: r.r(0.04, 0.16), n: 4 });
      ev.push({ k: 'sink', y0: r.r(30, 50), y1: 100, d: r.r(0.04, 0.14), n: 4 });
      sl.push(part(new V3(x, y, z), qe(r.s() * 0.02, yaw, r.s() * 0.02), new V3(r.r(0.95, 1.08), r.r(0.9, 1.1), r.r(0.96, 1.04)), ev, r.i(0, 999), { c: mixHex('#c8b8a0', '#8e7a66', r.n()).getHex() }));
      for (const side of [-1, 1]) ch.push(part(new V3(x - Math.sin(yaw) * side * 0.75, y + 0.1, z + Math.cos(yaw) * side * 0.75), qe(0, yaw, 0), new V3(1, 1, 1), [{ k: 'sink', y0: 30, y1: 100, d: 0.1, n: 5 }], 0));
    }
  }
  const sleepers = new PartSet(softBox(0.26, 0.15, 2.55, 0.035, 3, 0.012), MAT.woodDark, sl); scene.add(sleepers.mesh); reg(sleepers);
  const chairs = new PartSet(softBox(0.2, 0.09, 0.3, 0.025), MAT.iron, ch, { cast: false }); scene.add(chairs.mesh); reg(chairs);

  // ── ballast (three stone shapes, instanced) ──
  for (let v = 0; v < 3; v++) {
    const items = [];
    for (let i = 0; i < 1500; i++) {
      const x = r.r(-36, 36), zc = (trackZ(x, 0) + trackZ(x, 1)) / 2, z = zc + r.s() * (2.0 + 4.2 * Math.pow(r.n(), 1.8));
      if (islandEdge(x, z) > 0.94) continue;
      const sc = r.r(0.07, 0.15);
      items.push(part(new V3(x, groundH(x, z) + sc * 0.2, z), qe(r.s() * 0.4, r.n() * TAU, r.s() * 0.4), new V3(sc, sc, sc), null, 0, { c: r.pick(['#a39b8e', '#8f897f', '#b5ab98', '#7d766d', '#9e8f78', '#c2b8a5']) }));
    }
    const ps = new PartSet(rockGeo(200 + v, { detail: 0 }), MAT.ballast, items, { cast: false }); scene.add(ps.mesh);
  }

  // ── level crossing boards ──
  {
    const bd = [], x = LAYOUT.crossX;
    for (const k of [0, 1]) for (let j = -3; j <= 3; j++) {
      const z = trackZ(x, k) + j * 0.34; if (Math.abs(Math.abs(j * 0.34) - W.gauge / 2) < 0.12) continue;
      const ev = r.chance(0.6) ? [{ k: 'pivot', y0: r.r(25, 50), y1: r.r(60, 90), piv: new V3(1.5, 0, 0), axis: new V3(0, 0, 1), ang: r.r(-0.12, 0.12), n: 4 }, { k: 'sink', y0: 40, y1: 100, d: 0.08 }] : null;
      bd.push(part(new V3(x, groundH(x, z) + 0.18, z), qe(0, r.s() * 0.02, 0), new V3(1, 1, 1), ev, r.i(0, 99), { c: mixHex('#cbb9a0', '#9a8670', r.n()).getHex() }));
    }
    const ps = new PartSet(softBox(3.1, 0.08, 0.31, 0.02, 9, 0.01), MAT.wood, bd); scene.add(ps.mesh); reg(ps);
  }

  buildSignal(r);
  buildTelegraph(r);
  buildFence(r);
}

// semaphore signal: tapered square post, ladder, striped arm, spectacle lamps
function buildSignal(r) {
  const x = 21.5, z = trackZ(x, 1) + 2.3, y = groundH(x, z);
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = 0.05; scene.add(g);
  const post = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0.001, 0), new THREE.Vector2(0.2, 0), new THREE.Vector2(0.17, 0.5), new THREE.Vector2(0.11, 6.4), new THREE.Vector2(0.001, 6.45)], 4), MAT.cream);
  post.rotation.y = Math.PI / 4; post.castShadow = true; g.add(post);
  const fin = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0.001, 0), new THREE.Vector2(0.13, 0.02), new THREE.Vector2(0.16, 0.12), new THREE.Vector2(0.06, 0.24), new THREE.Vector2(0.07, 0.3), new THREE.Vector2(0.001, 0.62)], 8), MAT.ox);
  fin.position.y = 6.42; fin.castShadow = true; g.add(fin);
  // ladder
  const lad = [];
  for (const sx of [-0.2, 0.2]) lad.push({ g: softBox(0.04, 5.2, 0.04, 0.01), m: mtx(sx, 2.6, 0.32) });
  for (let i = 0; i < 16; i++) lad.push({ g: softBox(0.42, 0.03, 0.03, 0.01), m: mtx(0, 0.4 + i * 0.3, 0.32) });
  const ladder = new THREE.Mesh(mergeGeos(lad), MAT.iron); ladder.castShadow = true; g.add(ladder);
  reg(new ObjPart(ladder, [{ k: 'pivot', y0: 55, y1: 62, piv: new V3(0, 0, 0.32), axis: new V3(1, 0, 0), ang: 0.32, n: 5 }]), 0.3);
  // arm (with pivot at the post)
  const armShape = new THREE.Shape(); armShape.moveTo(0, -0.17); armShape.lineTo(1.6, -0.14); armShape.lineTo(1.6, 0.14); armShape.lineTo(0, 0.17); armShape.lineTo(-0.35, 0.22); armShape.lineTo(-0.35, -0.22); armShape.closePath();
  const armG = new THREE.Group(); armG.position.set(0.0, 5.55, 0.16); g.add(armG);
  const arm = new THREE.Mesh(new THREE.ExtrudeGeometry(armShape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1 }), MAT.ox); arm.castShadow = true; armG.add(arm);
  const stripe = new THREE.Mesh(softBox(0.14, 0.27, 0.075, 0.01), MAT.cream); stripe.position.set(1.25, 0, 0.03); armG.add(stripe);
  const spec = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 6, 14), MAT.iron); spec.position.set(-0.55, -0.05, 0.02); armG.add(spec);
  for (const [cx, c] of [[-0.55, '#c4473a'], [-0.92, '#4f8a6a']]) { const lens = new THREE.Mesh(new THREE.CircleGeometry(0.14, 16), paintMat({ color: c, emissive: c, brush: 0.05 })); lens.material.emissiveIntensity = 0.25; lens.position.set(cx, -0.05, 0.05); armG.add(lens); }
  const spec2 = spec.clone(); spec2.position.x = -0.92; armG.add(spec2);
  const sb = new THREE.Mesh(softBox(0.6, 0.06, 0.06, 0.01), MAT.iron); sb.position.set(-0.74, -0.05, 0.02); armG.add(sb);
  reg(new ObjPart(armG, [{ k: 'pivot', y0: 11, y1: 13, piv: new V3(), axis: new V3(0, 0, 1), ang: -0.75, n: 4 }, { k: 'pivot', y0: 38, y1: 40, piv: new V3(), axis: new V3(0, 0, 1), ang: -0.6, n: 4 }, { k: 'pivot', y0: 66, y1: 67.5, piv: new V3(), axis: new V3(1, 0, 0.3).normalize(), ang: 0.4, n: 3 }]), 0.4);
  // lamp case
  const lamp = new THREE.Group(); lamp.position.set(0.05, 5.5, -0.3); g.add(lamp);
  const lc = new THREE.Mesh(softBox(0.3, 0.38, 0.3, 0.04), MAT.iron); lamp.add(lc);
  const lch = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0.12, 0), new THREE.Vector2(0.08, 0.12), new THREE.Vector2(0.05, 0.22), new THREE.Vector2(0.08, 0.24), new THREE.Vector2(0.001, 0.3)], 8), MAT.iron); lch.position.y = 0.19; lamp.add(lch);
  lamp.traverse(o => { o.castShadow = true; });
  reg(new ObjPart(lamp, [{ k: 'pivot', y0: 33, y1: 33.6, piv: new V3(0, -0.2, 0.15), axis: new V3(1, 0, 0), ang: -0.5, n: 3 }, { k: 'move', y0: 33.6, y1: 34.4, d: new V3(0.2, -5.25, -0.4), n: 4 }]), 0.5);
  // counter-weight lever at the foot
  const lev = new THREE.Mesh(mergeGeos([{ g: softBox(0.9, 0.05, 0.05, 0.01), m: mtx(0.4, 0.8, 0.22) }, { g: softBox(0.2, 0.2, 0.12, 0.03), m: mtx(0.8, 0.8, 0.22) }]), MAT.iron); lev.castShadow = true; g.add(lev);
  // the whole signal leans with age
  reg(new ObjPart(g, [{ k: 'pivot', y0: 42, y1: 80, piv: new V3(), axis: new V3(1, 0, -0.4).normalize(), ang: 0.15, n: 6 }]), 0.6);
  RAIL.signal = g;
}

// telegraph poles with sagging, snapping wires
function buildTelegraph(r) {
  const poles = [], z0 = LAYOUT.fenceZ + 1.5;
  for (let x = -31; x < 34; x += 10.8) {
    const z = z0 + 0.0011 * x * x + r.s() * 0.3; if (islandEdge(x, z) > 0.9) continue;
    const g = new THREE.Group(); g.position.set(x, groundH(x, z) - 0.1, z); g.rotation.y = r.s() * 0.05; scene.add(g);
    const pole = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0.001, 0), new THREE.Vector2(0.19, 0), new THREE.Vector2(0.17, 2), new THREE.Vector2(0.13, 7.2), new THREE.Vector2(0.07, 7.4), new THREE.Vector2(0.001, 7.45)], 9), MAT.woodDark);
    pole.castShadow = true; g.add(pole);
    const ins = [];
    const parts = [];
    for (const [hy, w] of [[6.8, 1.7], [6.2, 1.3]]) {
      parts.push({ g: softBox(w, 0.13, 0.13, 0.025, r.i(0, 99), 0.01), m: mtx(0, hy, 0, 0, 0, r.s() * 0.02) });
      const n = w > 1.5 ? 4 : 2;
      for (let i = 0; i < n; i++) { const ix = (i / (n - 1) - 0.5) * (w - 0.2); ins.push(new V3(ix, hy + 0.24, 0)); }
    }
    const insG = new THREE.LatheGeometry([new THREE.Vector2(0.001, -0.07), new THREE.Vector2(0.06, -0.07), new THREE.Vector2(0.075, 0.02), new THREE.Vector2(0.045, 0.06), new THREE.Vector2(0.05, 0.1), new THREE.Vector2(0.001, 0.13)], 8);
    const arms = new THREE.Mesh(mergeGeos(parts), MAT.wood); arms.castShadow = true; g.add(arms);
    const insM = new THREE.Mesh(mergeGeos(ins.map(p => ({ g: insG, m: mtx(p.x, p.y - 0.12, p.z) }))), paintMat({ color: '#7fa6a0', brush: 0.1, moss: 0.5 })); g.add(insM);
    const lean = r.r(0.05, 0.16) * (r.chance(0.5) ? 1 : -1), ev = [{ k: 'pivot', y0: r.r(15, 30), y1: r.r(70, 95), piv: new V3(), axis: new V3(1, 0, r.s() * 0.5).normalize(), ang: lean, n: 6 }];
    const idx = poles.length;
    if (idx === 3) ev.push({ k: 'pivot', y0: 61, y1: 63.5, piv: new V3(), axis: new V3(1, 0, 0.2).normalize(), ang: 1.25, n: 6, ease: 2 });
    const op = reg(new ObjPart(g, ev), 0.15 + idx * 0.07);
    poles.push({ g, ins, op });
  }
  // wires rebuilt only when the poles' stop-motion state changes
  const wireMat = paintMat({ color: '#3a3530', brush: 0 });
  const wires = new THREE.Mesh(new THREE.BufferGeometry(), wireMat); scene.add(wires);
  const snaps = { 1: 31, 3: 61, 4: 47 };
  reg({
    last: -1, apply(y) {
      if (y === this.last) return; this.last = y;
      for (const p of poles) { p.op.apply(y); p.g.updateMatrixWorld(true); }
      const tb = new TubeBatch(), sag = 0.35 + 0.65 * smooth(10, 85, y), A = new V3(), Bv = new V3();
      for (let i = 0; i < poles.length - 1; i++) {
        const P0 = poles[i], P1 = poles[i + 1];
        for (let w = 0; w < 6; w++) {
          A.copy(P0.ins[w]).applyMatrix4(P0.g.matrixWorld); Bv.copy(P1.ins[w]).applyMatrix4(P1.g.matrixWorld);
          const snapped = snaps[i] !== undefined && y > snaps[i] + w * 0.6;
          const mk = (a, b, frac, drop) => { const pts = []; for (let k = 0; k <= 18; k++) { const t = k / 18; const p = new V3().lerpVectors(a, b, t * frac); p.y -= Math.sin(Math.PI * t) * sag * (1 + w * 0.05); if (drop) { const gy = groundH(p.x, p.z) + 0.04; p.y = lerp(p.y, gy, Math.pow(t, 1.6)); p.y = Math.max(p.y, gy); } pts.push(p); } return pts; };
          if (!snapped) tb.add(mk(A, Bv, 1, false), { r: () => 0.018, seg: 3 });
          else { tb.add(mk(A, Bv, 0.42, true), { r: () => 0.018, seg: 3 }); tb.add(mk(Bv, A, 0.38, true), { r: () => 0.018, seg: 3 }); }
        }
      }
      wires.geometry.dispose(); wires.geometry = tb.build(false);
    }
  }, 0.2);
}

// railway boundary fence along the meadow
function buildFence(r) {
  const posts = [], rails = [];
  const zf = (x) => LAYOUT.fenceZ + 0.0011 * x * x + 0.2 * noise2(x * 0.1, 3);
  const xs = []; for (let x = -15.2; x < 31; x += 2.4 + r.s() * 0.15) if (islandEdge(x, zf(x)) < 0.93) xs.push(x);
  xs.forEach((x, i) => {
    const z = zf(x), y = groundH(x, z);
    const lean = [{ k: 'pivot', y0: r.r(20, 45), y1: r.r(60, 98), piv: new V3(0, -0.6, 0), axis: new V3(r.s(), 0, r.s()).normalize(), ang: r.r(0.05, 0.3), n: 5 }];
    if (r.chance(0.18)) lean.push({ k: 'pivot', y0: r.r(55, 85), y1: 0, piv: new V3(0, -0.6, 0), axis: new V3(1, 0, 0), ang: 1.35, n: 4 }), lean[1].y1 = lean[1].y0 + 2;
    posts.push(part(new V3(x, y + 0.5, z), qe(r.s() * 0.03, r.n() * 0.3, r.s() * 0.03), new V3(1, r.r(0.9, 1.1), 1), lean, i, { c: mixHex('#c9b79c', '#8b7a66', r.n()).getHex() }));
    if (i < xs.length - 1) {
      const x2 = xs[i + 1], z2 = zf(x2), y2 = groundH(x2, z2), L = Math.hypot(x2 - x, z2 - z), yaw = -Math.atan2(z2 - z, x2 - x);
      for (const h of [0.45, 0.92]) {
        const mid = new V3((x + x2) / 2, (y + y2) / 2 + h, (z + z2) / 2), dropY = r.r(22, 60), ev = [];
        const pitch = Math.atan2(y2 - y, L);
        if (r.chance(0.75)) {
          ev.push({ k: 'pivot', y0: dropY, y1: dropY + 1.5, piv: new V3(-L / 2 * r.pick([1, -1]), 0, 0), axis: new V3(0, 0, 1), ang: (h + 0.02) / L * 1.6 * r.pick([1, -1]), n: 4 });
          if (r.chance(0.5)) { const rest = restAt(mid.x + r.s() * 0.4, mid.z + r.s() * 0.6, 0.05, r); ev.push({ k: 'fall', y0: dropY + r.r(6, 20), y1: 0, to: rest.to, toq: qe(0, yaw + r.s() * 0.2, 0), h: 0.15, n: 4 }); ev[1].y1 = ev[1].y0 + 1; }
        }
        rails.push(part(mid, qe(0, yaw, pitch), new V3(L / 2.4, 1, 1), ev, i * 3 + (h > 0.5 ? 1 : 0), { c: mixHex('#d8c8ae', '#9a8670', r.n()).getHex() }));
      }
    }
  });
  const ps = new PartSet(softBox(0.15, 1.3, 0.15, 0.03, 7, 0.012), MAT.wood, posts); scene.add(ps.mesh); reg(ps);
  const rs = new PartSet(softBox(2.5, 0.11, 0.06, 0.02, 8, 0.01), MAT.wood, rails); scene.add(rs.mesh); reg(rs);
}

