// ════════════════════════════════════════════════════════════════════
//  THE EXHIBIT — timeline, camera, playback, render loop
// ════════════════════════════════════════════════════════════════════
const CHAPTERS = [[0, 'The Departure'], [10, 'The Silence'], [25, 'The Invasion'], [50, 'The Collapse'], [75, 'The Reclamation'], [100, 'After Us']];
const VIEWS = {
  overview: { p: new V3(56, 41, 79), t: new V3(0, 0.4, 5.5) },
  platform: { p: new V3(15.5, 4.6, 9.5), t: new V3(-3, 3.0, -1.6) },
  woodland: { p: new V3(-38, 11, 16), t: new V3(-4, 3.0, -4.5) },
};
const S = { year: 0, playing: false, dragging: false, cine: false, view: 'overview', camAnim: null, userOrbit: false, lastInteract: performance.now(), shown: -1 };
const LIGHT0 = { sun: col('#ffdcaa'), sunI: 2.6, sky: col('#c4d4dc'), gnd: col('#94795a'), hemiI: 1.2, fog: col('#e2d6bd') };
const LIGHT1 = { sun: col('#ffd89c'), sunI: 2.5, sky: col('#c2d8c4'), gnd: col('#6f7a50'), hemiI: 1.32, fog: col('#d8dcc0') };

const T0 = performance.now(); const tlog = (n) => { (window.__tl = window.__tl || []).push(n + ' ' + Math.round(performance.now() - T0)); };
async function init() {
  await progress(0.02, 'Preparing the paints…');
  buildTextures(); tlog('textures'); await progress(0.12, 'Mixing gouache…');
  buildFoliageAtlas(); buildMaterials(); tlog('atlas'); await progress(0.2, 'Lifting a slice of countryside…');
  buildIsland(); tlog('island'); await progress(0.36, 'Laying the railway…');
  buildRailway(); tlog('rail'); await progress(0.46, 'Setting brick on brick…');
  buildStation(); tlog('station'); await progress(0.6, 'Hanging the canopy…');
  buildPlatform(); tlog('platform'); await progress(0.68, 'Planting the trees…');
  buildTrees(); tlog('trees'); await progress(0.78, 'Sowing a century of seeds…');
  buildVegetation(); tlog('veg'); await progress(0.9, 'Waking the butterflies…');
  buildAmbient(); tlog('ambient');
  document.getElementById('sky').style.backgroundImage = `url(${paintSky(5, '#9fb2bb', '#e3d8c0', '#efe1c4', ['#f6ead2', '#f3d9b5', '#dfe4dc', '#ffffff'])})`;
  document.getElementById('sky2').style.backgroundImage = `url(${paintSky(6, '#9db5ae', '#dfe0c2', '#ecdfbc', ['#f5edd0', '#eef0d6', '#d9e4cf', '#fff6dc'])})`;
  document.getElementById('paper').style.backgroundImage = `url(${paintPaper()})`;
  buildUI();
  onResize();
  applyYear(0, true);
  for (const g of TL) g.apply(0);
  await progress(1, 'Year 0');
  renderer.compile(scene, camera);
  setTimeout(() => document.getElementById('loader').classList.add('done'), 200);
  setTimeout(() => { const h = document.getElementById('hint'); h.style.opacity = 0; }, 9000);
  requestAnimationFrame(loop);
}

