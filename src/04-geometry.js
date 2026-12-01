// ════════════════════════════════════════════════════════════════════
//  SCULPTING TOOLS — custom geometry, tubes that grow, choreographed parts
// ════════════════════════════════════════════════════════════════════
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// merge [{g, m?:Matrix4, c?:Color|hex}] into one indexed geometry (position, normal, uv, color)
function mergeGeos(list, withColor = false) {
  let nv = 0, ni = 0;
  for (const it of list) { nv += it.g.attributes.position.count; ni += it.g.index ? it.g.index.count : it.g.attributes.position.count; }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), T = new Float32Array(nv * 2), Cc = withColor ? new Float32Array(nv * 3) : null, I = new Uint32Array(ni);
  let vo = 0, io = 0; const v = new V3(), nm = new THREE.Matrix3(), c = new C3();
  for (const it of list) {
    const g = it.g, pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv, ca = g.attributes.color;
    if (it.m) nm.getNormalMatrix(it.m);
    if (withColor && it.c !== undefined) c.set(it.c);
    for (let i = 0; i < pa.count; i++) {
      v.fromBufferAttribute(pa, i); if (it.m) v.applyMatrix4(it.m); P.set([v.x, v.y, v.z], (vo + i) * 3);
      if (na) { v.fromBufferAttribute(na, i); if (it.m) v.applyMatrix3(nm).normalize(); N.set([v.x, v.y, v.z], (vo + i) * 3); }
      if (ua) { T[(vo + i) * 2] = ua.getX(i); T[(vo + i) * 2 + 1] = ua.getY(i); }
      if (withColor) {
        if (ca) { Cc[(vo + i) * 3] = ca.getX(i) * (it.c !== undefined ? c.r : 1); Cc[(vo + i) * 3 + 1] = ca.getY(i) * (it.c !== undefined ? c.g : 1); Cc[(vo + i) * 3 + 2] = ca.getZ(i) * (it.c !== undefined ? c.b : 1); }
        else { const cc = it.c !== undefined ? c : { r: 1, g: 1, b: 1 }; Cc[(vo + i) * 3] = cc.r; Cc[(vo + i) * 3 + 1] = cc.g; Cc[(vo + i) * 3 + 2] = cc.b; }
      }
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) I[io + i] = g.index.getX(i) + vo;
    else for (let i = 0; i < pa.count; i++) I[io + i] = i + vo;
    vo += pa.count; io += g.index ? g.index.count : pa.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3)); out.setAttribute('uv', new THREE.BufferAttribute(T, 2));
  if (withColor) out.setAttribute('color', new THREE.BufferAttribute(Cc, 3));
  out.setIndex(new THREE.BufferAttribute(I, 1));
  return out;
}
const mtx = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new M4().compose(new V3(x, y, z), new Q().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new V3(sx, sy, sz));

