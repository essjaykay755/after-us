// ════════════════════════════════════════════════════════════════════
//  THE STATION — laid brick by brick, so it can come apart brick by brick
// ════════════════════════════════════════════════════════════════════
const ST = { T: 0.38, rise: 2.38, walls: [] };
ST.pitch = Math.atan(ST.rise / 3.05);
ST.ridgeY = W.wallTop + ST.rise; ST.midZ = (W.bz0 + W.bz1) / 2;
const BRICK = { w: 0.42, h: 0.168, d: 0.24, pu: 0.436, pv: 0.182 };
const BRICK_COLS = ['#b65a3c', '#a84f36', '#c06844', '#9a4a34', '#b86246', '#8e4632', '#c47a50', '#b0563a', '#a25a40'];
const CREAM_COLS = ['#e7d4ae', '#d9c49c', '#ecdcbc', '#d4bc92'];

function makeWall(id, o, d, L, gable, openings, decay) {
  const n = new V3().crossVectors(d, new V3(0, 1, 0)).normalize();
  const w = { id, o, d, n, L, gable, openings, decay, q: new Q().setFromRotationMatrix(new M4().makeBasis(d, new V3(0, 1, 0), n)) };
  w.top = (u) => gable ? 4.05 + ST.rise * clamp(1 - Math.abs(u - L / 2) / (L / 2 + ST.T)) : 4.05;
  w.pos = (u, v, nn = 0) => new V3().copy(o).addScaledVector(d, u).addScaledVector(n, nn).setY(W.floorY + v);
  // ruin profile: final remaining height & timing along the wall
  w.floorH = (u) => decay.floor(u) + 0.45 * noise2(u * 0.9 + id * 13, 2.5);
  w.fallYear = (u, v, r) => {
    const top = w.top(u), fh = w.floorH(u); if (v < fh) return 999;
    const t0 = decay.t0 + 6 * noise2(u * 0.4, id * 7), t1 = decay.t1 + 4 * noise2(u * 0.3 + 5, id);
    return t0 + clamp((top - v) / Math.max(0.3, top - fh)) * (t1 - t0) + r.s() * 2.2;
  };
  // blocked u-intervals for a brick row [v0,v1]
  w.blocked = (v0, v1, pad = 0) => {
    const out = [];
    for (const op of openings) {
      const r = (op.u1 - op.u0) / 2, cu = (op.u0 + op.u1) / 2, vc = op.round ? (op.v0 + op.v1) / 2 : op.v1 - r, ring = op.ring ?? 0.22;
      if (op.round) { const R = r + ring; const dv = Math.max(0, Math.min(Math.abs(v0 - vc), Math.abs(v1 - vc)) * ((v0 < vc && v1 > vc) ? 0 : 1)); if (dv < R) { const hw = Math.sqrt(R * R - dv * dv) - pad; out.push([cu - hw, cu + hw]); } continue; }
      if (v1 > op.v0 - (op.sill ? 0.2 : 0) && v0 < vc) out.push([op.u0 - (v0 < op.v0 ? 0.14 : 0), op.u1 + (v0 < op.v0 ? 0.14 : 0)]);
      else if (v1 > vc - 0.01) { const R = r + ring; const dv = Math.max(0, v0 - vc); if (dv < R) { const hw = Math.sqrt(R * R - dv * dv) - pad; out.push([cu - hw, cu + hw]); } }
    }
    return out;
  };
  ST.walls.push(w); return w;
}
function freeIntervals(a, b, blocks) {
  let iv = [[a, b]];
  for (const [c, d] of blocks) { const nx = []; for (const [x, y] of iv) { if (d <= x || c >= y) nx.push([x, y]); else { if (c > x) nx.push([x, c]); if (d < y) nx.push([d, y]); } } iv = nx; }
  return iv;
}
// arched opening outline (for frames, panes)
function archShape(w, h, r = w / 2, inset = 0) {
  const s = new THREE.Shape(), hw = w / 2 - inset, rr = r - inset, vc = h - r;
  s.moveTo(-hw, inset); s.lineTo(hw, inset); s.lineTo(hw, vc); s.absarc(0, vc, rr, 0, Math.PI, false); s.lineTo(-hw, inset); return s;
}
function tileShell() {
  const w = 0.3, l = 0.44, nx = 8, nz = 2, P = [], N = [], T = [], I = [];
  for (const side of [1, -1]) {
    const base = P.length / 3;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const u = i / nx, x = (u - 0.5) * w, y = 0.028 * Math.cos((u - 0.5) * Math.PI) + (side < 0 ? -0.022 : 0), z = (j / nz - 0.5) * l;
      P.push(x, y, z); N.push(-Math.sin((u - 0.5) * Math.PI) * 0.3 * side, side, 0); T.push(u, j / nz);
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = base + j * (nx + 1) + i, b = a + nx + 1; if (side > 0) I.push(a, b, a + 1, a + 1, b, b + 1); else I.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  // lower lip
  const base = P.length / 3;
  for (let i = 0; i <= nx; i++) { const u = i / nx, x = (u - 0.5) * w, y = 0.028 * Math.cos((u - 0.5) * Math.PI); P.push(x, y, l / 2, x, y - 0.022, l / 2); N.push(0, 0, 1, 0, 0, 1); T.push(u, 1, u, 0.95); }
  for (let i = 0; i < nx; i++) { const a = base + i * 2; I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals();
  return g;
}
function insideFloor(x, z, m = 0.35) { return { x: clamp(x, W.bx0 + ST.T + m, W.bx1 - ST.T - m), z: clamp(z, W.bz0 + ST.T + m, W.bz1 - ST.T - m) }; }

function buildStation() {
  const r = new RNG(301), T = ST.T, depth = W.bz1 - W.bz0, SL = depth - 2 * T;
  const win = (u0, v0 = 0.95, w = 1.08, h = 2.0) => ({ u0, u1: u0 + w, v0, v1: v0 + h, sill: true });
  const front = makeWall(0, new V3(W.bx0, 0, W.bz1), new V3(1, 0, 0), 13.2, false,
    [win(2.2), win(5.2), { u0: 8.95, u1: 10.25, v0: 0, v1: 2.75, door: true }, win(11.0)],
    { floor: (u) => lerp(3.9, 0.9, smooth(6.8, 8.8, u)) + (u > 10.4 ? 2.6 * smooth(10.4, 10.9, u) * (1 - smooth(12.2, 12.8, u)) : 0), t0: 52, t1: 97 });
  const back = makeWall(1, new V3(W.bx1, 0, W.bz0), new V3(-1, 0, 0), 13.2, false,
    [win(2.4), win(6.05), win(9.7)], { floor: (u) => 1.9 + 1.6 * smooth(7, 11, u), t0: 57, t1: 100 });
  const east = makeWall(2, new V3(W.bx1, 0, W.bz1 - T), new V3(0, 0, -1), SL, true,
    [win(SL / 2 - 0.54), { u0: SL / 2 - 0.36, u1: SL / 2 + 0.36, v0: 4.45, v1: 5.17, round: true, ring: 0.2 }],
    { floor: (u) => (u > SL / 2 - 1.05 && u < SL / 2 + 1.05) ? 3.4 : 0.9 + 0.5 * Math.sin(u * 2), t0: 45, t1: 76 });
  const west = makeWall(3, new V3(W.bx0, 0, W.bz0 + T), new V3(0, 0, 1), SL, true,
    [win(SL / 2 - 0.54), { u0: SL / 2 - 0.36, u1: SL / 2 + 0.36, v0: 4.45, v1: 5.17, round: true, ring: 0.2 }],
    { floor: (u) => 3.7, t0: 60, t1: 98 });
  ST.front = front; ST.east = east;

  // ── bricks, voussoirs, plaster backing ──
  const bricks = [], plaster = [];
  const pushBrick = (w, u, v, len, opts = {}) => {
    const p = w.pos(u, v, -BRICK.d / 2 + (opts.proj || 0));
    const fy = opts.static ? 999 : w.fallYear(u, v, r);
    let ev = null;
    if (fy < 100.5) {
      const out = r.n() < (w.id === 1 ? 0.65 : 0.55), dist = (out ? 1 : -1) * r.r(0.25, 0.5 + v * 0.32);
      let tx = p.x + w.n.x * dist + w.d.x * r.s() * 0.7, tz = p.z + w.n.z * dist + w.d.z * r.s() * 0.7;
      if (!out) ({ x: tx, z: tz } = insideFloor(tx, tz));
      const rest = restAt(tx, tz, 0.06 + r.n() * r.n() * 0.3, r);
      ev = [{ k: 'pivot', y0: fy - r.r(2, 7), y1: fy, piv: new V3(r.s() * 0.18, -0.08, 0), axis: new V3(r.s() * 0.3, r.s() * 0.3, 1).normalize(), ang: r.r(0.04, 0.14) * (r.chance(0.5) ? 1 : -1), n: 3 },
      { k: 'fall', y0: fy, y1: fy + r.r(0.5, 1.0), to: rest.to, toq: rest.toq, h: 0.25, n: 5 }, { k: 'sink', y0: fy + 3, y1: fy + 45, d: 0.07, n: 3 }];
    }
    let c = opts.col || r.pick(BRICK_COLS); if (!opts.col && r.chance(0.05)) c = r.pick(['#6e3a2e', '#c98a56', '#7a4a3a']);
    bricks.push(part(p, w.q.clone().multiply(qe(r.s() * 0.012, r.s() * 0.012, (opts.rot || 0) + r.s() * 0.01)), new V3(len / BRICK.w * (opts.sx || 1), opts.sy || r.r(0.96, 1.03), opts.sz || r.r(0.97, 1.05)), ev, r.i(0, 9999), { c, tile: r.i(0, 3) }));
  };
  for (const w of ST.walls) {
    const maxTop = w.top(w.L / 2);
    for (let row = 0; row * BRICK.pv < maxTop; row++) {
      const v0 = row * BRICK.pv, v1 = v0 + BRICK.pv, vc = v0 + BRICK.pv / 2;
      let a = 0, b = w.L;
      if (w.gable && v1 > 4.05) { const k = 1 - (v1 - 4.05) / ST.rise; if (k <= 0) break; const hw = k * (w.L / 2 + T); a = Math.max(0, w.L / 2 - hw); b = Math.min(w.L, w.L / 2 + hw); }
      const ivs = freeIntervals(a, b, w.blocked(v0, v1));
      const off = (row % 2) * BRICK.pu / 2 + (w.gable ? 0.11 : 0);
      const isBand = row === 19 || row === 20, isTop = !w.gable && row === Math.floor(4.05 / BRICK.pv) - 1, isBase = row === 0;
      for (const [x0, x1] of ivs) {
        for (let s = Math.floor((x0 - off) / BRICK.pu) * BRICK.pu + off; s < x1; s += BRICK.pu) {
          const s0 = Math.max(s, x0), s1 = Math.min(s + BRICK.w, x1); if (s1 - s0 < 0.1) continue;
          const col = isBand ? r.pick(CREAM_COLS) : isBase ? r.pick(['#5d4a4c', '#6a4f48', '#574347']) : null;
          pushBrick(w, (s0 + s1) / 2, vc, s1 - s0, { col, proj: isTop ? ((Math.round(s / BRICK.pu) % 2) ? 0.07 : 0.035) : isBand ? 0.02 : 0 });
        }
      }
      // plaster backing (interior)
      if (row % 3 === 0) {
        const pv0 = v0, pv1 = Math.min(v0 + BRICK.pv * 3, maxTop);
        let pa = 0.3, pb = w.L - 0.3; if (w.gable && pv1 > 4.05) { const k = 1 - (pv1 - 4.05) / ST.rise; if (k <= 0) continue; const hw = k * (w.L / 2 + T); pa = Math.max(pa, w.L / 2 - hw); pb = Math.min(pb, w.L / 2 + hw); }
        for (const [x0, x1] of freeIntervals(pa, pb, w.blocked(pv0, pv1, -0.12))) {
          for (let s = x0; s < x1 - 0.05; s += 0.62) {
            const s1 = Math.min(s + 0.62, x1), u = (s + s1) / 2, v = (pv0 + pv1) / 2, p = w.pos(u, v, -BRICK.d - 0.07);
            const fy = w.fallYear(u, v + 0.2, r); let ev = null;
            if (fy < 100.5) { const rest = restAt(...Object.values(insideFloor(p.x - w.n.x * r.r(0.3, 1.2), p.z - w.n.z * r.r(0.3, 1.2))), 0.08, r); ev = [{ k: 'fall', y0: fy - 0.3, y1: fy + 0.5, to: rest.to, toq: rest.toq, h: 0.1, n: 4 }, { k: 'shrink', y0: fy + 8, y1: fy + 30, n: 4 }]; }
            plaster.push(part(p, w.q.clone(), new V3((s1 - s) / 0.62, (pv1 - pv0) / 0.546, 1), ev, r.i(0, 999), { c: mixHex('#efe6d0', '#d8c8a8', r.n()).getHex() }));
          }
        }
      }
    }
    // voussoir arches (polychrome), keystones & sills
    for (const op of w.openings) {
      const rad = (op.u1 - op.u0) / 2, cu = (op.u0 + op.u1) / 2, vc = op.round ? (op.v0 + op.v1) / 2 : op.v1 - rad, ring = op.ring ?? 0.22;
      const R = rad + ring / 2, n = op.round ? 14 : Math.round(Math.PI * R / 0.19);
      for (let i = 0; i < n; i++) {
        const th = op.round ? (i + 0.5) / n * TAU : (i + 0.5) / n * Math.PI, u = cu + Math.cos(th) * R, v = vc + Math.sin(th) * R;
        const key = !op.round && i === Math.floor(n / 2);
        const len = op.round ? TAU * R / n - 0.015 : Math.PI * R / n - 0.015;
        pushBrick(w, u, v, ring * 0.98, { col: key ? '#e9dfc8' : (i % 2 ? r.pick(CREAM_COLS) : r.pick(BRICK_COLS)), rot: th, sy: (key ? 1.25 : 1) * len / BRICK.h, proj: key ? 0.06 : 0.025, sx: 1, sz: 1.02 });
      }
      if (op.sill) { const p = w.pos(cu, op.v0 - 0.07, -0.06); const fy = w.fallYear(cu, op.v0 + 0.5, r) + 5; ST.sills = ST.sills || []; ST.sills.push(part(p, w.q.clone(), new V3(1, 1, 1), fy < 100 ? [{ k: 'fall', y0: fy, y1: fy + 1, ...restAt(p.x + w.n.x * 0.8, p.z + w.n.z * 0.8, 0.08, r), h: 0.1, n: 4 }] : null, r.i(0, 99))); }
    }
  }
  // chimney stack on the ridge
  {
    const cx = 3.3, cz = ST.midZ, base = ST.ridgeY - 1.0, topY = ST.ridgeY + 1.25;
    const faces = [[new V3(cx - 0.5, 0, cz + 0.35), new V3(1, 0, 0), 1.0], [new V3(cx + 0.5, 0, cz - 0.35), new V3(-1, 0, 0), 1.0], [new V3(cx + 0.5, 0, cz + 0.35), new V3(0, 0, -1), 0.7], [new V3(cx - 0.5, 0, cz - 0.35), new V3(0, 0, 1), 0.7]];
    faces.forEach(([o, d, L], fi) => {
      const nn = new V3().crossVectors(d, new V3(0, 1, 0)), q = new Q().setFromRotationMatrix(new M4().makeBasis(d, new V3(0, 1, 0), nn));
      for (let row = 0; base + row * BRICK.pv < topY; row++) {
        const y = base + row * BRICK.pv + BRICK.pv / 2, off = ((row + fi) % 2) * 0.21;
        for (let s = -off; s < L; s += BRICK.pu) {
          const s0 = Math.max(0, s), s1 = Math.min(L, s + BRICK.w); if (s1 - s0 < 0.08) continue;
          const p = new V3().copy(o).addScaledVector(d, (s0 + s1) / 2).addScaledVector(nn, -0.12); p.y = y;
          const fy = 50 + (topY - y) * 9 + r.s() * 2, fl = insideFloor(cx + r.s() * 1.5, cz + r.s() * 1.5), rest = restAt(fl.x, fl.z, 0.08 + r.n() * 0.2, r);
          const isCap = y > topY - 0.4;
          bricks.push(part(p, q.clone(), new V3((s1 - s0) / BRICK.w, 1, 1), [{ k: 'fall', y0: fy, y1: fy + 0.9, to: rest.to, toq: rest.toq, h: 0.4, n: 5 }], r.i(0, 9999), { c: isCap ? r.pick(CREAM_COLS) : r.pick(BRICK_COLS), tile: r.i(0, 3) }));
        }
      }
    });
    const capS = new THREE.Mesh(softBox(1.25, 0.12, 0.95, 0.03), MAT.stone); capS.position.set(cx, topY + 0.06, cz); capS.castShadow = true; scene.add(capS);
    const lr = new RNG(5), capRest = restAt(cx + 0.5, cz + 1.2, 0.1, lr);
    reg(new ObjPart(capS, [{ k: 'fall', y0: 49.5, y1: 50.5, to: capRest.to, toq: capRest.toq, h: 0.5, n: 5 }]), 0.33);
    for (const [px, h] of [[-0.22, 0.75], [0.25, 0.62]]) {
      const pot = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0.17, 0), new THREE.Vector2(0.15, 0.08), new THREE.Vector2(0.12, h * 0.6), new THREE.Vector2(0.14, h * 0.9), new THREE.Vector2(0.16, h), new THREE.Vector2(0.12, h + 0.02), new THREE.Vector2(0.1, h * 0.7)], 12), paintMat({ map: TEX.tile, color: '#c8714c', moss: 0.8, brush: 0.15 }));
      pot.position.set(cx + px, topY + 0.12, cz); pot.castShadow = true; scene.add(pot);
      const lr2 = new RNG(px * 100 + 9), pr = restAt(cx + px + lr2.s(), W.bz1 + 0.8 + lr2.n(), 0.14, lr2);
      reg(new ObjPart(pot, [{ k: 'pivot', y0: 22 + px * 10, y1: 30 + px * 10, piv: new V3(0, 0, 0), axis: new V3(1, 0, 0.3).normalize(), ang: 0.22, n: 4 }, { k: 'fall', y0: 30.5 + px * 14, y1: 31.5 + px * 14, to: new V3(cx + px + 0.3, ST.ridgeY - 1.0, cz + 1.3), toq: qe(1.4, 0.4, 0.2), h: 0.4, n: 4 }, { k: 'fall', y0: 47, y1: 48, to: pr.to, toq: qe(1.57, 0.4, 0), h: 0.2, n: 4 }]), 0.34);
    }
  }
  const brickGeo = scaleUV(softBox(BRICK.w, BRICK.h, BRICK.d, 0.035, 1, 0.006), 0.5, 0.5);
  const bs = new PartSet(brickGeo, MAT.brick, bricks, { atlas: true }); scene.add(bs.mesh); reg(bs, 0.0);
  const ps = new PartSet(softBox(0.6, 0.53, 0.14, 0.02), MAT.plaster, plaster, { cast: true }); scene.add(ps.mesh); reg(ps, 0.05);
  const sills = new PartSet(softBox(1.38, 0.13, 0.38, 0.03, 4, 0.01), MAT.stone, ST.sills); scene.add(sills.mesh); reg(sills, 0.07);
  ST.brickCount = bricks.length;

  // ── stone plinth & floor ──
  {
    const st = [];
    for (const w of ST.walls) {
      if (w.id === 0) continue;
      for (let row = 0; row < 3; row++) for (let s = (row % 2) * 0.4 - 0.4; s < w.L + 0.4; s += 0.82) {
        const s0 = Math.max(-0.0, s), s1 = Math.min(w.L, s + 0.8); if (s1 - s0 < 0.12) continue;
        const p = w.pos((s0 + s1) / 2, 0, -0.17 + 0.05); p.y = W.floorY - 0.22 - row * 0.44;
        st.push(part(p, w.q.clone().multiply(qe(0, r.s() * 0.01, r.s() * 0.01)), new V3((s1 - s0) / 0.8, 1, 1), null, 0, { c: mixHex('#d8cfba', '#b5a98e', r.n()).getHex() }));
      }
    }
    const pl = new PartSet(softBox(0.8, 0.43, 0.46, 0.05, 2, 0.015), MAT.stone, st); scene.add(pl.mesh);
    const core = new THREE.Mesh(softBox(W.bx1 - W.bx0 - 0.1, 1.2, W.bz1 - W.bz0 - 0.1, 0.05), paintMat({ color: '#6b5a48', brush: 0.15, moss: 0.8 }));
    core.position.set(0, W.floorY - 0.65, ST.midZ); core.receiveShadow = true; scene.add(core);
    // floorboards that rot through
    const fb = [];
    for (let z = W.bz0 + T + 0.16; z < W.bz1 - T; z += 0.31) for (let k = 0; k < 3; k++) {
      const x = W.bx0 + T + (k + 0.5) * (13.2 - 2 * T) / 3, y = W.floorY - 0.03;
      const ev = r.chance(0.7) ? [{ k: 'pivot', y0: r.r(45, 65), y1: r.r(70, 90), piv: new V3(2, 0, 0), axis: new V3(0, 0, 1), ang: r.r(-0.08, 0.08), n: 3 }, { k: 'sink', y0: r.r(55, 75), y1: 100, d: r.r(0.05, 0.3), n: 4 }] : null;
      fb.push(part(new V3(x, y, z), qe(0, r.s() * 0.01, 0), new V3(1, 1, 1), ev, r.i(0, 99), { c: mixHex('#c4ab88', '#8f775c', r.n()).getHex() }));
    }
    const fbs = new PartSet(softBox(4.1, 0.06, 0.3, 0.015, 6, 0.006), MAT.wood, fb, { cast: false }); scene.add(fbs.mesh); reg(fbs, 0.08);
  }

  buildWindows(r);
  buildRoof(r);
}