// ── year → world ──
let lastTick = -1;
function applyYear(y, force = false) {
  U.uYear.value = y; U.uAge.value = quant(y / 100, 50, 3);
  MAT.ground.userData.u.uLush.value = 0.03 + quant(y / 100, 60, 1) * 0.95;
  const k = smooth(0, 100, y);
  sun.color.copy(LIGHT0.sun).lerp(LIGHT1.sun, k); sun.intensity = lerp(LIGHT0.sunI, LIGHT1.sunI, k);
  hemi.color.copy(LIGHT0.sky).lerp(LIGHT1.sky, k); hemi.groundColor.copy(LIGHT0.gnd).lerp(LIGHT1.gnd, k); hemi.intensity = lerp(LIGHT0.hemiI, LIGHT1.hemiI, k);
  scene.fog.color.copy(LIGHT0.fog).lerp(LIGHT1.fog, k);
  document.getElementById('sky2').style.opacity = k.toFixed(3);
  U.uWind.value = 0.8 + 0.4 * k;
}
function updateWorld(now) {
  const tick = now * 12;
  for (const g of TL) {
    const gt = Math.floor(tick + g.phase * 1.0);
    if (gt !== g._t) { g._t = gt; g.apply(S.year); }
  }
}
function updateClock(t) {
  let h, m, s;
  if (S.year < 1.6) { const d = new Date(); h = d.getHours() % 12; m = d.getMinutes(); s = d.getSeconds(); }
  else { h = 4; m = 17; s = 42; }
  for (const H of PF.hands) {
    const sg = H.sd; // back face mirrored
    H.h.rotation.z = -sg * (h + m / 60) / 12 * TAU; H.m.rotation.z = -sg * (m + s / 60) / 60 * TAU; H.s.rotation.z = -sg * s / 60 * TAU;
  }
}

// ── UI ──
const $ = (id) => document.getElementById(id);
function chapterOf(y) { let c = CHAPTERS[0][1]; for (const [yy, n] of CHAPTERS) if (y >= yy - 0.001) c = n; return c; }
function buildUI() {
  const tr = $('track');
  for (const [yy] of CHAPTERS) { const t = document.createElement('div'); t.className = 'tick'; t.style.left = yy + '%'; t.innerHTML = `<b>${yy}</b>`; t.dataset.y = yy; tr.appendChild(t); }
  const setFromX = (cx) => { const b = tr.getBoundingClientRect(); setYear(clamp((cx - b.left) / b.width) * 100); };
  tr.addEventListener('pointerdown', (e) => { S.dragging = true; tr.classList.add('drag'); tr.setPointerCapture(e.pointerId); if (S.playing) togglePlay(false); setFromX(e.clientX); });
  tr.addEventListener('pointermove', (e) => { if (S.dragging) setFromX(e.clientX); });
  const end = () => { S.dragging = false; tr.classList.remove('drag'); };
  tr.addEventListener('pointerup', end); tr.addEventListener('pointercancel', end);
  // snap to chapter on double-click
  tr.addEventListener('dblclick', (e) => { const b = tr.getBoundingClientRect(), y = (e.clientX - b.left) / b.width * 100; let best = 0; for (const [yy] of CHAPTERS) if (Math.abs(yy - y) < Math.abs(best - y)) best = yy; setYear(best); });
  $('play').onclick = () => togglePlay();
  $('restart').onclick = () => { setYear(0); togglePlay(true); };
  document.querySelectorAll('.vbtn').forEach(b => b.onclick = () => goView(b.dataset.view));
  $('reset').onclick = () => goView('overview');
  $('cine').onclick = () => toggleCine();
  $('exitcine').onclick = () => toggleCine(false);
  $('full').onclick = () => { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.(); else document.exitFullscreen?.(); };
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
    else if (e.code === 'ArrowRight') setYear(Math.min(100, Math.round(S.year) + (e.shiftKey ? 10 : 1)));
    else if (e.code === 'ArrowLeft') setYear(Math.max(0, Math.round(S.year) - (e.shiftKey ? 10 : 1)));
    else if (e.key === 'c' || e.key === 'C') toggleCine();
    else if (e.key === 'f' || e.key === 'F') $('full').click();
    else if (e.key === 'Escape' && S.cine) toggleCine(false);
    else if (e.key === '1') goView('overview'); else if (e.key === '2') goView('platform'); else if (e.key === '3') goView('woodland');
    else if (e.key === 'r' || e.key === 'R') goView('overview');
  });
  const stg = $('stage');
  stg.addEventListener('pointerdown', () => { S.userOrbit = true; S.camAnim = null; stg.classList.add('dragging'); $('hint').style.opacity = 0; markActive(); });
  window.addEventListener('pointerup', () => stg.classList.remove('dragging'));
  stg.addEventListener('wheel', () => { S.camAnim = null; $('hint').style.opacity = 0; }, { passive: true });
  window.addEventListener('pointermove', markActive);
  window.addEventListener('resize', onResize);
  controls.addEventListener('start', () => { S.camAnim = null; });
}
function markActive() { S.lastInteract = performance.now(); document.body.classList.remove('idle'); }
function setYear(y) { S.year = clamp(y, 0, 100); applyYear(S.year); }
function togglePlay(force) {
  S.playing = force ?? !S.playing;
  if (S.playing && S.year >= 99.99) setYear(0);
  S.userOrbit = false;
  $('playicon').innerHTML = S.playing ? '<path d="M3 1.5h2.6v11H3zM8.4 1.5H11v11H8.4z"/>' : '<path d="M3 1.5v11l9-5.5z"/>';
}
function toggleCine(force) {
  S.cine = force ?? !S.cine; document.body.classList.toggle('cinematic', S.cine); $('cine').classList.toggle('active', S.cine);
  if (S.cine) { S.userOrbit = false; if (!S.playing) { if (S.year >= 99.99) setYear(0); togglePlay(true); } }
}
function goView(name) {
  S.view = name; document.querySelectorAll('.vbtn').forEach(b => b.classList.toggle('on', b.dataset.view === name));
  const v = VIEWS[name]; S.camAnim = { t0: performance.now(), dur: 2200, p0: camera.position.clone(), t0v: controls.target.clone(), p1: v.p.clone(), t1: v.t.clone() };
}
function updateUI() {
  const y = S.year, yi = Math.floor(y + 1e-6);
  $('track').querySelector('.knob').style.left = y + '%';
  $('track').querySelector('.fill').style.width = y + '%';
  if (yi !== S.shown) {
    S.shown = yi; $('year').querySelector('.num').textContent = yi; $('mini').querySelector('.y').textContent = 'Year ' + yi;
    const ch = chapterOf(y); const ce = $('track').querySelector('.chapter');
    if (ce.textContent !== ch) { ce.textContent = ch; $('mini').querySelector('.c').textContent = ch; }
    $('track').querySelectorAll('.tick').forEach(t => t.classList.toggle('passed', +t.dataset.y <= y));
  }
}

