// ════════════════════════════════════════════════════════════════════
//  PROCEDURAL GOUACHE — a small studio of canvas painting tools
// ════════════════════════════════════════════════════════════════════
function hex2rgb(h) { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
function rgb2hsl([r, g, b]) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0; const l = (mx + mn) / 2; if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; } return [h, s, l]; }
function hsl2css(h, s, l, a = 1) { h = ((h % 1) + 1) % 1; return `hsla(${(h * 360).toFixed(1)},${(clamp(s) * 100).toFixed(1)}%,${(clamp(l) * 100).toFixed(1)}%,${a})`; }
function jit(hex, r, dl = 0.05, ds = 0.05, dh = 0.012, a = 1) { const [h, s, l] = rgb2hsl(hex2rgb(hex)); return hsl2css(h + r.s() * dh, s + r.s() * ds, l + r.s() * dl, a); }
function tone(hex, dl = 0, ds = 0, dh = 0, a = 1) { const [h, s, l] = rgb2hsl(hex2rgb(hex)); return hsl2css(h + dh, s + ds, l + dl, a); }
function mixc(a, b, t) { const A = hex2rgb(a), Bc = hex2rgb(b); return '#' + A.map((v, i) => Math.round(lerp(v, Bc[i], t)).toString(16).padStart(2, '0')).join(''); }