// rounded box with gentle hand-made irregularity
function softBox(w, h, d, r = 0.03, seed = 0, wob = 0.0, seg = 1) {
  const g = new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
  if (wob > 0) {
    const p = g.attributes.position, rr = new RNG(seed); const o1 = rr.r(0, 9), o2 = rr.r(0, 9);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x + wob * noise2(y * 3 + o1, z * 3), y + wob * noise2(x * 3 + o2, z * 3 + 4), z + wob * noise2(x * 3, y * 3 + o1)); }
    g.computeVertexNormals();
  }
  return g;
}
// remap uv into [0, s] (for atlases whose first tile sits at origin)
function scaleUV(g, su, sv = su) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return g; }
function tileUVs(g, t) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, t.u0 + uv.getX(i) * t.du, t.v0 + uv.getY(i) * t.dv); return g; }
function vcolor(g, hex) { const c = new C3(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }

// ── tubes with taper, per-ring growth time and optional death year ──
class TubeBatch {
  constructor() { this.P = []; this.N = []; this.T = []; this.C = []; this.D = []; this.H = []; this.quads = []; this.vc = 0; }
  // pts: V3[], o: {r:(s)=>radius, seg, time:(s)=>t, die:(s,p)=>year, hang:(s)=>w, uvU, uvV, flare}
  add(pts, o) {
    const n = pts.length; if (n < 2) return;
    const seg = o.seg || 6, len = [0];
    for (let i = 1; i < n; i++) len.push(len[i - 1] + pts[i].distanceTo(pts[i - 1]));
    const L = len[n - 1] || 1;
    const Tn = [], Nn = [], Bn = [];
    for (let i = 0; i < n; i++) Tn.push(new V3().subVectors(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize());
    let nrm = Math.abs(Tn[0].y) < 0.9 ? new V3(0, 1, 0) : new V3(1, 0, 0);
    nrm = new V3().crossVectors(Tn[0], nrm).normalize();
    for (let i = 0; i < n; i++) {
      if (i > 0) { nrm = nrm.clone().sub(Tn[i].clone().multiplyScalar(nrm.dot(Tn[i]))).normalize(); }
      Nn.push(nrm.clone()); Bn.push(new V3().crossVectors(Tn[i], nrm).normalize());
    }
    const base = this.vc;
    for (let i = 0; i < n; i++) {
      const s = len[i] / L, r = o.r(s, i), P = pts[i];
      const tm = o.time ? o.time(s) : 0, dy = o.die ? o.die(s, P) : 1e9, hg = o.hang ? o.hang(s) : 0;
      for (let j = 0; j <= seg; j++) {
        const a = j / seg * TAU, ca = Math.cos(a), sa = Math.sin(a);
        const dir = new V3().addScaledVector(Nn[i], ca).addScaledVector(Bn[i], sa);
        let rr = r; if (o.flare && s < 0.12) rr *= 1 + o.flare * (1 - s / 0.12) ** 2 * (0.6 + 0.4 * Math.cos(a * 5 + 1));
        this.P.push(P.x + dir.x * rr, P.y + dir.y * rr, P.z + dir.z * rr);
        this.N.push(dir.x, dir.y, dir.z);
        this.T.push(j / seg * (o.uvU || 1), len[i] * (o.uvV || 1));
        this.C.push(P.x, P.y, P.z); this.D.push(dy); this.H.push(hg);
      }
      if (i > 0) {
        for (let j = 0; j < seg; j++) {
          const a = base + (i - 1) * (seg + 1) + j, b = a + seg + 1;
          this.quads.push({ t: tm, i: [a, b, a + 1, b, b + 1, a + 1] });
        }
      }
      this.vc += seg + 1;
    }
  }
  build(sort = true) {
    if (sort) this.quads.sort((a, b) => a.t - b.t);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.T, 2));
    g.setAttribute('aCenter', new THREE.Float32BufferAttribute(this.C, 3));
    g.setAttribute('aDie', new THREE.Float32BufferAttribute(this.D, 1));
    g.setAttribute('aHang', new THREE.Float32BufferAttribute(this.H, 1));
    const idx = new Uint32Array(this.quads.length * 6), times = new Float32Array(this.quads.length);
    this.quads.forEach((q, k) => { idx.set(q.i, k * 6); times[k] = q.t; });
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.userData.times = times;
    return g;
  }
}
// number of indices whose time <= t
function revealCount(times, t) { let lo = 0, hi = times.length; while (lo < hi) { const m = (lo + hi) >> 1; if (times[m] <= t) lo = m + 1; else hi = m; } return lo * 6; }