function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h;
  camera.fov = w / h < 1 ? 34 : 24; camera.updateProjectionMatrix();
}

// ── adaptive resolution ──
let ftAvg = 16, lastAdapt = 0;
function adapt(dt, now) {
  ftAvg = lerp(ftAvg, dt * 1000, 0.05);
  if (now - lastAdapt < 1500) return;
  const maxPR = Math.min(window.devicePixelRatio || 1, 1.75);
  if (ftAvg > 24 && pixelRatio > 0.7) { pixelRatio = Math.max(0.7, pixelRatio - 0.15); renderer.setPixelRatio(pixelRatio); onResize(); lastAdapt = now; }
  else if (ftAvg < 13 && pixelRatio < maxPR) { pixelRatio = Math.min(maxPR, pixelRatio + 0.1); renderer.setPixelRatio(pixelRatio); onResize(); lastAdapt = now; }
}

// ── loop ──
let prev = performance.now();
const PLAY_SECONDS = 40;
function loop() {
  requestAnimationFrame(loop);
  const now = performance.now(), dt = Math.min(0.1, (now - prev) / 1000); prev = now;
  const t = now / 1000;
  if (S.playing) {
    setYear(S.year + dt * 100 / PLAY_SECONDS);
    if (S.year >= 100) { setYear(100); togglePlay(false); }
  }
  // camera transitions & gentle cinematic orbit
  if (S.camAnim) {
    const a = S.camAnim, k = clamp((now - a.t0) / a.dur), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    camera.position.lerpVectors(a.p0, a.p1, e); controls.target.lerpVectors(a.t0v, a.t1, e);
    if (k >= 1) S.camAnim = null;
  }
  controls.autoRotate = S.cine && S.playing && !S.userOrbit && !S.camAnim;
  controls.autoRotateSpeed = 0.35;
  controls.update();
  if (now - S.lastInteract > 6000 && !S.dragging) document.body.classList.add('idle');
  U.uTime.value = t;
  updateWorld(t);
  updateAmbient(t, S.year);
  updateClock(t);
  updateUI();
  renderer.render(scene, camera);
  adapt(dt, now);
}

init().catch(err => { console.error(err); loadMsg.textContent = 'Something went wrong: ' + err.message; });
window.__AFTER_US__ = { S, setYear, goView, TL, scene, camera, renderer, controls, ST, VEG, TREES };

