// ════════════════════════════════════════════════════════════════════
//  AMBIENT LIFE — butterflies & leaves move like stop-motion puppets,
//  pollen drifts like real air
// ════════════════════════════════════════════════════════════════════
const AMB = {};
function buildAmbient() {
  const r = new RNG(1001);
  // butterflies: two wing meshes so the wings can flap independently
  const ws = new THREE.Shape(); ws.moveTo(0, 0); ws.bezierCurveTo(0.05, 0.16, 0.2, 0.2, 0.22, 0.08); ws.bezierCurveTo(0.24, 0.0, 0.14, -0.02, 0.18, -0.1); ws.bezierCurveTo(0.16, -0.18, 0.04, -0.12, 0, 0);
  const wg = new THREE.ShapeGeometry(ws, 6); wg.rotateX(-Math.PI / 2);
  const wgR = wg.clone(), wgL = wg.clone(); wgL.scale(-1, 1, 1);
  const bm = paintMat({ side: THREE.DoubleSide, brush: 0.05, color: '#ffffff' });
  const N = 16; AMB.bf = [];
  AMB.wingR = new THREE.InstancedMesh(wgR, bm, N); AMB.wingL = new THREE.InstancedMesh(wgL, bm, N);
  const cols = ['#f1e4be', '#e2b24c', '#9fb6d4', '#d9875a', '#f4efe2', '#c9a446'];
  for (let i = 0; i < N; i++) {
    const c = new C3(r.pick(cols)); AMB.wingR.setColorAt(i, c); AMB.wingL.setColorAt(i, c);
    let hx, hz; do { hx = r.r(-28, 28); hz = r.r(-14, 24); } while (!habitat(hx, hz));
    AMB.bf.push({ home: new V3(hx, 0, hz), a: r.r(0.15, 0.35), b: r.r(0.2, 0.4), ph: r.n() * TAU, R: r.r(1.5, 4), from: i * 5.5 - 8, fl: r.r(7, 11) });
  }
  for (const m of [AMB.wingR, AMB.wingL]) { m.frustumCulled = false; scene.add(m); }

  // drifting pollen / seeds: fluid motion
  const pc = document.createElement('canvas'); pc.width = pc.height = 64; const px = pc.getContext('2d');
  const gr = px.createRadialGradient(32, 32, 0, 32, 32, 30); gr.addColorStop(0, 'rgba(255,246,214,1)'); gr.addColorStop(0.4, 'rgba(255,236,190,.55)'); gr.addColorStop(1, 'rgba(255,230,180,0)'); px.fillStyle = gr; px.fillRect(0, 0, 64, 64);
  const NP = 260, pos = new Float32Array(NP * 3); AMB.pol = [];
  for (let i = 0; i < NP; i++) { const p = { x: r.r(-34, 34), y: r.r(0.5, 10), z: r.r(-24, 28), ph: r.n() * TAU, sp: r.r(0.2, 0.6) }; AMB.pol.push(p); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  AMB.points = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.16, map: new THREE.CanvasTexture(pc), transparent: true, depthWrite: false, opacity: 0.8, color: 0xfff2cf, sizeAttenuation: true }));
  AMB.points.frustumCulled = false; scene.add(AMB.points);

  // falling leaves (looping, stepped spin)
  const lg = new THREE.PlaneGeometry(0.2, 0.11); tileUVs(lg, tileUV(7));
  const NL = 40; AMB.fall = new THREE.InstancedMesh(lg, paintMat({ map: TEX.foliage, alphaTest: 0.4, side: THREE.DoubleSide, brush: 0.05 }), NL); AMB.fall.frustumCulled = false; AMB.fl = [];
  for (let i = 0; i < NL; i++) { AMB.fall.setColorAt(i, new C3(r.pick(['#d6a640', '#c17a3a', '#a65a30', '#c9a85a', '#9aa050']))); AMB.fl.push({ seed: i * 7.3, per: r.r(7, 14), off: r.n() * 20 }); }
  scene.add(AMB.fall);

  // a small flock of birds crossing the sky now and then
  const bs = new THREE.BufferGeometry();
  bs.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.12, -0.45, 0.2, -0.05, 0, 0, -0.08, 0, 0, 0.12, 0, 0, -0.08, 0.45, 0.2, -0.05], 3)); bs.computeVertexNormals();
  AMB.birds = new THREE.InstancedMesh(bs, paintMat({ color: '#3a342e', side: THREE.DoubleSide, brush: 0 }), 7); AMB.birds.frustumCulled = false; scene.add(AMB.birds);
  AMB.birdOff = [[0, 0, 0], [-1.2, 0.2, 0.9], [-1.3, -0.1, -1.0], [-2.4, 0.3, 1.8], [-2.5, 0.1, -1.9], [-3.6, 0.4, 2.6], [-3.4, 0, -2.8]];
}