class Painter {
  constructor(w, h, seed, wrap = true) {
    this.c = document.createElement('canvas'); this.c.width = w; this.c.height = h || w;
    this.w = w; this.h = h || w; this.x = this.c.getContext('2d', { willReadFrequently: false }); this.r = new RNG(seed); this.wrap = wrap;
  }
  _w(x, y, rad, fn) { // seamless: repeat draw across edges
    fn(x, y);
    if (!this.wrap) return;
    const W2 = this.w, H2 = this.h, xs = [0], ys = [0];
    if (x - rad < 0) xs.push(W2); if (x + rad > W2) xs.push(-W2);
    if (y - rad < 0) ys.push(H2); if (y + rad > H2) ys.push(-H2);
    for (const dx of xs) for (const dy of ys) if (dx || dy) fn(x + dx, y + dy);
  }
  fill(c) { this.x.fillStyle = c; this.x.fillRect(0, 0, this.w, this.h); return this; }
  // irregular soft-edged pigment blot
  blot(x, y, rad, c, alpha = 1, irr = 0.35, edge = 0) {
    const r = this.r, n = 9 + Math.floor(rad / 6), ph = r.n() * 10, pts = [];
    for (let i = 0; i < n; i++) { const a = i / n * TAU; const k = 1 + irr * (0.6 * Math.sin(a * 2 + ph) + 0.4 * r.s()); pts.push([Math.cos(a) * rad * k, Math.sin(a) * rad * k * r.r(0.7, 1)]); }
    const ctx = this.x;
    this._w(x, y, rad * (1 + irr), (X, Y) => {
      ctx.beginPath();
      for (let i = 0; i <= n; i++) { const p = pts[i % n], q = pts[(i + 1) % n]; const mx = (p[0] + q[0]) / 2 + X, my = (p[1] + q[1]) / 2 + Y; if (i === 0) ctx.moveTo(mx, my); else ctx.quadraticCurveTo(p[0] + X, p[1] + Y, mx, my); }
      ctx.closePath(); ctx.globalAlpha = alpha; ctx.fillStyle = c; ctx.fill();
      if (edge) { ctx.globalAlpha = alpha * edge; ctx.lineWidth = Math.max(1, rad * 0.06); ctx.strokeStyle = 'rgba(40,25,15,.5)'; ctx.stroke(); }
      ctx.globalAlpha = 1;
    });
  }
  // tapered gouache stroke with dry-brush bristle breakup
  stroke(x, y, ang, len, wid, c, alpha = 1, bend = 0, dry = 0.5) {
    const ctx = this.x, r = this.r, ca = Math.cos(ang), sa = Math.sin(ang), nx = -sa, ny = ca;
    const N = 8, top = [], bot = [];
    const b = bend * len * r.s();
    for (let i = 0; i <= N; i++) {
      const t = i / N, along = (t - 0.5) * len, off = b * (4 * t * (1 - t));
      const w = wid * 0.5 * Math.pow(Math.sin(Math.PI * clamp(t * 0.92 + 0.04)), 0.55) * (0.85 + 0.3 * r.n());
      const cx = x + ca * along + nx * off, cy = y + sa * along + ny * off;
      top.push([cx + nx * w, cy + ny * w]); bot.push([cx - nx * w, cy - ny * w]);
    }
    this._w(x, y, len * 0.6 + wid, (X, Y) => {
      const dx = X - x, dy = Y - y;
      ctx.beginPath(); ctx.moveTo(top[0][0] + dx, top[0][1] + dy);
      for (let i = 1; i <= N; i++) ctx.lineTo(top[i][0] + dx, top[i][1] + dy);
      for (let i = N; i >= 0; i--) ctx.lineTo(bot[i][0] + dx, bot[i][1] + dy);
      ctx.closePath(); ctx.globalAlpha = alpha * (1 - dry * 0.45); ctx.fillStyle = c; ctx.fill();
      if (dry > 0) { // bristle streaks
        const nb = 3 + Math.floor(wid / 2.2); ctx.lineCap = 'round';
        for (let k = 0; k < nb; k++) {
          const o = (k / (nb - 1) - 0.5) * wid * 0.8; ctx.beginPath();
          const s0 = r.r(0, 0.3), s1 = r.r(0.6, 1);
          for (let i = 0; i <= 6; i++) { const t = lerp(s0, s1, i / 6), along = (t - 0.5) * len, off = b * (4 * t * (1 - t)) + o; const px = x + ca * along + nx * off + dx, py = y + sa * along + ny * off + dy; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
          ctx.lineWidth = Math.max(0.6, wid * 0.12 * r.r(0.5, 1.4)); ctx.strokeStyle = c; ctx.globalAlpha = alpha * dry * r.r(0.3, 0.9); ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    });
  }
  stipple(x, y, rad, n, c, alpha = 1, s0 = 0.6, s1 = 1.8) {
    const ctx = this.x, r = this.r; ctx.fillStyle = c;
    for (let i = 0; i < n; i++) { const a = r.n() * TAU, d = Math.sqrt(r.n()) * rad, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d, s = r.r(s0, s1); this._w(px, py, s, (X, Y) => { ctx.globalAlpha = alpha * r.r(0.4, 1); ctx.beginPath(); ctx.ellipse(X, Y, s, s * r.r(0.6, 1), r.n() * 3, 0, TAU); ctx.fill(); }); }
    ctx.globalAlpha = 1;
  }
  // paper tooth + pigment granulation, applied to existing pixels
  grain(amt = 10, fiber = 0.5) {
    const ctx = this.x, img = ctx.getImageData(0, 0, this.w, this.h), d = img.data, r = this.r;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const i = (y * this.w + x) * 4; if (d[i + 3] === 0) continue;
      const g = (r.n() - 0.5) * amt + fiber * amt * 0.5 * Math.sin(x * 0.9 + Math.sin(y * 0.23) * 3) * Math.sin(y * 0.7);
      d[i] = clamp(d[i] + g, 0, 255); d[i + 1] = clamp(d[i + 1] + g, 0, 255); d[i + 2] = clamp(d[i + 2] + g * 0.9, 0, 255);
    }
    ctx.putImageData(img, 0, 0); return this;
  }
  tex(repeat = true, srgb = true, aniso = 8) {
    const t = new THREE.CanvasTexture(this.c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
    return t;
  }
}

// tileable value noise (for shader noise texture & terrain masks)
function tileValueNoise(size, period, seed) {
  const r = new RNG(seed), g = new Float32Array(period * period); for (let i = 0; i < g.length; i++) g[i] = r.n();
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const fx = x / size * period, fy = y / size * period, X = Math.floor(fx), Y = Math.floor(fy), tx = fx - X, ty = fy - Y;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const a = g[(Y % period) * period + X % period], b = g[(Y % period) * period + (X + 1) % period], c = g[((Y + 1) % period) * period + X % period], d = g[((Y + 1) % period) * period + (X + 1) % period];
    out[y * size + x] = lerp(lerp(a, b, sx), lerp(c, d, sx), sy);
  }
  return out;
}

const TEX = {};
function buildTextures() {
  // ── brush field: world-space painterly modulation ──
  {
    const p = new Painter(512, 512, 11).fill('rgb(128,128,128)');
    for (let i = 0; i < 1400; i++) { const v = p.r.r(70, 190) | 0; p.stroke(p.r.r(0, 512), p.r.r(0, 512), p.r.pick([0.3, 0.35, 1.9, 2.0]) + p.r.s() * 0.3, p.r.r(24, 80), p.r.r(5, 16), `rgb(${v},${v},${v})`, p.r.r(0.08, 0.25), 0.15, 0.7); }
    p.grain(16, 0.3); TEX.brush = p.tex(true, false);
  }
  // ── noise: R fine, G medium, B coarse ──
  {
    const S = 256, a = tileValueNoise(S, 32, 3), b = tileValueNoise(S, 12, 4), c = tileValueNoise(S, 5, 5), c2 = tileValueNoise(S, 10, 6);
    const data = new Uint8Array(S * S * 4);
    for (let i = 0; i < S * S; i++) { data[i * 4] = a[i] * 255; data[i * 4 + 1] = (b[i] * 0.7 + a[i] * 0.3) * 255; data[i * 4 + 2] = (c[i] * 0.65 + c2[i] * 0.35) * 255; data[i * 4 + 3] = 255; }
    const t = new THREE.DataTexture(data, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; TEX.noise = t;
  }
  U.uBrush.value = TEX.brush; U.uNoise.value = TEX.noise;

  // ── brick faces: 4 variants in a 2x2 atlas, neutral warm so instance colour tints ──
  {
    const p = new Painter(512, 256, 21, false).fill('#e8d2c0');
    for (let v = 0; v < 4; v++) {
      const ox = (v % 2) * 256, oy = Math.floor(v / 2) * 128, r = p.r;
      p.x.save(); p.x.beginPath(); p.x.rect(ox, oy, 256, 128); p.x.clip();
      p.x.fillStyle = jit('#ead3c0', r, 0.03); p.x.fillRect(ox, oy, 256, 128);
      for (let i = 0; i < 18; i++) p.blot(ox + r.r(0, 256), oy + r.r(0, 128), r.r(14, 40), jit(r.pick(['#d9b8a4', '#f3e0cf', '#caa58f', '#e6c7a8']), r, 0.04), r.r(0.25, 0.55), 0.5);
      for (let i = 0; i < 40; i++) p.stroke(ox + r.r(0, 256), oy + r.r(0, 128), r.s() * 0.15, r.r(20, 70), r.r(3, 9), r.pick(['#f6e6d6', '#c29a84', '#d8b39b']), r.r(0.2, 0.45), 0.1, 0.8);
      p.stipple(ox + 128, oy + 64, 150, 220, '#8a5f4c', 0.35, 0.6, 1.6);
      p.stipple(ox + 128, oy + 64, 150, 80, '#fff4e6', 0.5, 0.5, 1.2);
      if (v === 3) { p.blot(ox + r.r(60, 200), oy + r.r(30, 100), 22, '#a9a46a', 0.45); p.stipple(ox + 128, oy + 64, 60, 60, '#c8c27a', 0.6); }
      // painted edge light (top) and pigment shadow (bottom)
      p.stroke(ox + 128, oy + 9, 0, 250, 9, '#fff3e3', 0.5, 0.02, 0.6);
      p.stroke(ox + 128, oy + 121, 0, 250, 10, '#7c5242', 0.45, 0.02, 0.6);
      p.stroke(ox + 6, oy + 64, Math.PI / 2, 120, 8, '#8d6150', 0.35, 0.02, 0.5);
      p.x.restore();
    }
    p.grain(12); TEX.brick = p.tex(false);
  }
  // ── plaster / mortar ──
  {
    const p = new Painter(256, 256, 22).fill('#e9dfca'), r = p.r;
    for (let i = 0; i < 40; i++) p.blot(r.r(0, 256), r.r(0, 256), r.r(10, 50), jit(r.pick(['#d8cdb5', '#f2ead8', '#cdbf9f']), r, 0.03), r.r(0.2, 0.5));
    for (let i = 0; i < 60; i++) p.stroke(r.r(0, 256), r.r(0, 256), r.n() * TAU, r.r(15, 50), r.r(4, 12), r.pick(['#f6f0e1', '#d2c4a6']), 0.3, 0.2, 0.7);
    for (let i = 0; i < 8; i++) { // hairline cracks
      let x = r.r(0, 256), y = r.r(0, 256), a = r.n() * TAU; p.x.beginPath(); p.x.moveTo(x, y);
      for (let k = 0; k < 9; k++) { a += r.s() * 0.6; x += Math.cos(a) * 9; y += Math.sin(a) * 9; p.x.lineTo(x, y); }
      p.x.strokeStyle = 'rgba(110,90,70,.35)'; p.x.lineWidth = 1; p.x.stroke();
    }
    p.grain(10); TEX.plaster = p.tex();
  }
  // ── terracotta roof tile (neutral warm) ──
  {
    const p = new Painter(256, 256, 23, false).fill('#f0d6c4'), r = p.r;
    for (let i = 0; i < 26; i++) p.blot(r.r(0, 256), r.r(0, 256), r.r(16, 50), jit(r.pick(['#e2bca6', '#f7e3d3', '#d6a88f', '#ecc8a6']), r, 0.04), r.r(0.25, 0.5), 0.5);
    for (let i = 0; i < 70; i++) p.stroke(r.r(0, 256), r.r(0, 256), Math.PI / 2 + r.s() * 0.12, r.r(40, 110), r.r(4, 12), r.pick(['#fbeadc', '#c99880', '#e0b597']), r.r(0.15, 0.4), 0.08, 0.8);
    // weathered lower lip & lichen
    p.stroke(128, 246, 0, 250, 16, '#9c6c58', 0.45, 0.05, 0.7);
    p.stroke(128, 10, 0, 250, 10, '#fff2e4', 0.5, 0.05, 0.6);
    for (let i = 0; i < 7; i++) { const x = r.r(20, 236), y = r.r(150, 240); p.blot(x, y, r.r(4, 10), r.pick(['#d9d39a', '#c9b977', '#e8a65a']), 0.75, 0.6); p.stipple(x, y, 12, 12, '#e5dda6', 0.8, 0.6, 1.4); }
    p.grain(12); TEX.tile = p.tex(false);
  }
  // ── weathered timber grain (neutral) ──
  {
    const p = new Painter(512, 128, 24).fill('#d8c8b0'), r = p.r;
    for (let i = 0; i < 14; i++) p.blot(r.r(0, 512), r.r(0, 128), r.r(20, 60), jit(r.pick(['#cbb79a', '#e2d4bf', '#bca688']), r, 0.03), 0.4, 0.6);
    for (let i = 0; i < 220; i++) { const y = r.r(0, 128); p.stroke(r.r(0, 512), y, r.s() * 0.03, r.r(60, 220), r.r(1.2, 4), r.pick(['#a58d70', '#efe4d2', '#8f765b', '#c6b08f']), r.r(0.2, 0.55), 0.02, 0.9); }
    for (let i = 0; i < 4; i++) { const x = r.r(0, 512), y = r.r(20, 108); p.blot(x, y, r.r(4, 8), '#6b5442', 0.7, 0.3); for (let k = 0; k < 4; k++) p.stroke(x + r.s() * 4, y + (k - 1.5) * 4, r.s() * 0.2, 60, 1.5, '#8a7058', 0.4, 0.3, 0.5); }
    for (let i = 0; i < 6; i++) p.stroke(r.r(0, 512), r.r(0, 128), r.s() * 0.02, r.r(40, 140), 1.6, '#5c4636', 0.55, 0.02, 0.3);
    p.grain(10); TEX.wood = p.tex();
  }
  // ── painted timber with peeling paint (colour baked) ──
  const paintedWood = (seed, paint, under = '#a88d6f') => {
    const p = new Painter(256, 256, seed).fill(paint), r = p.r;
    for (let i = 0; i < 40; i++) p.stroke(r.r(0, 256), r.r(0, 256), r.s() * 0.04, r.r(40, 160), r.r(5, 14), jit(paint, r, 0.05, 0.05), 0.4, 0.02, 0.8);
    for (let i = 0; i < 14; i++) { // peel patches revealing grain
      const x = r.r(0, 256), y = r.r(0, 256), w = r.r(8, 30);
      p.blot(x, y, w, under, 0.95, 0.7, 0.6);
      for (let k = 0; k < 5; k++) p.stroke(x + r.s() * w * 0.5, y + r.s() * w * 0.5, r.s() * 0.05, w * 1.2, 1.4, '#6d5644', 0.5, 0.02, 0.3);
      p.stroke(x, y - w * 0.8, 0, w * 1.6, 2, tone(paint, 0.12), 0.6, 0.2, 0.2);
    }
    for (let i = 0; i < 60; i++) p.stroke(r.r(0, 256), r.r(0, 256), r.s() * 0.03, r.r(20, 90), 1.2, tone(paint, -0.12), 0.3, 0.02, 0.4);
    p.grain(12); return p.tex();
  };
  TEX.paintCream = paintedWood(31, '#e9dcbc');
  TEX.paintSage = paintedWood(32, '#7f9a82', '#9c8366');
  TEX.paintOx = paintedWood(33, '#7d3a2c', '#9c8366');
  // ── ashlar stone ──
  {
    const p = new Painter(256, 256, 25, false).fill('#d4cab6'), r = p.r;
    for (let i = 0; i < 30; i++) p.blot(r.r(0, 256), r.r(0, 256), r.r(14, 50), jit(r.pick(['#c6baa2', '#e3dbc9', '#b9ad96', '#d8c9a8']), r, 0.03), r.r(0.3, 0.6), 0.5);
    for (let i = 0; i < 60; i++) p.stroke(r.r(0, 256), r.r(0, 256), 0.6 + r.s() * 0.2, r.r(10, 30), r.r(2, 5), r.pick(['#ece5d6', '#a99c85']), 0.35, 0.1, 0.8);
    p.stipple(128, 128, 180, 500, '#7e7262', 0.4, 0.5, 1.5); p.stipple(128, 128, 180, 200, '#f8f4ea', 0.5, 0.5, 1.2);
    p.stroke(128, 8, 0, 250, 12, '#f5efe2', 0.55, 0.02, 0.6); p.stroke(248, 128, Math.PI / 2, 250, 12, '#8d8170', 0.45, 0.02, 0.6);
    p.stroke(128, 248, 0, 250, 12, '#857866', 0.45, 0.02, 0.6);
    p.grain(12); TEX.stone = p.tex(false);
  }
  // ── rusted metal ──
  {
    const p = new Painter(256, 256, 26).fill('#7d4a33'), r = p.r;
    for (let i = 0; i < 40; i++) p.blot(r.r(0, 256), r.r(0, 256), r.r(8, 40), jit(r.pick(['#9a5634', '#5d3a2c', '#b06a3c', '#6f5a4a', '#c28452']), r, 0.04), r.r(0.4, 0.8), 0.7);
    p.stipple(128, 128, 180, 600, '#c47b45', 0.5, 0.5, 1.6); p.stipple(128, 128, 180, 300, '#3d2a22', 0.5, 0.5, 1.4);
    for (let i = 0; i < 20; i++) p.stroke(r.r(0, 256), r.r(0, 256), Math.PI / 2 + r.s() * 0.1, r.r(20, 70), r.r(2, 5), '#5a3426', 0.35, 0.05, 0.6);
    p.grain(14); TEX.rust = p.tex();
  }
  // ── bark (oak/sycamore) & birch ──
  {
    const p = new Painter(256, 512, 27).fill('#8a7a66'), r = p.r;
    for (let i = 0; i < 30; i++) p.blot(r.r(0, 256), r.r(0, 512), r.r(20, 50), jit(r.pick(['#7a6a57', '#9b8b74', '#6b6052', '#8e8a72']), r, 0.04), 0.45, 0.6);
    for (let i = 0; i < 160; i++) p.stroke(r.r(0, 256), r.r(0, 512), Math.PI / 2 + r.s() * 0.18, r.r(40, 140), r.r(3, 10), r.pick(['#5a4c3e', '#a89880', '#4a3f35', '#b5a78e', '#7c6e5a']), r.r(0.3, 0.6), 0.35, 0.7);
    for (let i = 0; i < 40; i++) p.stroke(r.r(0, 256), r.r(0, 512), Math.PI / 2 + r.s() * 0.1, r.r(50, 160), r.r(2, 4), '#3b3028', 0.6, 0.4, 0.3);
    for (let i = 0; i < 18; i++) { const x = r.r(0, 256), y = r.r(0, 512); p.blot(x, y, r.r(5, 14), r.pick(['#a7ad7c', '#c3c08e', '#8fa070']), 0.6, 0.7); }
    p.grain(12); TEX.bark = p.tex();
    const q = new Painter(256, 512, 28).fill('#e6e0d2'), s = q.r;
    for (let i = 0; i < 30; i++) q.blot(s.r(0, 256), s.r(0, 512), s.r(20, 50), jit(s.pick(['#d9d3c4', '#f1ece1', '#cfc6b2']), s, 0.03), 0.5, 0.5);
    for (let i = 0; i < 90; i++) q.stroke(s.r(0, 256), s.r(0, 512), s.s() * 0.08, s.r(10, 46), s.r(2, 5), s.pick(['#3e3732', '#57504a', '#2f2a26']), s.r(0.5, 0.9), 0.2, 0.5);
    for (let i = 0; i < 30; i++) q.stroke(s.r(0, 256), s.r(0, 512), Math.PI / 2, s.r(30, 90), s.r(3, 8), '#bfb59e', 0.3, 0.2, 0.7);
    q.grain(10); TEX.birch = q.tex();
  }
  // ── soil strata for the island's cut edge ──
  {
    const p = new Painter(1024, 512, 29), r = p.r, x = p.x;
    const bands = [[0, '#4e5a2f'], [0.08, '#5b4632'], [0.3, '#7a5236'], [0.52, '#a8784a'], [0.62, '#8e6040'], [0.82, '#6a4a36'], [1.01, '#4d382c']];
    for (let b = 0; b < bands.length - 1; b++) {
      x.beginPath(); const y0 = bands[b][0] * 512, y1 = bands[b + 1][0] * 512; x.moveTo(0, y1);
      for (let i = 0; i <= 64; i++) { const u = i / 64 * 1024; x.lineTo(u, y0 + (b ? 10 * Math.sin(u * 0.012 + b * 3) + 5 * Math.sin(u * 0.037 + b) : 0)); }
      x.lineTo(1024, 512); x.lineTo(0, 512); x.closePath(); x.fillStyle = bands[b][1]; x.fill();
    }
    for (let i = 0; i < 700; i++) { const y = r.r(30, 512); p.stroke(r.r(0, 1024), y, r.s() * 0.08, r.r(20, 80), r.r(3, 10), jit(r.pick(['#5d4331', '#8c6142', '#a47a50', '#3f3026', '#b89060']), r, 0.04), r.r(0.15, 0.4), 0.2, 0.7); }
    for (let i = 0; i < 90; i++) { const sx = r.r(0, 1024), sy = r.r(60, 500), s = r.r(5, 16); p.blot(sx, sy, s, jit(r.pick(['#b3a58c', '#8f8370', '#c7b897']), r, 0.05), 1, 0.3, 0.7); p.stroke(sx - s * 0.2, sy - s * 0.5, 0, s, s * 0.3, '#efe6d2', 0.5, 0.2, 0.3); }
    for (let i = 0; i < 60; i++) { let px = r.r(0, 1024), py = r.r(10, 60), a = Math.PI / 2 + r.s() * 0.4; x.beginPath(); x.moveTo(px, py); const L = r.r(5, 14); for (let k = 0; k < L; k++) { a += r.s() * 0.35; px += Math.cos(a) * 8; py += Math.sin(a) * 8; x.lineTo(px, py); } x.strokeStyle = r.pick(['#2f241c', '#6e5640', '#3b2e22']); x.globalAlpha = 0.5; x.lineWidth = r.r(1, 3); x.stroke(); x.globalAlpha = 1; }
    for (let i = 0; i < 260; i++) p.stroke(r.r(0, 1024), r.r(0, 20), -Math.PI / 2 + r.s() * 0.4, r.r(10, 26), r.r(2, 4), jit('#6f7d3c', r, 0.06), 0.8, 0.2, 0.3);
    p.grain(14); TEX.soil = p.tex();
  }
  // ── moss tufts ──
  {
    const p = new Painter(256, 256, 30).fill('#6f8240'), r = p.r;
    for (let i = 0; i < 50; i++) p.blot(r.r(0, 256), r.r(0, 256), r.r(10, 34), jit(r.pick(['#5b6e35', '#8fa152', '#4a5c33', '#a2ac5c']), r, 0.04), 0.6, 0.6);
    p.stipple(128, 128, 180, 900, '#b9c46e', 0.6, 0.6, 1.8); p.stipple(128, 128, 180, 600, '#3c4c2a', 0.5, 0.6, 1.8);
    p.grain(12); TEX.moss = p.tex();
  }
  // ── glass ──
  {
    const p = new Painter(128, 128, 34, false).fill('#3f5562'), r = p.r;
    for (let i = 0; i < 10; i++) p.blot(r.r(0, 128), r.r(0, 128), r.r(10, 40), jit(r.pick(['#4c6573', '#33454f', '#5d7684']), r, 0.03), 0.5);
    p.stroke(40, 50, -0.9, 90, 14, '#b9cbd0', 0.45, 0, 0.6); p.stroke(70, 76, -0.9, 60, 6, '#d7e2e0', 0.4, 0, 0.6);
    p.grain(8); TEX.glass = p.tex(false);
  }
  // ── station name board ──
  {
    const p = new Painter(1024, 192, 35, false).fill('#23362f'), r = p.r, x = p.x;
    for (let i = 0; i < 40; i++) p.stroke(r.r(0, 1024), r.r(0, 192), r.s() * 0.02, r.r(80, 300), r.r(6, 16), jit('#2a4038', r, 0.04), 0.4, 0.02, 0.7);
    x.strokeStyle = '#e7dcc0'; x.lineWidth = 7; x.strokeRect(16, 16, 992, 160);
    x.fillStyle = '#efe5cb'; x.font = '600 86px "Palatino Linotype",Palatino,Georgia,serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.save(); x.translate(512, 100); x.scale(1.05, 1); if (x.letterSpacing !== undefined) x.letterSpacing = '8px'; x.fillText('HOLLOWMERE', 0, 0); x.restore();
    for (let i = 0; i < 9; i++) { const px = r.r(0, 1024), py = r.r(0, 192); p.blot(px, py, r.r(6, 20), '#8a6a50', 0.8, 0.7, 0.5); }
    p.grain(14); TEX.sign = p.tex(false);
  }
  // ── small enamel sign ──
  {
    const p = new Painter(512, 160, 36, false).fill('#e9dfc6'), x = p.x, r = p.r;
    x.strokeStyle = '#7d3a2c'; x.lineWidth = 10; x.strokeRect(10, 10, 492, 140);
    x.fillStyle = '#7d3a2c'; x.font = 'italic 62px "Palatino Linotype",Palatino,Georgia,serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Waiting Room', 256, 84);
    for (let i = 0; i < 10; i++) p.blot(r.r(0, 512), r.r(0, 160), r.r(4, 14), r.pick(['#6a4130', '#8e5a3a']), 0.85, 0.7, 0.6);
    p.grain(12); TEX.sign2 = p.tex(false);
  }
  // ── clock face ──
  {
    const p = new Painter(256, 256, 37, false), x = p.x;
    x.fillStyle = '#f1e8d2'; x.beginPath(); x.arc(128, 128, 126, 0, TAU); x.fill();
    p.blot(150, 160, 70, '#e4d6b6', 0.5, 0.5);
    x.strokeStyle = '#2d2a26'; x.lineWidth = 5; x.beginPath(); x.arc(128, 128, 116, 0, TAU); x.stroke();
    x.fillStyle = '#2d2a26'; x.font = '600 30px "Palatino Linotype",Georgia,serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const R = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU - Math.PI / 2; x.save(); x.translate(128 + Math.cos(a) * 90, 128 + Math.sin(a) * 90); x.rotate(a + Math.PI / 2); x.font = `600 ${i % 3 ? 20 : 26}px "Palatino Linotype",Georgia,serif`; x.fillText(R[i], 0, 0); x.restore(); }
    for (let i = 0; i < 60; i++) { const a = i / 60 * TAU; x.beginPath(); x.moveTo(128 + Math.cos(a) * 112, 128 + Math.sin(a) * 112); x.lineTo(128 + Math.cos(a) * 106, 128 + Math.sin(a) * 106); x.lineWidth = i % 5 ? 1.5 : 3; x.stroke(); }
    p.grain(10); TEX.clock = p.tex(false);
  }
}

// ── foliage atlas: 4x2 tiles of 512 painted leaves with alpha ──
function leafPath(ctx, len, wid, lobes = 0, depth = 0.25, tip = 1) {
  ctx.beginPath(); ctx.moveTo(0, 0); const N = 22;
  for (const side of [1, -1]) {
    for (let i = side > 0 ? 1 : N - 1; side > 0 ? i <= N : i >= 0; i += side) {
      const t = i / N; let w = wid * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.75)), tip);
      if (lobes) w *= 1 - depth * (0.5 + 0.5 * Math.cos(t * lobes * TAU));
      ctx.lineTo(t * len, w * side);
    }
  }
  ctx.closePath();
}
function paintCluster(p, ox, oy, S, o) {
  const r = p.r, x = p.x, cx = ox + S / 2, cy = oy + S / 2;
  const leaves = [];
  for (let i = 0; i < o.count; i++) {
    const a = r.n() * TAU, d = Math.pow(r.n(), o.spread || 0.6) * S * 0.36;
    const px = cx + Math.cos(a) * d, py = cy + Math.sin(a) * d * 0.92;
    leaves.push({ px, py, ang: a + r.s() * 0.9 + (o.droop ? 0.9 : 0), sz: o.size * r.r(0.7, 1.2) * (1 - d / S * 0.5) });
  }
  leaves.sort((a, b) => a.py - b.py); // back (top of tile) first? draw lower leaves last = in front
  for (const L of leaves) {
    const shadeT = clamp((L.py - oy) / S); // 0 top .. 1 bottom
    const base = mixc(o.light, o.dark, clamp(shadeT * 0.8 + r.s() * 0.25));
    x.save(); x.translate(L.px, L.py); x.rotate(L.ang);
    leafPath(x, L.sz, L.sz * (o.wide || 0.38), o.lobes || 0, o.depth || 0.25, o.tip || 1);
    x.fillStyle = jit(base, r, 0.045, 0.06, 0.015); x.fill();
    x.lineWidth = 1.2; x.strokeStyle = 'rgba(30,40,20,.35)'; x.stroke();
    // highlight stroke on upper edge, vein
    x.globalAlpha = 0.55; x.strokeStyle = tone(base, 0.13, 0.05); x.lineWidth = L.sz * 0.07;
    x.beginPath(); x.moveTo(L.sz * 0.15, -L.sz * 0.12); x.quadraticCurveTo(L.sz * 0.5, -L.sz * (o.wide || 0.38) * 0.75, L.sz * 0.85, -L.sz * 0.05); x.stroke();
    x.globalAlpha = 0.45; x.strokeStyle = tone(base, -0.12); x.lineWidth = Math.max(1, L.sz * 0.025);
    x.beginPath(); x.moveTo(0, 0); x.lineTo(L.sz * 0.9, 0); x.stroke();
    x.globalAlpha = 1; x.restore();
  }
  if (o.berries) for (let i = 0; i < o.berries; i++) { const a = r.n() * TAU, d = Math.sqrt(r.n()) * S * 0.33; x.fillStyle = r.pick(o.berryCols); x.beginPath(); x.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, r.r(3, 6), 0, TAU); x.fill(); }
}
function buildFoliageAtlas() {
  const S = 512, p = new Painter(S * 4, S * 2, 41, false); const x = p.x, r = p.r;
  x.clearRect(0, 0, S * 4, S * 2);
  // 0 oak — lobed, olive
  paintCluster(p, 0, 0, S, { count: 150, size: 64, light: '#a6b061', dark: '#3c5230', lobes: 3, depth: 0.32, wide: 0.42 });
  // 1 sycamore — broad, deep green
  paintCluster(p, S, 0, S, { count: 80, size: 92, light: '#9caf5a', dark: '#2f4a33', lobes: 2.5, depth: 0.25, wide: 0.55, tip: 0.8 });
  // 2 birch — small, light, yellow-green, droopy
  paintCluster(p, S * 2, 0, S, { count: 230, size: 42, light: '#c6c56a', dark: '#5f7a3c', wide: 0.42, droop: true, spread: 0.5 });
  // 3 hawthorn bush — tiny dark leaves + blossom
  paintCluster(p, S * 3, 0, S, { count: 260, size: 36, light: '#8ea155', dark: '#2f432c', lobes: 3, depth: 0.3, wide: 0.45, berries: 40, berryCols: ['#f1e6d0', '#e9d7c8', '#c25a3c'] });
  // 4 single ivy leaf
  {
    const ox = 0, oy = S, cx = ox + S / 2, cy = oy + S * 0.55; x.save(); x.translate(cx, cy); x.beginPath();
    for (let i = 0; i <= 120; i++) { const a = i / 120 * TAU; const lob = Math.pow(Math.abs(Math.cos(a * 2.5 + Math.PI / 4 * 0)), 1.2); let rr = 150 + 80 * lob; if (Math.abs(Math.sin(a)) > 0.92 && Math.sin(a) > 0) rr *= 0.7; const px = Math.cos(a - Math.PI / 2) * rr, py = Math.sin(a - Math.PI / 2) * rr * 0.92; i ? x.lineTo(px, py) : x.moveTo(px, py); }
    x.closePath(); x.fillStyle = '#34502f'; x.fill(); x.lineWidth = 4; x.strokeStyle = '#22331f'; x.stroke(); x.clip();
    for (let i = 0; i < 30; i++) p.blot(r.s() * 200, r.s() * 200, r.r(20, 70), r.pick(['#3f5f35', '#2b4229', '#4e6e3a', '#5b7f45']), 0.5);
    p.stroke(-60, -90, -0.5, 200, 40, '#7d9a5a', 0.35, 0.2, 0.5);
    x.strokeStyle = '#a9b98a'; x.globalAlpha = 0.65; x.lineWidth = 5;
    for (const a of [-Math.PI / 2, -Math.PI / 2 - 1.1, -Math.PI / 2 + 1.1, -Math.PI / 2 - 2.2, -Math.PI / 2 + 2.2]) { x.beginPath(); x.moveTo(0, 60); x.quadraticCurveTo(Math.cos(a) * 60, Math.sin(a) * 60 + 30, Math.cos(a) * 190, Math.sin(a) * 175); x.stroke(); }
    x.globalAlpha = 1; x.restore();
  }
  // 5 fern frond — vertical, base at bottom
  {
    const ox = S, oy = S, cx = ox + S / 2; x.save();
    for (let i = 0; i < 26; i++) {
      const t = i / 26, y = oy + S * 0.96 - t * S * 0.92, len = 190 * Math.sin(Math.PI * Math.pow(1 - t, 0.7) * 0.95 + 0.08) * (1 - t * 0.55);
      for (const sd of [1, -1]) {
        x.save(); x.translate(cx, y); x.rotate(sd > 0 ? -0.35 : Math.PI + 0.35);
        leafPath(x, len, len * 0.16, Math.max(3, len / 14), 0.35, 0.9);
        x.fillStyle = jit(mixc('#9bb064', '#3e5a34', 0.3 + t * 0.2 + (sd > 0 ? 0 : 0.15)), r, 0.04); x.fill();
        x.globalAlpha = 0.4; x.strokeStyle = '#2a3a22'; x.lineWidth = 1.2; x.stroke(); x.globalAlpha = 1; x.restore();
      }
    }
    x.strokeStyle = '#4f5a30'; x.lineWidth = 7; x.beginPath(); x.moveTo(cx, oy + S); x.lineTo(cx, oy + 30); x.stroke(); x.restore();
  }
  // 6 broad leaf (burdock/hosta)
  {
    const ox = S * 2, oy = S; x.save(); x.translate(ox + S / 2, oy + S - 10); x.rotate(-Math.PI / 2);
    leafPath(x, 480, 200, 0, 0, 0.75); x.fillStyle = '#5e7a3e'; x.fill(); x.save(); x.clip();
    for (let i = 0; i < 30; i++) p.blot(r.r(0, 480), r.s() * 180, r.r(30, 80), r.pick(['#6f8b45', '#4a6835', '#82994f', '#3f5c33']), 0.45);
    p.stroke(240, -70, 0.1, 360, 70, '#a3b56a', 0.3, 0.1, 0.6);
    x.strokeStyle = '#c8cf98'; x.globalAlpha = 0.7; x.lineWidth = 7; x.beginPath(); x.moveTo(0, 0); x.lineTo(470, 0); x.stroke();
    x.lineWidth = 3; for (let i = 1; i < 9; i++) for (const sd of [1, -1]) { x.beginPath(); x.moveTo(i * 50, 0); x.quadraticCurveTo(i * 50 + 40, sd * 70, i * 50 + 80, sd * 170 * Math.sin(Math.PI * i / 10)); x.stroke(); }
    x.restore(); x.globalAlpha = 1; x.restore();
  }
  // 7 single small leaf (fallen leaves / vines) — pale so tint works
  {
    const ox = S * 3, oy = S; x.save(); x.translate(ox + 40, oy + S / 2);
    leafPath(x, 430, 150, 0, 0, 0.85); x.fillStyle = '#e8dcc0'; x.fill(); x.save(); x.clip();
    for (let i = 0; i < 16; i++) p.blot(r.r(0, 430), r.s() * 120, r.r(20, 60), r.pick(['#f3ead6', '#d6c6a4', '#cbb994']), 0.5);
    x.strokeStyle = '#a48f6c'; x.lineWidth = 6; x.beginPath(); x.moveTo(0, 0); x.lineTo(420, 0); x.stroke();
    x.lineWidth = 2.5; for (let i = 1; i < 7; i++) for (const sd of [1, -1]) { x.beginPath(); x.moveTo(i * 55, 0); x.lineTo(i * 55 + 60, sd * 95 * Math.sin(Math.PI * i / 7.5)); x.stroke(); }
    x.restore(); x.restore();
  }
  p.grain(8, 0.2);
  const t = p.tex(false, true, 4); t.premultiplyAlpha = false; TEX.foliage = t;
}
// UV rect of an atlas tile (4x2)
const tileUV = (i) => ({ u0: (i % 4) / 4, v0: 1 - (Math.floor(i / 4) + 1) / 2, du: 0.25, dv: 0.5 });