// ── windows, door, shutters ──
function buildWindows(r) {
  const paneRect = [], paneArch = [];
  for (const w of ST.walls) for (const op of w.openings) {
    if (op.round) {
      const cu = (op.u0 + op.u1) / 2, vc = (op.v0 + op.v1) / 2, rad = (op.u1 - op.u0) / 2;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rad - 0.04, 0.05, 6, 20), MAT.cream); ring.position.copy(w.pos(cu, vc, -0.12)); ring.quaternion.copy(w.q); ring.castShadow = true; scene.add(ring);
      const fy = w.fallYear(cu, vc, r);
      if (fy < 100) { const fl = insideFloor(ring.position.x - w.n.x, ring.position.z - w.n.z); const rest = restAt(fl.x, fl.z, 0.05, r); reg(new ObjPart(ring, [{ k: 'fall', y0: fy, y1: fy + 1, to: rest.to, toq: qe(Math.PI / 2, 0, 0), h: 0.3, n: 5 }])); }
      const pane = new THREE.Mesh(new THREE.CircleGeometry(rad - 0.05, 18), MAT.glass); pane.position.copy(w.pos(cu, vc, -0.13)); pane.quaternion.copy(w.q); scene.add(pane);
      reg(new ObjPart(pane, [{ k: 'hide', y0: r.r(18, 32), y1: 999 }]));
      continue;
    }
    const wdt = op.u1 - op.u0, hgt = op.v1 - op.v0, rad = wdt / 2, cu = (op.u0 + op.u1) / 2, rectH = hgt - rad;
    const base = w.pos(cu, op.v0, -0.14), fy = w.fallYear(cu, op.v1 + 0.1, r);
    // frame: arched outline minus inner light
    const sh = archShape(wdt, hgt); sh.holes.push(archShape(wdt, hgt, rad, 0.09).getPoints ? (() => { const h = new THREE.Path(); const hw = wdt / 2 - 0.09, rr = rad - 0.09, vc = hgt - rad; h.moveTo(-hw, 0.09); h.lineTo(-hw, vc); h.absarc(0, vc, rr, Math.PI, 0, true); h.lineTo(hw, 0.09); h.lineTo(-hw, 0.09); return h; })() : null);
    const parts = [{ g: new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 1, curveSegments: 14 }), m: mtx(0, 0, -0.05) }];
    if (!op.door) {
      parts.push({ g: softBox(0.05, hgt - 0.12, 0.07, 0.01), m: mtx(0, hgt / 2, 0) });
      for (const t of [0.36, 0.68]) parts.push({ g: softBox(wdt - 0.14, 0.05, 0.07, 0.01), m: mtx(0, rectH * t + 0.04, 0) });
      parts.push({ g: softBox(wdt - 0.14, 0.05, 0.07, 0.01), m: mtx(0, rectH, 0) });
    } else {
      parts.push({ g: softBox(wdt - 0.14, 0.07, 0.08, 0.01), m: mtx(0, rectH, 0) });
    }
    const frame = new THREE.Mesh(mergeGeos(parts), MAT.cream); frame.position.copy(base); frame.quaternion.copy(w.q); frame.castShadow = true; scene.add(frame);
    if (fy < 100.5) {
      const fl = insideFloor(base.x - w.n.x * 1.2, base.z - w.n.z * 1.2), rest = restAt(fl.x, fl.z, 0.06, r);
      reg(new ObjPart(frame, [{ k: 'pivot', y0: fy - 3, y1: fy, piv: new V3(0, 0, 0), axis: w.d.clone(), ang: -0.12, n: 3 }, { k: 'fall', y0: fy, y1: fy + 1, to: rest.to, toq: rest.toq.multiply(qe(-Math.PI / 2, 0, 0)), h: 0.2, n: 5 }]));
    }
    // panes
    const cols = op.door ? 0 : 2, rows = 3;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const pw = (wdt - 0.2) / cols, ph = rectH * [0.36, 0.32, 0.32][j] - 0.04, pu = -wdt / 2 + 0.1 + pw * (i + 0.5), pv = rectH * [0.18, 0.52, 0.84][j] + 0.04;
      const p = base.clone().add(new V3(pu, pv, -0.01).applyQuaternion(w.q).sub(new V3()));
      const gone = r.n() < 0.82 ? r.r(12, 58) : Math.min(fy, 999);
      paneRect.push(part(p, w.q.clone(), new V3(pw - 0.03, ph, 1), [{ k: 'hide', y0: gone, y1: 999 }], 0, { c: mixHex('#ffffff', '#c9d6d8', r.n()).getHex() }));
    }
    const ap = base.clone().add(new V3(0, rectH + 0.02, -0.01).applyQuaternion(w.q));
    paneArch.push(part(ap, w.q.clone(), new V3(rad - 0.1, rad - 0.1, 1), [{ k: 'hide', y0: r.n() < 0.8 ? r.r(15, 50) : fy, y1: 999 }], 0, { c: '#ffffff' }));
    // door: four panels, ox-red, swings then falls
    if (op.door) {
      const dp = [{ g: softBox(wdt - 0.2, rectH - 0.08, 0.07, 0.02), m: mtx(0, 0, 0) }];
      for (const [px, py] of [[-0.25, 0.55], [0.25, 0.55], [-0.25, -0.5], [0.25, -0.5]]) dp.push({ g: softBox(0.36, 0.78, 0.04, 0.03), m: mtx(px * (wdt - 0.2) / 1.1, py * rectH / 2.4, 0.04) });
      dp.push({ g: new THREE.SphereGeometry(0.04, 8, 6), m: mtx(0.38, 0, 0.09) });
      const door = new THREE.Mesh(mergeGeos(dp), MAT.ox); door.castShadow = true;
      door.position.copy(base.clone().add(new V3(0, rectH / 2 + 0.02, -0.06).applyQuaternion(w.q))); door.quaternion.copy(w.q); scene.add(door);
      const hinge = new V3(-(wdt - 0.2) / 2, 0, 0), fl = insideFloor(base.x + 0.4, base.z - 1.4), rest = restAt(fl.x, fl.z, 0.06, r);
      reg(new ObjPart(door, [{ k: 'pivot', y0: 17, y1: 21, piv: hinge, axis: new V3(0, 1, 0), ang: 0.9, n: 4 }, { k: 'pivot', y0: 33, y1: 35, piv: hinge.clone().setY(rectH / 2), axis: new V3(0, 0, 1), ang: -0.12, n: 3 }, { k: 'fall', y0: 44, y1: 45.2, to: rest.to, toq: qe(-Math.PI / 2, 0.6, 0), h: 0.2, n: 5 }]), 0.6);
      ST.door = { w, cu, v: op.v1 };
    }
    // louvred shutters on exposed windows
    if (!op.door && (w.id !== 0 || cu > 9)) {
      for (const side of [-1, 1]) {
        const sp = [{ g: softBox(wdt / 2 - 0.02, rectH, 0.05, 0.015), m: mtx(0, 0, -0.02) }];
        for (let k = 0; k < 9; k++) sp.push({ g: softBox(wdt / 2 - 0.1, 0.05, 0.05, 0.01), m: mtx(0, -rectH / 2 + 0.2 + k * (rectH - 0.4) / 8, 0.02, -0.5, 0, 0) });
        const sm = new THREE.Mesh(mergeGeos(sp), MAT.sage); sm.castShadow = true;
        const hingeU = side < 0 ? op.u0 : op.u1, hw = (wdt / 2 - 0.02) / 2;
        const hp = w.pos(hingeU - side * 0.0, op.v0 + rectH / 2, 0.06);
        sm.position.copy(hp).addScaledVector(w.d, side * (hw + 0.02)); sm.quaternion.copy(w.q); scene.add(sm);
        const piv = new V3(-side * (hw + 0.02), 0, 0), sfy = Math.min(fy - 1, r.r(38, 70));
        const ev = [{ k: 'pivot', y0: r.r(12, 18), y1: r.r(20, 26), piv, axis: new V3(0, 1, 0), ang: -side * r.r(0.4, 1.4), n: 4 },
        { k: 'pivot', y0: r.r(27, 33), y1: r.r(34, 38), piv: piv.clone().setY(rectH / 2), axis: w.n.clone(), ang: side * r.r(0.2, 0.45), n: 3 }];
        if (sfy < 100) { const rest = restAt(hp.x + w.n.x * r.r(0.6, 1.4), hp.z + w.n.z * r.r(0.6, 1.4), 0.05, r); ev.push({ k: 'fall', y0: sfy, y1: sfy + 1, to: rest.to, toq: rest.toq.multiply(qe(Math.PI / 2, 0, 0)), h: 0.2, n: 5 }); }
        reg(new ObjPart(sm, ev));
      }
    }
  }
  const pr = new PartSet(new THREE.PlaneGeometry(1, 1), MAT.glass, paneRect, { cast: false }); scene.add(pr.mesh); reg(pr);
  const pa = new PartSet(new THREE.CircleGeometry(1, 16, 0, Math.PI), MAT.glass, paneArch, { cast: false }); scene.add(pa.mesh); reg(pa);
  // enamel sign above the door
  const d = ST.door, sp = d.w.pos(d.cu, d.v + 0.45, 0.05);
  const sign = new THREE.Mesh(softBox(1.5, 0.46, 0.04, 0.02), [MAT.sign2, MAT.sign2, MAT.sign2, MAT.sign2, MAT.sign2, MAT.sign2]);
  sign.material = MAT.sign2; sign.position.copy(sp); sign.quaternion.copy(d.w.q); sign.castShadow = true; scene.add(sign);
  const sr = restAt(sp.x + 0.3, sp.z + 1.0, 0.05, r);
  reg(new ObjPart(sign, [{ k: 'pivot', y0: 28, y1: 30, piv: new V3(0.72, 0.2, 0), axis: new V3(0, 0, 1), ang: 0.5, n: 3 }, { k: 'fall', y0: 41, y1: 42, to: sr.to, toq: qe(-1.5, 0.3, 0), h: 0.2, n: 4 }]), 0.7);
}