// ── painted foliage clump: overlapping cards with spherised normals ──
function clumpGeo(seed, tile, o = {}) {
  const r = new RNG(seed), list = [], n = o.cards || 9, T = tileUV(tile);
  for (let i = 0; i < n; i++) {
    const g = new THREE.PlaneGeometry(1, 1, 2, 2); tileUVs(g, T);
    const p = new V3(r.s(), r.s() * 0.55, r.s()).multiplyScalar(o.spread ?? 0.32);
    const m = mtx(p.x, p.y + (o.lift || 0), p.z, r.s() * 1.3 + (o.tiltX || 0), r.n() * TAU, r.s() * 1.3, (o.size || 1) * r.r(0.75, 1.15), (o.size || 1) * r.r(0.75, 1.15) * (o.stretch || 1), 1);
    list.push({ g, m });
  }
  const g = mergeGeos(list);
  // spherise normals around clump centre (blended with up) for soft volumetric shading
  const p = g.attributes.position, nn = g.attributes.normal, v = new V3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.y += 0.15; v.normalize().multiplyScalar(0.65); v.y += 0.55; v.normalize(); nn.setXYZ(i, v.x, v.y, v.z); }
  return g;
}

// ── grass tuft: curved tapered blades with gradient vertex colours ──
function tuftGeo(seed, o) {
  const r = new RNG(seed), P = [], Nn = [], Cc = [], I = []; let vc = 0;
  const cb = new C3(o.base), ct = new C3(o.tip), c2 = new C3(o.tip2 || o.tip);
  for (let b = 0; b < o.blades; b++) {
    const a = r.n() * TAU, lean = r.r(0.15, o.lean || 0.6), h = o.h * r.r(0.55, 1.1), w = o.w * r.r(0.7, 1.2);
    const dx = Math.cos(a), dz = Math.sin(a), ox = r.s() * o.spread, oz = r.s() * o.spread;
    const px = -dz, pz = dx; const tipc = cb.clone().lerp(r.chance(0.3) ? c2 : ct, 1);
    const segs = 4;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs, y = h * t, off = lean * h * t * t, ww = w * (1 - t * 0.92) * 0.5;
      const cx = ox + dx * off, cz = oz + dz * off;
      P.push(cx - px * ww, y, cz - pz * ww, cx + px * ww, y, cz + pz * ww);
      const nrm = new V3(dx * 0.4, 1, dz * 0.4).normalize();
      Nn.push(nrm.x, nrm.y, nrm.z, nrm.x, nrm.y, nrm.z);
      const c = cb.clone().lerp(tipc, Math.pow(t, 0.8)); Cc.push(c.r, c.g, c.b, c.r, c.g, c.b);
      if (s > 0) { const k = vc + (s - 1) * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    vc += (segs + 1) * 2;
    if (o.seed && r.chance(o.seed)) { // oat-like seed head
      const top = new V3(ox + dx * lean * h, h, oz + dz * lean * h);
      for (let k = 0; k < 6; k++) {
        const yy = top.y + 0.04 + k * h * 0.05, s2 = 0.05 * h * (1 - k / 7), cs = new C3(o.seedCol || '#d9c27a');
        const q = [top.x - s2, yy, top.z, top.x + s2, yy + s2 * 0.4, top.z, top.x, yy + s2 * 2.2, top.z + s2 * 0.3];
        P.push(...q); Nn.push(0, 1, 0, 0, 1, 0, 0, 1, 0); for (let j = 0; j < 3; j++) Cc.push(cs.r, cs.g, cs.b);
        I.push(vc, vc + 1, vc + 2); vc += 3;
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(P.length / 3 * 2).fill(0.5), 2));
  g.setIndex(I); return g;
}

// ── irregular rock / ballast stone ──
function rockGeo(seed, o = {}) {
  const r = new RNG(seed), g = new THREE.IcosahedronGeometry(1, o.detail ?? 1), p = g.attributes.position, v = new V3();
  const sx = r.r(0.8, 1.3), sz = r.r(0.8, 1.3), sy = o.flat ?? r.r(0.45, 0.8), ph = r.r(0, 50);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const k = 1 + 0.22 * noise2(v.x * 1.7 + ph, v.y * 1.7 + v.z * 1.3);
    v.multiplyScalar(k); v.x *= sx; v.z *= sz; v.y *= sy; if (v.y < -0.25 * sy) v.y = -0.25 * sy + (v.y + 0.25 * sy) * 0.2;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  // flatten to faceted-but-soft chiselled look
  const ng = g.index ? g.toNonIndexed() : g; ng.computeVertexNormals();
  const out = mergeGeos([{ g: ng }]);
  // soften: average normals of coincident vertices partially
  const n = out.attributes.normal, pp = out.attributes.position, map = new Map();
  for (let i = 0; i < pp.count; i++) { const k = pp.getX(i).toFixed(3) + ',' + pp.getY(i).toFixed(3) + ',' + pp.getZ(i).toFixed(3); const a = map.get(k) || [0, 0, 0, []]; a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); a[3].push(i); map.set(k, a); }
  for (const a of map.values()) { const s = new V3(a[0], a[1], a[2]).normalize(); for (const i of a[3]) { v.set(n.getX(i), n.getY(i), n.getZ(i)).lerp(s, 0.6).normalize(); n.setXYZ(i, v.x, v.y, v.z); } }
  // planar uv
  const uv = out.attributes.uv; for (let i = 0; i < pp.count; i++) uv.setXY(i, pp.getX(i) * 0.4 + 0.5, (pp.getY(i) + pp.getZ(i)) * 0.4 + 0.5);
  return out;
}

// ── choreographed parts: deterministic, reversible decay trajectories ──
const _p = new V3(), _q = new Q(), _s = new V3(), _wp = new V3(), _rq = new Q(), _m = new M4(), _a = new V3(), _b = new V3(), _q0 = new Q();
function evalPart(pt, y) {
  _p.copy(pt.p); _q.copy(pt.q); _s.copy(pt.s);
  const ev = pt.ev; if (!ev) return;
  for (let i = 0; i < ev.length; i++) {
    const e = ev[i]; if (y <= e.y0) continue;
    const raw = lin(e.y0, e.y1, y), t = e.smooth ? raw : quant(raw, e.n || 6, pt.seed + i);
    if (t <= 0) continue;
    switch (e.k) {
      case 'pivot': {
        _wp.copy(e.piv).applyQuaternion(_q).add(_p);
        _rq.setFromAxisAngle(e.axis, e.ang * (e.ease ? Math.pow(t, e.ease) : t));
        _p.sub(_wp).applyQuaternion(_rq).add(_wp); _q.premultiply(_rq); break;
      }
      case 'fall': {
        const tt = Math.pow(t, e.g || 1.6);
        _a.copy(_p); _q0.copy(_q);
        _b.lerpVectors(_a, e.to, 0.5); _b.y = Math.max(_a.y, e.to.y) + (e.h || 0.3);
        const u = 1 - tt; _p.set(u * u * _a.x + 2 * u * tt * _b.x + tt * tt * e.to.x, u * u * _a.y + 2 * u * tt * _b.y + tt * tt * e.to.y, u * u * _a.z + 2 * u * tt * _b.z + tt * tt * e.to.z);
        _q.copy(_q0).slerp(e.toq, tt);
        break;
      }
      case 'move': _p.addScaledVector(e.d, t); break;
      case 'sink': _p.y -= e.d * t; break;
      case 'hide': if (t > 0) _s.set(0, 0, 0); break;
      case 'shrink': _s.multiplyScalar(1 - t); break;
    }
  }
}
class PartSet {
  constructor(geo, mat, parts, o = {}) {
    this.parts = parts; this.mesh = new THREE.InstancedMesh(geo, mat, parts.length);
    this.mesh.castShadow = o.cast ?? true; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    const c = new C3(), tiles = o.atlas ? new Float32Array(parts.length) : null;
    parts.forEach((pt, i) => {
      _m.compose(pt.p, pt.q, pt.s); this.mesh.setMatrixAt(i, _m);
      if (pt.c !== undefined) { c.set(pt.c); this.mesh.setColorAt(i, c); }
      if (tiles) tiles[i] = pt.tile || 0;
    });
    if (tiles) geo.setAttribute('aTile', new THREE.InstancedBufferAttribute(tiles, 1));
    this.dyn = parts.map((p, i) => p.ev && p.ev.length ? i : -1).filter(i => i >= 0);
    this.last = -1;
  }
  apply(y) {
    if (y === this.last || !this.dyn.length) return; this.last = y;
    for (const i of this.dyn) { const pt = this.parts[i]; evalPart(pt, y); _m.compose(_p, _q, _s); this.mesh.setMatrixAt(i, _m); }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
class ObjPart {
  constructor(obj, ev, seed = 1) { this.o = obj; this.pt = { p: obj.position.clone(), q: obj.quaternion.clone(), s: obj.scale.clone(), ev, seed }; this.last = -1; }
  apply(y) { if (y === this.last) return; this.last = y; evalPart(this.pt, y); this.o.position.copy(_p); this.o.quaternion.copy(_q); this.o.scale.copy(_s); this.o.visible = _s.x > 1e-4; }
}
const part = (p, q, s, ev, seed, extra) => Object.assign({ p, q: q || new Q(), s: s || new V3(1, 1, 1), ev: ev || null, seed: seed || 0 }, extra || {});
const qe = (x, y, z) => new Q().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
// rest pose for fallen debris: lying roughly flat on whatever surface is there
function restAt(x, z, lift, r) { return { to: new V3(x, surfaceY(x, z) + lift, z), toq: qe(r.s() * 0.25, r.n() * TAU, (r.chance(0.5) ? 0 : Math.PI / 2) + r.s() * 0.25) }; }

// ── growing instanced plants: stop-motion growth from birth to maturity ──
class GrowSet {
  // items: {p:V3, yaw, s (full scale), b (birth year), m (mature year), d? (death year), tilt?, sy? (vertical scale), seed}
  constructor(geo, mat, items, o = {}) {
    this.items = items; this.mesh = new THREE.InstancedMesh(geo, mat, items.length);
    this.mesh.castShadow = o.cast ?? false; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    this.steps = o.steps || 6; this.min = o.min ?? 0;
    if (o.colors) { const c = new C3(); items.forEach((it, i) => { c.set(it.c || '#ffffff'); this.mesh.setColorAt(i, c); }); }
    this.last = -1; this.settle = o.settle ?? 0.06;
  }
  apply(y) {
    if (y === this.last) return; this.last = y;
    const e = new THREE.Euler(), m = new M4(), q = new Q(), s = new V3();
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i];
      let g = y < it.b ? 0 : quant(lin(it.b, it.m, y), it.n || this.steps, it.seed);
      if (it.g0 !== undefined) g = Math.max(g, it.g0); // already present at year 0
      if (it.d !== undefined && y > it.d) g *= 1 - quant(lin(it.d, it.d + (it.dd || 6), y), 4, it.seed + 3);
      if (g <= 0.001) { m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, m); continue; }
      const f = stepFrac(lin(it.b, it.m, y), it.n || this.steps, it.seed); // settling wobble just after each "frame"
      const wob = g < 1 ? this.settle * Math.exp(-f * 4) * Math.sin(it.seed * 9.1 + Math.floor(y)) : 0;
      e.set((it.tx || 0) + wob + (it.unfold ? (1 - g) * it.unfold : 0), it.yaw, (it.tz || 0) - wob * 0.6, 'YXZ'); q.setFromEuler(e);
      if (it.q) q.premultiply(it.q);
      const sc = it.s * (this.min + (1 - this.min) * g);
      s.set(sc, sc * (it.sy || 1) * (it.hg ? lerp(0.35, 1, g) : 1), sc);
      m.compose(it.p, q, s); this.mesh.setMatrixAt(i, m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