// painted sky & paper (DOM backgrounds)
function paintSky(seed, top, mid, low, clouds) {
  const p = new Painter(1024, 1024, seed, false), x = p.x, r = p.r;
  const g = x.createLinearGradient(0, 0, 0, 1024); g.addColorStop(0, top); g.addColorStop(0.55, mid); g.addColorStop(1, low);
  x.fillStyle = g; x.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 40; i++) p.blot(r.r(-50, 1074), r.r(100, 900), r.r(60, 200), r.pick(clouds), r.r(0.08, 0.2), 0.6);
  for (let i = 0; i < 300; i++) p.stroke(r.r(0, 1024), r.r(0, 1024), r.s() * 0.15, r.r(80, 260), r.r(10, 40), r.pick(clouds), r.r(0.03, 0.08), 0.1, 0.7);
  p.grain(9, 0.3);
  return p.c.toDataURL('image/jpeg', 0.9);
}
function paintPaper() {
  const p = new Painter(512, 512, 99), x = p.x, r = p.r; p.fill('#ffffff');
  for (let i = 0; i < 2500; i++) { const v = 200 + r.n() * 55; p.stroke(r.r(0, 512), r.r(0, 512), r.n() * TAU, r.r(4, 18), r.r(0.6, 1.6), `rgb(${v},${v - 4},${v - 12})`, 0.25, 0.3, 0.2); }
  p.grain(26, 0.6);
  return p.c.toDataURL('image/png');
}