// ── roof: rafters, battens, ridge, barge boards, tiles, gutters ──
function buildRoof(r) {
  const p = ST.pitch, cp = Math.cos(p), sp = Math.sin(p), ov = 0.5, x0 = W.bx0 - 0.42, x1 = W.bx1 + 0.42;
  const slopes = [
    { side: 0, eave: new V3(0, W.wallTop - ov * Math.tan(p), W.bz1 + ov), down: new V3(0, -sp, cp), nrm: new V3(0, cp, sp), xa: new V3(1, 0, 0) },
    { side: 1, eave: new V3(0, W.wallTop - ov * Math.tan(p), W.bz0 - ov), down: new V3(0, -sp, -cp), nrm: new V3(0, cp, -sp), xa: new V3(-1, 0, 0) },
  ];
  const Ls = (3.05 + ov) / cp; ST.slopeLen = Ls;
  // where the roof gives way first: a hole above the platform, a second at the back, then a sweep from east to west
  const roofYear = (x, side, s) => {
    const c1 = side === 0 ? 19 + 5 * Math.hypot(x - 2.4, s - Ls * 0.62) : 999;
    const c2 = side === 1 ? 29 + 4.5 * Math.hypot(x + 2.8, s - Ls * 0.55) : 999;
    const c3 = 41 + (6.8 - x) * 2.7 + (s < 1.2 ? 6 : 0);
    return Math.min(c1, c2, c3) + 4 * noise2(x * 0.6, s * 0.6 + side * 5);
  };
  ST.roofYear = roofYear;
  const tiles = [], timbers = [], battens = [];
  for (const sl of slopes) {
    const q = new Q().setFromRotationMatrix(new M4().makeBasis(sl.xa, sl.nrm, sl.down));
    const rows = Math.floor((Ls - 0.1) / 0.31);
    for (let j = 0; j < rows; j++) {
      const s = Ls - 0.24 - j * 0.31; // distance up-slope from eave, row centre
      for (let x = x0 + 0.15 + (j % 2) * 0.15; x < x1 - 0.1; x += 0.305) {
        const pos = sl.eave.clone().setX(x).addScaledVector(sl.down, -s).addScaledVector(sl.nrm, 0.07);
        const tq = q.clone().multiply(qe(-0.055 + r.s() * 0.02, r.s() * 0.035, r.s() * 0.025));
        let fy = roofYear(x, sl.side, s) + r.r(-2, 4);
        if (x < -4.2 && s < 1.6 && r.chance(0.5)) fy += 60; // a few tiles cling on to the end
        const ev = [];
        if (fy < 100) {
          const loose = fy - r.r(3, 14);
          ev.push({ k: 'pivot', y0: loose, y1: fy, piv: new V3(0, 0, -0.2), axis: new V3(r.s() * 0.5, r.s(), 0.4).normalize(), ang: r.r(0.05, 0.25), n: 3 });
          if (r.chance(0.35)) ev.push({ k: 'move', y0: fy - 1.5, y1: fy, d: sl.down.clone().multiplyScalar(r.r(0.1, 0.35)), n: 3 });
          let tx, tz, out = sl.side === 1 && s < 1.3;
          if (out) { tx = x + r.s() * 0.5; tz = W.bz0 - ov - r.r(0.3, 1.6); }
          else { const fl = insideFloor(x + r.s() * 0.6, pos.z + r.s() * 1.4); tx = fl.x; tz = fl.z; }
          if (!out && (x < W.bx0 + 0.3 || x > W.bx1 - 0.3)) { tx = x < 0 ? W.bx0 - r.r(0.3, 1.4) : W.bx1 + r.r(0.3, 1.4); tz = pos.z + r.s(); }
          const rest = restAt(tx, tz, 0.04 + r.n() * r.n() * 0.25, r);
          ev.push({ k: 'fall', y0: fy, y1: fy + r.r(0.5, 0.9), to: rest.to, toq: rest.toq, h: 0.15, n: 5, g: 1.8 });
          ev.push({ k: 'sink', y0: fy + 4, y1: fy + 50, d: 0.05, n: 3 });
        }
        tiles.push(part(pos, tq, new V3(r.r(0.97, 1.03), 1, r.r(0.97, 1.04)), ev, r.i(0, 99999), { c: r.chance(0.07) ? r.pick(['#8f5a44', '#a7744c', '#7a4b3e']) : r.pick(['#c46a48', '#b65a3c', '#cf7a52', '#a85638', '#bd6a4a', '#d08a5e']) }));
      }
      // battens: split into lengths that fail with the tiles above them
      for (let b = 0; b < 4; b++) {
        const bx0 = x0 + b * (x1 - x0) / 4, bx1 = bx0 + (x1 - x0) / 4, cx = (bx0 + bx1) / 2;
        const pos = sl.eave.clone().setX(cx).addScaledVector(sl.down, -(s + 0.12)).addScaledVector(sl.nrm, 0.03);
        const by = roofYear(cx, sl.side, s) + 10 + r.r(0, 8), fl = insideFloor(cx + r.s(), pos.z + r.s()), rest = restAt(fl.x, fl.z, 0.05, r);
        battens.push(part(pos, q.clone(), new V3((bx1 - bx0) / 3, 1, 1), by < 100 ? [{ k: 'pivot', y0: by - 2, y1: by, piv: new V3(r.pick([-1.6, 1.6]), 0, 0), axis: new V3(0, 0, 1), ang: r.r(-0.4, 0.4), n: 3 }, { k: 'fall', y0: by, y1: by + 0.8, to: rest.to, toq: qe(0, r.s() * 0.4, 0), h: 0.1, n: 4 }] : null, r.i(0, 999), { c: mixHex('#c7b08e', '#8f775c', r.n()).getHex() }));
      }
    }
    // rafters
    for (let x = W.bx0 + 0.1; x <= W.bx1 - 0.05; x += 0.66) {
      const mid = sl.eave.clone().setX(x).addScaledVector(sl.down, -Ls / 2).addScaledVector(sl.nrm, -0.06);
      const ry = roofYear(x, sl.side, Ls * 0.5) + 16 + r.r(0, 8), fl = insideFloor(x + r.s() * 0.4, ST.midZ + (sl.side ? -1 : 1) * r.r(0, 2));
      const ev = ry < 100 ? [{ k: 'pivot', y0: ry - 2, y1: ry + 1.2, piv: new V3(0, 0, Ls / 2 - 0.5), axis: new V3(1, 0, 0), ang: (sl.side ? -1 : 1) * -0.0 + 0.62 * (sl.side ? 1 : 1), n: 5 }, { k: 'fall', y0: ry + 6 + r.r(0, 10), y1: ry + 7 + r.r(0, 10), ...restAt(fl.x, fl.z, 0.09, r), h: 0.1, n: 4 }] : null;
      if (ev) { ev[0].ang = sl.side ? 1.15 : -1.15; ev[1].y1 = ev[1].y0 + 0.9; }
      timbers.push(part(mid, q.clone(), new V3(1, 1, Ls / 3.9), ev, r.i(0, 999), { c: mixHex('#b59c7a', '#7f6a52', r.n()).getHex() }));
    }
  }
  const tileSet = new PartSet(tileShell(), MAT.tile, tiles); scene.add(tileSet.mesh); reg(tileSet, 0.02);
  const raf = new PartSet(softBox(0.09, 0.17, 3.9, 0.02, 3, 0.012), MAT.wood, timbers); scene.add(raf.mesh); reg(raf, 0.04);
  const bat = new PartSet(softBox(3.0, 0.035, 0.07, 0.01, 4, 0.01), MAT.wood, battens); scene.add(bat.mesh); reg(bat, 0.06);
  ST.tileCount = tiles.length;
  // ridge: half-round ridge tiles + beam
  {
    const rt = [], rg = new THREE.CylinderGeometry(0.15, 0.15, 0.42, 10, 1, true, 0, Math.PI); rg.rotateZ(Math.PI / 2);
    for (let x = x0 + 0.2; x < x1; x += 0.4) {
      const fy = Math.min(roofYear(x, 0, Ls), roofYear(x, 1, Ls)) + r.r(-3, 3), fl = insideFloor(x, ST.midZ + r.s()), rest = restAt(fl.x, fl.z, 0.08, r);
      rt.push(part(new V3(x, ST.ridgeY + 0.09, ST.midZ), qe(0, r.s() * 0.02, 0), new V3(1, 1, 1), fy < 100 ? [{ k: 'fall', y0: fy, y1: fy + 1, to: rest.to, toq: rest.toq, h: 0.2, n: 5 }] : null, r.i(0, 999), { c: r.pick(['#a9563a', '#b8613f', '#9c4f36']) }));
    }
    const ridgeSet = new PartSet(rg, paintMat({ map: TEX.tile, side: THREE.DoubleSide, moss: 1, brush: 0.2 }), rt); scene.add(ridgeSet.mesh); reg(ridgeSet, 0.03);
    // ridge beam in four lengths
    const rb = [];
    for (let b = 0; b < 4; b++) { const cx = x0 + (b + 0.5) * (x1 - x0) / 4, fy = Math.min(roofYear(cx, 0, Ls), roofYear(cx, 1, Ls)) + 22, fl = insideFloor(cx, ST.midZ), rest = restAt(fl.x, fl.z, 0.1, r); rb.push(part(new V3(cx, ST.ridgeY - 0.12, ST.midZ), new Q(), new V3(1, 1, 1), fy < 100 ? [{ k: 'pivot', y0: fy - 3, y1: fy, piv: new V3(r.pick([-1.7, 1.7]), 0, 0), axis: new V3(0, 0, 1), ang: r.r(-0.5, 0.5), n: 4 }, { k: 'fall', y0: fy, y1: fy + 1, to: rest.to, toq: qe(0, r.s() * 0.3, 0), h: 0.2, n: 4 }] : null, b, { c: '#a08868' })); }
    const rbs = new PartSet(softBox((x1 - x0) / 4, 0.24, 0.14, 0.03, 5, 0.015), MAT.wood, rb); scene.add(rbs.mesh); reg(rbs, 0.05);
    // wall plates along both long walls
    const wp = new THREE.Mesh(mergeGeos([{ g: softBox(13.2, 0.16, 0.3, 0.03), m: mtx(0, W.wallTop + 0.06, W.bz1 - 0.2) }, { g: softBox(13.2, 0.16, 0.3, 0.03), m: mtx(0, W.wallTop + 0.06, W.bz0 + 0.2) }]), MAT.woodDark); wp.castShadow = true; scene.add(wp);
    reg(new ObjPart(wp, [{ k: 'sink', y0: 50, y1: 70, d: 1.2, n: 5 }, { k: 'hide', y0: 70, y1: 999 }]), 0.06);
  }
  // decorative barge boards with scalloped edge + finials
  {
    const bl = (3.05 + ov + 0.05) / Math.cos(p), sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(bl, 0); sh.lineTo(bl, -0.3);
    for (let i = Math.floor(bl / 0.25); i >= 0; i--) { const xx = i * 0.25; sh.quadraticCurveTo(xx + 0.125, -0.42, xx, -0.3); }
    sh.lineTo(0, 0);
    const bg = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 1, curveSegments: 3 });
    for (const gx of [x0 + 0.04, x1 - 0.04]) for (const side of [0, 1]) {
      const m = new THREE.Mesh(bg, MAT.cream); m.castShadow = true;
      const dir = side ? -1 : 1; // run from ridge down toward each eave
      m.position.set(gx, ST.ridgeY + 0.12, ST.midZ); m.rotation.set(0, dir > 0 ? -Math.PI / 2 : Math.PI / 2, 0);
      m.rotateZ(-p); scene.add(m);
      const fy = Math.min(roofYear(gx, side, Ls * 0.5) + 6, 95), rest = restAt(gx + (gx < 0 ? -1.2 : 1.2), ST.midZ + dir * 2.5, 0.06, r);
      reg(new ObjPart(m, [{ k: 'pivot', y0: fy - 8, y1: fy - 2, piv: new V3(bl, 0, 0), axis: new V3(1, 0, 0), ang: side ? 0.35 : -0.35, n: 4 }, { k: 'fall', y0: fy, y1: fy + 1.2, to: rest.to, toq: qe(-Math.PI / 2, r.n() * 3, 0), h: 0.3, n: 5 }]));
    }
    for (const gx of [x0 + 0.02, x1 - 0.02]) {
      const f = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0.001, -0.2), new THREE.Vector2(0.06, -0.2), new THREE.Vector2(0.07, 0.1), new THREE.Vector2(0.11, 0.2), new THREE.Vector2(0.05, 0.35), new THREE.Vector2(0.001, 0.75)], 8), MAT.cream);
      f.position.set(gx, ST.ridgeY + 0.22, ST.midZ); f.castShadow = true; scene.add(f);
      const rest = restAt(gx + (gx < 0 ? -1.5 : 1.5), ST.midZ + 1.5, 0.08, r), fy = roofYear(gx, 0, Ls) + 3;
      if (fy < 100) reg(new ObjPart(f, [{ k: 'fall', y0: fy, y1: fy + 1, to: rest.to, toq: qe(Math.PI / 2, 0.4, 0), h: 0.4, n: 5 }]));
    }
  }
  // gutters (half-round, four lengths per eave) & downpipes
  {
    const gs = new THREE.Shape(); gs.absarc(0, 0, 0.1, Math.PI, TAU, false); gs.absarc(0, 0, 0.08, TAU, Math.PI, true);
    const glen = (x1 - x0) / 3;
    const gg = new THREE.ExtrudeGeometry(gs, { depth: glen, bevelEnabled: false, curveSegments: 6 }); gg.translate(0, 0, -glen / 2); gg.rotateY(Math.PI / 2);
    const gut = [];
    for (const sl of slopes) for (let b = 0; b < 3; b++) {
      const cx = x0 + (b + 0.5) * glen, pos = sl.eave.clone().setX(cx).addScaledVector(sl.down, 0.05).add(new V3(0, -0.12, 0));
      const sag = r.r(18, 34), rest = restAt(cx + r.s(), pos.z + (sl.side ? -1 : 1) * r.r(0.4, 1.4), 0.08, r), end = r.pick([-1, 1]);
      gut.push(part(pos, new Q(), new V3(1, 1, 1), [{ k: 'pivot', y0: sag, y1: sag + r.r(6, 15), piv: new V3(end * glen / 2, 0, 0), axis: new V3(0, 0, 1), ang: end * r.r(0.15, 0.45), n: 4 }, { k: 'fall', y0: sag + r.r(16, 30), y1: 0, to: rest.to, toq: qe(0, r.s() * 0.4, 0), h: 0.2, n: 5 }], r.i(0, 99), { c: '#ffffff' }));
      gut[gut.length - 1].ev[1].y1 = gut[gut.length - 1].ev[1].y0 + 1;
    }
    const gset = new PartSet(gg, MAT.iron, gut); scene.add(gset.mesh); reg(gset, 0.09);
    for (const [px, pz] of [[W.bx1 + 0.1, W.bz0 - 0.05], [W.bx0 - 0.1, W.bz0 - 0.05]]) {
      const dp = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 4.3, 8), MAT.iron); dp.position.set(px, 2.55, pz); dp.castShadow = true; scene.add(dp);
      reg(new ObjPart(dp, [{ k: 'pivot', y0: r.r(30, 40), y1: r.r(45, 60), piv: new V3(0, -2.1, 0), axis: new V3(1, 0, px > 0 ? -1 : 1).normalize(), ang: 0.5, n: 5 }]));
    }
  }
}