const _am = new M4(), _aq = new Q(), _as = new V3(), _ap = new V3(), _ae = new THREE.Euler();
function updateAmbient(t, year) {
  const st = Math.floor(t * 12) / 12; // stop-motion clock
  // butterflies
  for (let i = 0; i < AMB.bf.length; i++) {
    const b = AMB.bf[i], vis = year > b.from && (i < 5 || year > 10);
    if (!vis) { _am.makeScale(0, 0, 0); AMB.wingR.setMatrixAt(i, _am); AMB.wingL.setMatrixAt(i, _am); continue; }
    const tt = Math.floor((t + i * 0.031) * 12) / 12, h = b.home;
    _ap.set(h.x + Math.sin(tt * b.a + b.ph) * b.R + Math.sin(tt * 1.3 + i) * 0.4, 0, h.z + Math.cos(tt * b.b + b.ph * 1.3) * b.R);
    _ap.y = surfaceY(_ap.x, _ap.z) + 0.8 + 0.5 * Math.sin(tt * 0.9 + i) + 0.2 * Math.sin(tt * 3.1);
    const dx = Math.cos(tt * b.a + b.ph) * b.a, dz = -Math.sin(tt * b.b + b.ph * 1.3) * b.b, yaw = Math.atan2(dx, dz);
    const flap = Math.sin(tt * b.fl * 2.2 + i) * 0.9 + 0.2;
    for (const [m, s] of [[AMB.wingR, 1], [AMB.wingL, -1]]) { _ae.set(0, yaw, s * flap, 'YXZ'); _aq.setFromEuler(_ae); _as.setScalar(1.1); m.setMatrixAt(i, _am.compose(_ap, _aq, _as)); }
  }
  AMB.wingR.instanceMatrix.needsUpdate = AMB.wingL.instanceMatrix.needsUpdate = true;
  // pollen
  const pa = AMB.points.geometry.attributes.position;
  for (let i = 0; i < AMB.pol.length; i++) { const p = AMB.pol[i]; const x = p.x + Math.sin(t * p.sp * 0.5 + p.ph) * 1.5 + t * 0.15 * p.sp, z = p.z + Math.cos(t * p.sp * 0.4 + p.ph) * 1.5; pa.setXYZ(i, ((x + 36) % 72 + 72) % 72 - 36, p.y + Math.sin(t * p.sp + p.ph * 2) * 0.5, z); }
  pa.needsUpdate = true;
  AMB.points.material.opacity = 0.45 + 0.4 * clamp(year / 60);
  // falling leaves from crowns of grown trees
  const live = TREES.filter(tr => tr.g > 0.5);
  for (let i = 0; i < AMB.fl.length; i++) {
    const f = AMB.fl[i], active = i < 8 + year * 0.32 && live.length;
    if (!active) { AMB.fall.setMatrixAt(i, _am.makeScale(0, 0, 0)); continue; }
    const cyc = (t + f.off) / f.per, k = Math.floor(cyc), ph = cyc - k, tr = live[Math.floor(hash(i, k) * live.length)], c = tr.C[Math.floor(hash(k, i, 3) * tr.C.length)];
    if (!c || c.t > tr.g) { AMB.fall.setMatrixAt(i, _am.makeScale(0, 0, 0)); continue; }
    const top = _ap.copy(c.p).applyMatrix4(tr.mesh.matrix), gy = surfaceY(top.x, top.z) + 0.05;
    const tq = Math.floor(ph * f.per * 12) / (f.per * 12), fallT = clamp(tq / 0.75);
    const sw = Math.sin(tq * 14 + f.seed) * 0.6 * fallT;
    _ap.set(top.x + sw + fallT * 1.2, lerp(top.y, gy, fallT), top.z + Math.cos(tq * 11 + f.seed) * 0.4 * fallT);
    _ae.set(fallT < 1 ? Math.sin(st * 9 + f.seed) * 1.2 : -Math.PI / 2, f.seed + tq * 6, fallT < 1 ? Math.cos(st * 7 + f.seed) : 0, 'YXZ'); _aq.setFromEuler(_ae);
    _as.setScalar(ph > 0.92 ? 0 : 1);
    AMB.fall.setMatrixAt(i, _am.compose(_ap, _aq, _as));
  }
  AMB.fall.instanceMatrix.needsUpdate = true;
  // birds: one pass every ~26 seconds
  const bc = t / 26, bk = Math.floor(bc), bp = bc - bk;
  for (let i = 0; i < 7; i++) {
    if (bp > 0.45) { AMB.birds.setMatrixAt(i, _am.makeScale(0, 0, 0)); continue; }
    const s = bp / 0.45, dir = hash(bk) > 0.5 ? 1 : -1, o = AMB.birdOff[i], tt = Math.floor((t + i * 0.04) * 12) / 12;
    _ap.set(dir * lerp(-75, 75, s) + o[0] * dir, 17 + 6 * hash(bk, 2) + o[1] + Math.sin(s * 5) * 1.2, lerp(-20, 30, hash(bk, 5)) + s * 10 + o[2]);
    _ae.set(0, dir > 0 ? Math.PI / 2 : -Math.PI / 2, 0, 'YXZ'); _aq.setFromEuler(_ae);
    _as.set(1.3, 1.3 * Math.sin(tt * 7 + i), 1.3);
    AMB.birds.setMatrixAt(i, _am.compose(_ap, _aq, _as));
  }
  AMB.birds.instanceMatrix.needsUpdate = true;
}

