// 앱 본체: 렌더러·조명·시점(둘러보기/입체/평면)·꾸미기(선택·이동·회전·추가·삭제)·저장.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { buildShell, PLAN, H } from '../arch/shell.js';
import { CATALOG, CATEGORIES } from '../data/catalog.js';
import { DEFAULT_LAYOUT } from '../data/layout.default.js';
import { PRODUCTS, PRODUCTS_ASOF, BUDGET } from '../data/products.js';
import { contactShadow } from '../core/geo.js';

const $ = s => document.querySelector(s);
const rad = d => d * Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const MOBILE = matchMedia('(pointer:coarse)').matches || innerWidth < 760;
const STORE = 'home3d.layout.v2';
const CUT = 1.36;                       // 입체·평면 보기에서 벽을 자르는 높이(m)
const [BX0, BY0, BX1, BY1] = PLAN.bounds;
const CENTER = new THREE.Vector3((BX0 + BX1) / 200, 0, -(BY0 + BY1) / 200);

const S = { mode: 'doll', edit: false, night: false, quality: MOBILE ? 1 : 2, items: [], sel: null, cat: CATEGORIES[0], magnet: true, dims: true };
let dirty = 3; const invalidate = (n = 2) => { dirty = Math.max(dirty, n); };

// ── 렌더러 ──────────────────────────────────────────────
const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
renderer.localClippingEnabled = false;
const scene = new THREE.Scene();
const rig = new THREE.Group(); scene.add(rig);
const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 80); camera.rotation.order = 'YXZ'; rig.add(camera);
const pmrem = new THREE.PMREMGenerator(renderer);
const baseEnv = pmrem.fromScene(new RoomEnvironment(), 0.03).texture; scene.environment = baseEnv;
// 후처리: 구석·가구 밑 음영(GTAO) → 톤매핑. 화질 '가볍게'에서는 끈다.
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
const gtao = new GTAOPass(scene, camera, 4, 4); composer.addPass(gtao); composer.addPass(new OutputPass());
gtao.updateGtaoMaterial({ radius: 0.5, distanceExponent: 1.4, thickness: 0.4, scale: 1.6, samples: 16, distanceFallOff: 1, screenSpaceRadius: false });
gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 4, radiusExponent: 1, rings: 2, samples: 16 }); gtao.blendIntensity = 0.8;
gtao._overrideVisibility = function () { const cache = this._visibilityCache; this.scene.traverse(o => { if (!o.visible) return; const m = o.material; if (o.isPoints || o.isLine || o.isSprite || o.userData.noAO || (o.isMesh && m && !Array.isArray(m) && (m.transparent || m.isMeshBasicMaterial || m.name?.startsWith('leaf')))) { o.visible = false; cache.push(o); } }); };

const SKY = {};
// 창밖 풍경은 두지 않는다: 밝은 하늘빛만 채운다
const backdrop = null;
for (const [k, a, b] of [['day', '#8fb9e6', '#eef3f7'], ['night', '#0b1020', '#232a3d']]) { const c = document.createElement('canvas'); c.width = 8; c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, a); g.addColorStop(0.5, b); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, 8, 256); const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; SKY[k] = t; }

// ── 집(건축) ─────────────────────────────────────────────
const shell = buildShell(); scene.add(shell.root);
const caps = new THREE.Group(); caps.visible = false; scene.add(caps);
{
  const cm = new THREE.MeshBasicMaterial({ color: '#4a4744' }), wm = new THREE.MeshBasicMaterial({ color: '#f1efea' });
  const cap = (r, m) => { const o = new THREE.Mesh(new THREE.PlaneGeometry((r[2] - r[0]) / 100, (r[3] - r[1]) / 100), m); o.rotation.x = -Math.PI / 2; o.position.set((r[0] + r[2]) / 200, CUT - 0.002, -(r[1] + r[3]) / 200); caps.add(o); };
  PLAN.walls.forEach(r => cap(r, cm)); PLAN.tallSolids.forEach(r => cap(r, wm));
}
const labels = new THREE.Group(); labels.visible = false; scene.add(labels);
for (const r of PLAN.rooms) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96; const x = c.getContext('2d');
  x.font = '600 44px "Apple SD Gothic Neo","Noto Sans KR",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 8; x.strokeStyle = 'rgba(255,253,250,.92)'; x.strokeText(r.nameKo, 128, 48); x.fillStyle = '#44403c'; x.fillText(r.nameKo, 128, 48);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true })); sp.material.map.colorSpace = THREE.SRGBColorSpace;
  sp.scale.set(0.9, 0.34, 1); sp.position.set((r.rect[0] + r.rect[2]) / 200, CUT + 0.05, -(r.rect[1] + r.rect[3]) / 200); sp.renderOrder = 10; labels.add(sp);
}
const clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), CUT);

// ── 조명 ────────────────────────────────────────────────
const sun = new THREE.DirectionalLight('#fff1dc', 3.6); sun.position.set(CENTER.x + 2.6, 6.2, 6.5); sun.target.position.set(CENTER.x, 0, -2.6); scene.add(sun, sun.target);
sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -6.5, right: 6.5, top: 7, bottom: -7, near: 0.5, far: 26 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.025;
const hemi = new THREE.HemisphereLight('#dfeaf5', '#b9a58c', 0.35); scene.add(hemi);
RectAreaLightUniformsLib.init();
const winLights = PLAN.windows.map(w => { const l = new THREE.RectAreaLight('#e6f0ff', 5, (w.x1 - w.x0) / 100, 2.0); l.position.set((w.x0 + w.x1) / 200, 1.3, -0.06); l.lookAt((w.x0 + w.x1) / 200, 1.1, -6); scene.add(l); return l; });
const roomLights = [];
for (const [x, y, warm, power] of [[146, 205, 0, 7], [467, 150, 0, 7], [467, 330, 0, 7], [500, 705, 0, 7], [190, 765, 1, 4], [80, 634, 0, 4]]) {
  const p = new THREE.PointLight(warm ? '#ffdcae' : '#fff0d8', 0, 7.5, 1.6); p.position.set(x / 100, H - 0.25, -y / 100); p.userData.power = power; p.userData.day = y > 450 ? 0.5 : 0.12; scene.add(p); roomLights.push(p);
}
// 배경색은 톤매핑을 거친 뒤에 디자인 색이 되도록 거꾸로 계산해 둔다
function preTone(hex, exposure) {
  const T = new THREE.Color(hex), fit = v => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081);
  const f = c => { const k = exposure / 0.6, r = c[0] * k, g = c[1] * k, b = c[2] * k, a = [fit(0.59719 * r + 0.35458 * g + 0.04823 * b), fit(0.076 * r + 0.90834 * g + 0.01566 * b), fit(0.0284 * r + 0.13383 * g + 0.83777 * b)];
    return [1.60475 * a[0] - 0.53108 * a[1] - 0.07367 * a[2], -0.10208 * a[0] + 1.10813 * a[1] - 0.00605 * a[2], -0.00327 * a[0] - 0.07276 * a[1] + 1.07602 * a[2]].map(v => clamp(v, 0, 1)); };
  const t = [T.r, T.g, T.b]; let c = [...t]; for (let i = 0; i < 600; i++) { const o = f(c); c = c.map((v, j) => Math.max(0, v + (t[j] - o[j]) * 1.2)); }
  return new THREE.Color().setRGB(c[0], c[1], c[2], THREE.LinearSRGBColorSpace);
}
const BG = { day: preTone('#e7e1d8', 0.8), night: preTone('#15161b', 1.0) };
function applyBackground() { const n = S.night; if (backdrop) backdrop.visible = S.mode === 'walk'; scene.background = S.mode === 'walk' ? (n ? SKY.night : SKY.day) : (n ? BG.night : BG.day); document.body.style.background = n ? '#15161b' : '#e7e1d8'; }
function applyLighting() {
  const n = S.night;
  sun.intensity = n ? 0 : 4.2; sun.castShadow = !n; hemi.intensity = n ? 0.02 : 0.12; for (const l of winLights) l.intensity = n ? 0 : 3;
  if (backdrop) backdrop.material.color.set(n ? '#1b2134' : '#ffffff');
   applyBackground();
  renderer.toneMappingExposure = n ? 1.0 : 0.8;
  for (const p of roomLights) p.intensity = p.userData.power * (n ? 1 : p.userData.day);
  for (const l of shell.lights) l.mesh.material.emissiveIntensity = l.mesh.material.userData.baseEmissive * (n ? 1.5 : 0.75);
  for (const it of S.items) if (it.lamp) it.lamp.intensity = n ? it.lamp.userData.power : 0;
  renderer.shadowMap.needsUpdate = true; scheduleBake(); invalidate(3);
}
// 실내 반사·간접광: 거실 한가운데에서 집 안을 둘러 찍어 환경맵으로 쓴다(바닥색·창빛이 가구에 묻어난다)
const cubeRT = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType }), cubeCam = new THREE.CubeCamera(0.08, 80, cubeRT); cubeCam.position.set(4.67, 1.25, -2.6);
let localRT = null, bakeT = 0;
function scheduleBake() { clearTimeout(bakeT); bakeT = setTimeout(bakeEnv, 120); }
function bakeEnv() {
  if (renderer.xr.isPresenting) return; const n = S.night;
  const keep = { clip: renderer.clippingPlanes, ceil: shell.ceil.visible, caps: caps.visible, sel: selBox.visible, lab: labels.visible, bg: scene.background };
  renderer.clippingPlanes = []; shell.ceil.visible = true; caps.visible = false; selBox.visible = false; dimsRoot.visible = false; labels.visible = false; scene.background = n ? SKY.night : SKY.day;
  scene.environment = baseEnv; scene.environmentIntensity = n ? 0.05 : 0.3; if (backdrop && !n) backdrop.material.color.setScalar(3.2);
  renderer.shadowMap.needsUpdate = true; cubeCam.update(renderer, scene);
  const rt = pmrem.fromCubemap(cubeRT.texture), env = rt.texture; localRT?.dispose(); localRT = rt;
  if (backdrop) backdrop.material.color.set(n ? '#1b2134' : '#ffffff');
  renderer.clippingPlanes = keep.clip; shell.ceil.visible = keep.ceil; caps.visible = keep.caps; selBox.visible = keep.sel; dimsRoot.visible = true; labels.visible = keep.lab; scene.background = keep.bg;
  scene.environment = env; scene.environmentIntensity = n ? 0.7 : 0.55; renderer.shadowMap.needsUpdate = true; invalidate(3);
}
const QUAL = [{ pr: 1, sh: 1024, ao: 0 }, { pr: 1.5, sh: 2048, ao: 12 }, { pr: 2, sh: 4096, ao: 16 }];
function applyQuality() {
  const q = QUAL[S.quality]; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, q.pr));
  if (sun.shadow.mapSize.x !== q.sh) { sun.shadow.mapSize.set(q.sh, q.sh); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  if (q.ao) gtao.updateGtaoMaterial({ samples: q.ao });
  renderer.shadowMap.needsUpdate = true; resize();
  document.querySelectorAll('#qual button').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.q === S.quality)));
}
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); camera.aspect = w / h; if (S.edit) syncSheet(); camera.updateProjectionMatrix(); invalidate(3); }
addEventListener('resize', resize);

// ── 가구 ────────────────────────────────────────────────
const itemsRoot = new THREE.Group(); scene.add(itemsRoot);
const METAL_HEX = { brass: '#c8a45c', black: '#1c1d1f', steel: '#c9ccd0', chrome: '#e9ecef', alu: '#b9bcc0', gun: '#4a4d52' };
function footprint(it, x = it.x, y = it.y, rot = it.rot) {              // 회전을 감안한 바닥 사각형(cm)
  const d = CATALOG[it.type].size, dd = it.wm ? 0.07 : d.d, a = rad(rot), c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  const hw = (d.w * c + dd * s) * 50, hd = (d.w * s + dd * c) * 50; return [x - hw, y - hd, x + hw, y + hd];
}
function buildItem(it) {
  const def = CATALOG[it.type]; if (it.obj) itemsRoot.remove(it.obj);
  const o = def.build(it.v || {}); o.userData.item = it; it.obj = o; it.lamp = null;
  if (!def.flat && !it.h && !def.wall) { const cs = contactShadow(def.size.w * 1.25, def.size.d * 1.3, 0.38); cs.position.y = 0.014; o.add(cs); }
  if (o.userData.lamp) { const L = o.userData.lamp, p = new THREE.PointLight(L.color, 0, L.distance || 4, 1.8); p.position.set(L.x || 0, L.y || 1, L.z || 0); p.userData.power = (L.intensity || 1) * 2.2; o.add(p); it.lamp = p; if (S.night) p.intensity = p.userData.power; }
  if (it.wm) o.traverse(c => { if (c.userData.stand) c.visible = false; });
  itemsRoot.add(o); placeItem(it);
}
function placeItem(it) { const def = CATALOG[it.type]; it.obj.position.set(it.x / 100, (it.h || 0) / 100 + (def.wall && !it.h ? def.wall : 0), -it.y / 100); it.obj.rotation.y = rad(it.rot); }
function addItem(d, select = false) {
  if (!CATALOG[d.type]) return null;
  const it = { type: d.type, x: d.x, y: d.y, rot: d.rot || 0, h: d.h || 0, v: { ...(d.v || {}) } }; if (d.wm && CATALOG[d.type].mount) it.wm = 1; if (Number.isFinite(d.z) && d.z) it.z = clamp(Math.round(d.z), -240, 240); S.items.push(it); buildItem(it); if (select) setSel(it); return it;
}
function removeItem(it) { itemsRoot.remove(it.obj); S.items.splice(S.items.indexOf(it), 1); if (S.sel === it) setSel(null); }
const overlap = (a, b, pad = 0) => a[0] < b[2] - pad && a[2] > b[0] + pad && a[1] < b[3] - pad && a[3] > b[1] + pad;
function isFree(it, x = it.x, y = it.y, rot = it.rot) {
  const def = CATALOG[it.type], f = footprint(it, x, y, rot);
  if (f[0] < BX0 - 0.5 || f[1] < BY0 - 0.5 || f[2] > BX1 + 0.5 || f[3] > BY1 + 0.5) return false;
  if (def.wall || def.flat) return true;
  for (const r of shell.colliders) if (overlap(f, r, 0.6)) return false;
  const b0 = it.h || 0, t0 = b0 + def.size.h * 100;                    // 높이가 겹치는 것끼리만 부딪힌다(거실장 위 TV 등)
  for (const o of S.items) { if (o === it) continue; const od = CATALOG[o.type]; if (od.flat || od.wall) continue; const b1 = o.h || 0, t1 = b1 + od.size.h * 100; if (t1 <= b0 + 1 || b1 >= t0 - 1) continue; if (overlap(f, footprint(o), 0.6)) return false; }
  return true;
}
const inside = (r, x, y) => x > r[0] && x < r[2] && y > r[1] && y < r[3];
/** 올려 둔 물건(TV)과 받침 가구 */
const ridersOf = it => !CATALOG[it.type].top ? [] : S.items.filter(o => o !== it && CATALOG[o.type].surface && !o.wm && (o.h || 0) > 0 && inside(footprint(it), o.x, o.y));
const mountH = def => Math.max(55, Math.round(125 - def.size.h * 50));
/** (x,y) 아래에 있는 받침 가구 중 가장 높은 윗면(cm). 없으면 0 */
function topUnder(it, x = it.x, y = it.y) { let h = 0; for (const o of S.items) { const od = CATALOG[o.type]; if (o === it || !od.top || o.h) continue; if (inside(footprint(o), x, y)) h = Math.max(h, Math.round(od.top * 100)); } return h; }
function moveBy(it, dx, dy, riders = []) { for (const o of [it, ...riders]) { o.x += dx; o.y += dy; placeItem(o); } }
/** 받침이 있으면 그 위에, 없으면 바닥에 내려놓는다 */
const CEIL = 230;                                                    // 몰딩 아래까지(cm)
/** 올리기 전 기본 높이: 벽걸이는 기본 걸이 높이, 소품은 받침 윗면(또는 벽걸이 TV 높이), 나머지는 바닥 */
const baseH = it => { const def = CATALOG[it.type]; return def.flat ? 0 : def.wall ? Math.round(def.wall * 100) : def.surface ? (it.wm ? mountH(def) : topUnder(it)) : 0; };
const liftRange = it => { const b = baseH(it); return [-b, Math.max(-b, CEIL - Math.round(CATALOG[it.type].size.h * 100) - b)]; };
function settle() {
  for (const it of S.items) { const def = CATALOG[it.type]; if (def.flat) continue; const [lo, hi] = liftRange(it); it.z = clamp(Math.round(it.z || 0), lo, hi); const h = baseH(it) + it.z;
    if ((it.h || 0) !== h) { it.h = h; buildItem(it); } }
}
/** 고른 가구를 위·아래로 옮긴다(cm). 0이면 기본 높이로 되돌린다 */
function liftSel(step) {
  const it = S.sel; if (!it) return; if (CATALOG[it.type].flat) return hint('러그는 바닥에만 깔 수 있습니다');
  const prev = it.z || 0, [lo, hi] = liftRange(it), z = step === 0 ? 0 : clamp(prev + step, lo, hi);
  if (z === prev) return hint(step === 0 ? '이미 기본 높이입니다' : step > 0 ? '천장에 닿아 더 올릴 수 없습니다' : '바닥에 닿아 더 내릴 수 없습니다');
  const riders = ridersOf(it); it.z = z; settle(); if (!isFree(it)) { it.z = prev; settle(); return hint('그 높이에는 다른 가구가 있어 옮기지 못했습니다'); }
  for (const o of riders) { o.z = 0; } save(); updateSel();
}
/** 벽걸이 가구는 가장 가까운 벽면에 붙인다 */
function nearWall(it, hd = CATALOG[it.type].size.d * 50) {
  const def = CATALOG[it.type], hw = def.size.w * 50; let best = null;
  for (const [x0, y0, x1, y1] of PLAN.walls) for (const [nx, ny] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    let cx, cy; if (nx === 0) { if (x1 - x0 < hw * 2) continue; cx = clamp(it.x, x0 + hw, x1 - hw); cy = (ny > 0 ? y1 : y0) + ny * hd; } else { if (y1 - y0 < hw * 2) continue; cy = clamp(it.y, y0 + hw, y1 - hw); cx = (nx > 0 ? x1 : x0) + nx * hd; }
    if (cx < BX0 + hd || cx > BX1 - hd || cy < BY0 + hd || cy > BY1 - hd || PLAN.walls.some(w => inside(w, cx, cy))) continue;
    const d = Math.hypot(cx - it.x, cy - it.y); if (!best || d < best.d) best = { d, cx, cy, rot: nx === 0 ? (ny > 0 ? 180 : 0) : (nx > 0 ? 90 : 270) };
  }
  return best;
}
function snapWall(it) { if (!CATALOG[it.type].wall) return; const best = nearWall(it); if (best) { it.x = Math.round(best.cx * 2) / 2; it.y = Math.round(best.cy * 2) / 2; it.rot = best.rot; placeItem(it); } }
// ── 자석 ────────────────────────────────────────────────
/** 올려 두는 물건: 가까운 탁자 윗면으로 끌려가 얹히고, TV는 받침이 없으면 가까운 벽에 걸린다 */
function magnetSurface(it) {
  const def = CATALOG[it.type], PULL = 22; let best = null;
  for (const o of S.items) { const od = CATALOG[o.type]; if (o === it || !od.top || o.h) continue; const f = footprint(o), mx = Math.min(def.size.w * 50, (f[2] - f[0]) / 2 - 1), my = Math.min(def.size.d * 50, (f[3] - f[1]) / 2 - 1);
    const cx = clamp(it.x, f[0] + Math.min(mx, 12), f[2] - Math.min(mx, 12)), cy = clamp(it.y, f[1] + Math.min(my, 8), f[3] - Math.min(my, 8)), d = Math.hypot(cx - it.x, cy - it.y);
    if (d <= PULL && (!best || d < best.d)) best = { d, cx, cy, h: Math.round(od.top * 100) }; }
  if (best) { it.x = best.cx; it.y = best.cy; it.h = Math.max(0, best.h + (it.z || 0)); it.wm = 0; return 'top'; }
  if (def.mount) { const w = nearWall(it, 3.5); if (w && w.d <= 45) { it.x = Math.round(w.cx * 2) / 2; it.y = Math.round(w.cy * 2) / 2; it.rot = w.rot; it.h = Math.max(0, mountH(def) + (it.z || 0)); it.wm = 1; return 'wall'; } }
  it.h = Math.max(0, it.z || 0); it.wm = 0; return null;
}
/** 바닥 가구: 벽·붙박이·다른 가구의 면에 12cm 안으로 다가가면 딱 붙는다 */
function magnetEdges(it, skip = []) {
  const SNAP = 12, f = footprint(it); let bx = null, by = null;
  const rects = [...shell.colliders, ...S.items.filter(o => o !== it && !skip.includes(o) && !o.h && !CATALOG[o.type].flat && !CATALOG[o.type].wall && !CATALOG[o.type].surface).map(o => footprint(o))];
  for (const r of rects) {
    if (f[1] < r[3] + SNAP && f[3] > r[1] - SNAP) for (const d of [r[2] - f[0], r[0] - f[2]]) if (Math.abs(d) <= SNAP && (bx === null || Math.abs(d) < Math.abs(bx))) bx = d;
    if (f[0] < r[2] + SNAP && f[2] > r[0] - SNAP) for (const d of [r[3] - f[1], r[1] - f[3]]) if (Math.abs(d) <= SNAP && (by === null || Math.abs(d) < Math.abs(by))) by = d;
  }
  if (bx) it.x += bx; if (by) it.y += by; return bx !== null || by !== null;
}
// 실행취소: 바뀔 때마다 배치 전체를 한 장씩 쌓아 둔다
const HIST = { list: [], i: -1 };
const snapshot = () => JSON.stringify(S.items.map(({ type, x, y, rot, h, v, wm, z }) => ({ type, x, y, rot, h, v, ...(wm ? { wm } : {}), ...(z ? { z } : {}) })));
function histUI() { $('#bUndo').disabled = HIST.i <= 0; $('#bRedo').disabled = HIST.i >= HIST.list.length - 1; }
function histPush(js) { if (HIST.list[HIST.i] === js) return; HIST.list.length = HIST.i + 1; HIST.list.push(js); if (HIST.list.length > 80) HIST.list.shift(); HIST.i = HIST.list.length - 1; histUI(); }
function histGo(step) {
  const i = HIST.i + step; if (i < 0 || i >= HIST.list.length) return; HIST.i = i; setSel(null);
  for (const it of [...S.items]) removeItem(it); for (const d of JSON.parse(HIST.list[i])) addItem(d);
  save(false); histUI(); hint(step < 0 ? '한 단계 되돌렸습니다' : '다시 적용했습니다');
}
function save(record = true) { settle(); scheduleBake(); const js = snapshot(); if (record) histPush(js); try { localStorage.setItem(STORE, js); } catch { /* 저장소를 쓸 수 없는 환경 */ } rebuildWalk(); renderer.shadowMap.needsUpdate = true; invalidate(3); }
function loadLayout(reset = false) {
  for (const it of [...S.items]) removeItem(it);
  let data = null; if (!reset) try { data = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch { data = null; }
  for (const d of (Array.isArray(data) ? data : DEFAULT_LAYOUT)) addItem(d);
  rebuildWalk(); renderer.shadowMap.needsUpdate = true; invalidate(3);
}

// ── 선택 표시 ────────────────────────────────────────────
const selBox = new THREE.Group(); selBox.visible = false; scene.add(selBox);
const selLine = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([0, 1, 2, 3].map(() => new THREE.Vector3())), new THREE.LineBasicMaterial({ color: '#d97706', depthTest: false, transparent: true }));
const selFill = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#d97706', transparent: true, opacity: 0.16, depthTest: false })); selFill.rotation.x = -Math.PI / 2;
const selArrow = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.14, 3), new THREE.MeshBasicMaterial({ color: '#d97706', depthTest: false, transparent: true })); selArrow.rotation.x = Math.PI / 2;
selLine.renderOrder = selFill.renderOrder = selArrow.renderOrder = 20; selBox.add(selFill, selLine, selArrow);
// ── 치수 표시: 고른 가구의 네 면에서 가장 가까운 벽·가구까지 거리 ──
const dimsRoot = new THREE.Group(); scene.add(dimsRoot); const dimTex = new Map();
function dimSprite(text, warn) {
  const key = text + (warn ? '!' : ''); let t = dimTex.get(key);
  if (!t) { const c = document.createElement('canvas'); c.width = 200; c.height = 72; const x = c.getContext('2d'); x.fillStyle = warn ? '#b91c1c' : '#1c1917'; x.beginPath(); x.roundRect(2, 2, 196, 68, 34); x.fill(); x.fillStyle = '#fff'; x.font = '600 36px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 100, 38); t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (dimTex.size > 400) { for (const v of dimTex.values()) v.dispose(); dimTex.clear(); } dimTex.set(key, t); }
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, sizeAttenuation: false })); sp.renderOrder = 22; return sp;
}
/** 네 방향 여유 거리(cm). [방향, 거리, 선 시작, 선 끝] */
function clearances(it) {
  const def = CATALOG[it.type]; if (def.flat || def.wall || def.surface) return [];
  const f = footprint(it), rects = [...shell.colliders, ...S.items.filter(o => o !== it && !o.h && !CATALOG[o.type].flat && !CATALOG[o.type].wall && !CATALOG[o.type].surface).map(o => footprint(o))], out = [];
  const my = (f[1] + f[3]) / 2, mx = (f[0] + f[2]) / 2; let e = BX1, w = BX0, n = BY1, s2 = BY0;
  for (const r of rects) { const oy = Math.min(f[3], r[3]) - Math.max(f[1], r[1]) > 1, ox = Math.min(f[2], r[2]) - Math.max(f[0], r[0]) > 1;
    if (oy) { if (r[0] >= f[2] - 1) e = Math.min(e, r[0]); if (r[2] <= f[0] + 1) w = Math.max(w, r[2]); }
    if (ox) { if (r[1] >= f[3] - 1) n = Math.min(n, r[1]); if (r[3] <= f[1] + 1) s2 = Math.max(s2, r[3]); } }
  for (const [k, d, a, b] of [['e', e - f[2], [f[2], my], [e, my]], ['w', f[0] - w, [f[0], my], [w, my]], ['n', n - f[3], [mx, f[3]], [mx, n]], ['s', f[1] - s2, [mx, f[1]], [mx, s2]]]) out.push([k, Math.max(0, Math.round(d)), a, b]);
  return out;
}
function updateDims() {
  for (const c of [...dimsRoot.children]) { dimsRoot.remove(c); c.geometry?.dispose(); c.material.dispose(); }
  const it = S.sel; if (!it || !S.edit || !S.dims) return;
  const k = Math.tan(rad(S.mode === 'walk' ? walkFov() : FOV[S.mode]) / 2) / Math.tan(rad(19)), y = 0.05;
  for (const [, d, a, b] of clearances(it)) { if (d < 3) continue; const warn = d < 60;
    const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(a[0] / 100, y, -a[1] / 100), new THREE.Vector3(b[0] / 100, y, -b[1] / 100)]), new THREE.LineBasicMaterial({ color: warn ? '#dc2626' : '#1c1917', depthTest: false, transparent: true })); ln.renderOrder = 21; dimsRoot.add(ln);
    const sp = dimSprite(`${d} cm`, warn); sp.scale.set(0.05 * k, 0.018 * k, 1); sp.position.set((a[0] + b[0]) / 200, y + 0.02, -(a[1] + b[1]) / 200); dimsRoot.add(sp); }
}
function updateSel() {
  updateDims();
  const it = S.sel; selBox.visible = !!it; $('#selbar').hidden = !it || !S.edit; if (!it) { invalidate(); return; }
  const def = CATALOG[it.type], w = def.size.w / 2 + 0.03, d = def.size.d / 2 + 0.03, ok = isFree(it), col = ok ? '#d97706' : '#dc2626';
  selLine.geometry.setFromPoints([[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, z]) => new THREE.Vector3(x, 0, z)));
  selFill.scale.set(w * 2, d * 2, 1); selArrow.position.set(0, 0, d + 0.1);
  for (const m of [selLine, selFill, selArrow]) m.material.color.set(col);
  selBox.position.set(it.x / 100, (it.h || 0) / 100 + 0.02, -it.y / 100); selBox.rotation.y = rad(it.rot);
  $('#selbar').classList.toggle('bad', !ok); { const z = it.z || 0; $('#zval').textContent = def.flat ? '' : `바닥에서 ${it.h || 0} cm` + (z ? ` (${z > 0 ? '+' : ''}${z})` : ''); $('#aZ0').disabled = !z; }
  $('#selsize').textContent = ok ? `${Math.round(def.size.w * 100)} × ${Math.round(def.size.d * 100)} × ${Math.round(def.size.h * 100)} cm` : '다른 가구나 벽과 겹칩니다';
  invalidate();
}
function setSel(it) {
  S.sel = it; document.body.classList.toggle('sel', !!it); if (it) {
    const def = CATALOG[it.type]; $('#selname').textContent = def.nameKo;
    const box = $('#selvars'); box.replaceChildren();
    for (const [key, list] of Object.entries(def.variants || {})) {
      const g = document.createElement('div'); g.className = 'vg'; const cur = it.v[key] || list[0].id;
      for (const o of list) { const b = document.createElement('button'); b.className = 'sw'; b.style.background = METAL_HEX[o.color] || o.color; b.setAttribute('aria-label', o.nameKo); b.title = o.nameKo; b.setAttribute('aria-pressed', String(o.id === cur)); b.onclick = () => { it.v[key] = o.id; buildItem(it); setSel(it); save(); }; g.append(b); }
      box.append(g);
    }
    const fam = famList(it.type), sz = $('#selsizes'); sz.replaceChildren(); sz.hidden = fam.length < 2;
    if (fam.length > 1) for (const id of fam) { const b = document.createElement('button'); b.className = 'chip'; b.textContent = CATALOG[id].sizeKo; b.setAttribute('aria-label', CATALOG[id].nameKo); b.setAttribute('aria-pressed', String(id === it.type)); b.onclick = () => { if (id !== it.type) { swapType(it, id); save(); } }; sz.append(b); }
    box.hidden = !box.children.length;
    $('#selz').hidden = !!def.flat;
    const pf = famOf(it.type); $('#aShop').hidden = !PRODUCTS.some(p => famOf(p.type) === pf);
  }
  syncSheet(); updateSel(); if (it && S.edit && S.mode !== 'walk') requestAnimationFrame(() => keepInView(it));
}
/** 고른 가구가 선택 창·목록에 가려지면 보이는 영역 가운데로 화면을 옮긴다 */
function keepInView(it) {
  if (S.sel !== it || gesture?.moved || S.mode === 'walk') return; const sb = $('#selbar').getBoundingClientRect(), sh = $('#sheet').getBoundingClientRect();
  const side = SHORT.matches, top = 72, bottom = side ? innerHeight - 16 : Math.min(sb.height ? sb.top : innerHeight, sh.height ? sh.top : innerHeight) - 24, left = side ? sb.right + 16 : 16, right = side ? sh.left - 16 : innerWidth - 16;
  camera.updateMatrixWorld(); const v = new THREE.Vector3(it.x / 100, (it.h || 0) / 100, -it.y / 100).project(camera), px = (v.x + 1) / 2 * innerWidth, py = (1 - v.y) / 2 * innerHeight;
  if (px >= left && px <= right && py >= top && py <= bottom) return; pan((left + right) / 2 - px, (top + bottom) / 2 - py); trans = null; invalidate(3);
}

// ── 시점 ────────────────────────────────────────────────
const orbit = { az: 0.55, pol: 0.82, dist: 13, target: CENTER.clone() };
const walk = { x: 352, y: 610, yaw: Math.PI, pitch: -0.06, goal: null, stuck: 0 };
const FOV = { walk: 72, doll: 38, plan: 30 };
const walkFov = () => camera.aspect >= 1.2 ? FOV.walk : clamp(2 * Math.atan(Math.tan(rad(37)) / camera.aspect) * 180 / Math.PI, FOV.walk, 100);
let trans = null;                                                     // 시점 전환 보간
function fitDist(fov, pad) { const t = Math.tan(rad(fov) / 2); return Math.max((BY1 - BY0 + pad) / 200 / t, (BX1 - BX0 + pad) / 200 / t / camera.aspect); }
function dollFit() { const t = Math.tan(rad(FOV.doll) / 2); return Math.max(11 / 2 / t, 11.6 / 2 / t / camera.aspect); }
function desiredPose() {
  if (S.mode === 'walk') return { p: new THREE.Vector3(walk.x / 100, 1.52, -walk.y / 100), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(walk.pitch, walk.yaw, 0, 'YXZ')), fov: walkFov() };
  const pol = S.mode === 'plan' ? 0.0006 : orbit.pol, az = S.mode === 'plan' ? 0 : orbit.az;
  const p = new THREE.Vector3(Math.sin(pol) * Math.sin(az), Math.cos(pol), Math.sin(pol) * Math.cos(az)).multiplyScalar(orbit.dist).add(orbit.target);
  const m = new THREE.Matrix4().lookAt(p, orbit.target, new THREE.Vector3(0, 1, 0)); return { p, q: new THREE.Quaternion().setFromRotationMatrix(m), fov: FOV[S.mode] };
}
function applyCamera(dt) {
  const d = desiredPose();
  if (trans) { trans.t = Math.min(1, trans.t + dt / 0.7); const k = 1 - Math.pow(1 - trans.t, 4); camera.position.lerpVectors(trans.p, d.p, k); camera.quaternion.slerpQuaternions(trans.q, d.q, k); camera.fov = trans.fov + (d.fov - trans.fov) * k; if (trans.t >= 1) trans = null; invalidate(); }
  else { camera.position.copy(d.p); camera.quaternion.copy(d.q); camera.fov = d.fov; }
  camera.updateProjectionMatrix();
}
const HINT = { walk: '왼쪽 원으로 걷고, 화면을 끌어 둘러보세요', doll: '끌어서 돌리고, 두 손가락으로 확대·이동', plan: '끌어서 이동, 두 손가락으로 확대', edit: '가구를 누른 채 끌어 옮기세요', editWalk: '걸어 다니며 가구를 누른 채 끌어 옮기세요' };
let hintT = 0; function hint(msg) { const h = $('#hint'); h.textContent = msg; h.classList.add('on'); clearTimeout(hintT); hintT = setTimeout(() => h.classList.remove('on'), 3200); }
function setMode(mode, quiet = false) {
  trans = quiet ? null : { p: camera.position.clone(), q: camera.quaternion.clone(), fov: camera.fov, t: 0 };
  S.mode = mode; const cut = mode !== 'walk';
  if (mode === 'plan') { orbit.target.copy(CENTER); orbit.dist = fitDist(FOV.plan, 150); }
  if (mode === 'doll') orbit.dist = clamp(orbit.dist, 4, dollFit() * 1.3);
  shell.ceil.visible = !cut; caps.visible = cut; labels.visible = mode === 'plan'; renderer.clippingPlanes = cut ? [clipPlane] : [];
  $('#joy').hidden = mode !== 'walk'; walk.goal = null; applyBackground();
  document.querySelectorAll('#modes button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
  renderer.shadowMap.needsUpdate = true; if (!quiet) hint(S.edit ? (mode === 'walk' ? HINT.editWalk : HINT.edit) : HINT[mode]); invalidate(3);
}
const SHORT = matchMedia('(max-height:520px)');
function syncSheet() { document.documentElement.style.setProperty('--sheet-h', S.edit && !SHORT.matches ? $('#sheet').offsetHeight + 'px' : '0px'); applyViewOffset(); }
function applyViewOffset() { const sh = S.edit ? $('#sheet').offsetHeight : 0; if (sh && SHORT.matches) camera.setViewOffset(innerWidth, innerHeight, 124, 0, innerWidth, innerHeight); else if (sh && innerWidth < 900) camera.setViewOffset(innerWidth, innerHeight, 0, Math.round(sh * 0.42), innerWidth, innerHeight); else camera.clearViewOffset(); invalidate(3); }
function setEdit(on, quiet = false) {
  S.edit = on; document.body.classList.toggle('edit', on);
  $('#sheet').hidden = !on; $('#bEdit').setAttribute('aria-pressed', String(on)); $('#editLabel').textContent = on ? '완료' : '꾸미기';
  if (!on) setSel(null); else { renderCards(); if (!quiet) hint(S.mode === 'walk' ? HINT.editWalk : HINT.edit); }
  syncSheet(); updateSel();
}

// ── 걷기 충돌 ────────────────────────────────────────────
let walkRects = [];
const EXTRA_BLOCK = [[144, 872, 226, 883], [555, 8, 566, 76], [113, 866, 150, 872]];
function rebuildWalk() { walkRects = [...shell.colliders, ...EXTRA_BLOCK, ...shell.doors.filter(d => d.userData.door.block && !d.userData.door.isOpen).map(d => d.userData.door.block), ...S.items.filter(it => !it.h && !CATALOG[it.type].flat && !CATALOG[it.type].wall).map(it => footprint(it))]; }
const R = 20;
function blocked(x, y) { if (x < BX0 + R || x > BX1 - R || y < BY0 + R || y > BY1 - R) return true; for (const r of walkRects) if (x > r[0] - R && x < r[2] + R && y > r[1] - R && y < r[3] + R) return true; return false; }
function stepWalk(dx, dy) { let moved = false; if (dx && !blocked(walk.x + dx, walk.y)) { walk.x += dx; moved = true; } if (dy && !blocked(walk.x, walk.y + dy)) { walk.y += dy; moved = true; } return moved; }
function clearLine(x0, y0, x1, y1) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 4); for (let i = 1; i <= n; i++) if (blocked(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n)) return false; return true; }
// 눌러서 이동: 10cm 격자 너비 우선 탐색 → 직선으로 보이는 구간은 합쳐 모퉁이만 남긴다
function findPath(sx, sy, gx, gy) {
  const G = 10, W = Math.ceil((BX1 - BX0) / G), H = Math.ceil((BY1 - BY0) / G), cx = i => BX0 + i * G + 5, cy = j => BY0 + j * G + 5;
  const free = (i, j) => i >= 0 && j >= 0 && i < W && j < H && !blocked(cx(i), cy(j));
  const near = (x, y) => { const i0 = Math.floor((x - BX0) / G), j0 = Math.floor((y - BY0) / G); for (let r = 0; r < 12; r++) { let best = null, bd = 1e9; for (let i = i0 - r; i <= i0 + r; i++) for (let j = j0 - r; j <= j0 + r; j++) if (free(i, j)) { const d = Math.hypot(cx(i) - x, cy(j) - y); if (d < bd) { bd = d; best = [i, j]; } } if (best) return best; } return null; };
  const s = near(sx, sy), g = near(gx, gy); if (!s || !g) return null;
  const prev = new Int32Array(W * H).fill(-1), q = [s[0] + s[1] * W]; prev[q[0]] = q[0]; const end = g[0] + g[1] * W;
  for (let h = 0; h < q.length && prev[end] < 0; h++) { const c = q[h], i = c % W, j = (c - i) / W; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ni = i + di, nj = j + dj, k = ni + nj * W; if (free(ni, nj) && prev[k] < 0) { prev[k] = c; q.push(k); } } }
  if (prev[end] < 0) return null;
  const pts = []; for (let c = end; ; c = prev[c]) { pts.push([cx(c % W), cy((c - c % W) / W)]); if (prev[c] === c) break; } pts.reverse();
  if (!blocked(gx, gy) && clearLine(pts[pts.length - 1][0], pts[pts.length - 1][1], gx, gy)) pts.push([gx, gy]);
  const out = []; let cur = [sx, sy], k = 0;
  while (k < pts.length) { let far = k; for (let m = pts.length - 1; m > k; m--) if (clearLine(cur[0], cur[1], pts[m][0], pts[m][1])) { far = m; break; } out.push({ x: pts[far][0], y: pts[far][1] }); cur = pts[far]; k = far + 1; }
  return out;
}
function walkTo(x, y) { const path = findPath(walk.x, walk.y, x, y); walk.path = path || []; walk.goal = walk.path.shift() || null; walk.stuck = 0; invalidate(); }
function unstick() { if (!blocked(walk.x, walk.y)) return; for (let r = 10; r < 300; r += 10) for (let a = 0; a < 16; a++) { const x = walk.x + Math.cos(a / 16 * 6.283) * r, y = walk.y + Math.sin(a / 16 * 6.283) * r; if (!blocked(x, y)) { walk.x = x; walk.y = y; return; } } }

// ── 입력 ────────────────────────────────────────────────
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function setRay(e) { ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); }
function visibleHit(list) { for (const h of list) { if (renderer.clippingPlanes.length && h.point.y > CUT + 0.001) continue; if (h.object.userData.contact || !h.object.visible) continue; return h; } return null; }
function pickItem(e) { setRay(e); const h = visibleHit(ray.intersectObjects(itemsRoot.children, true)); if (!h) return null; let o = h.object; while (o && !o.userData.item) o = o.parent; return o ? o.userData.item : null; }
function floorPoint(e, h = 0) { setRay(e); const p = new THREE.Vector3(); floorPlane.constant = -h; return ray.ray.intersectPlane(floorPlane, p) ? p : null; }
function findUp(o, key) { while (o) { if (o.userData && o.userData[key]) return o; o = o.parent; } return null; }
function toggleDoor(d, viaMate = false) { const u = d.userData.door; if (u.mate && !viaMate) toggleDoor(u.mate, true); u.isOpen = !u.isOpen; if (u.block) { rebuildWalk(); if (!u.isOpen && S.mode === 'walk') { const b = u.block; if (walk.x > b[0] - R && walk.x < b[2] + R && walk.y > b[1] - R && walk.y < b[3] + R) walk.x = walk.x < (b[0] + b[2]) / 2 ? b[0] - R - 1 : b[2] + R + 1; } } u.anim = { from: u.slide ? d.position.z : d.rotation.y, to: u.slide ? (u.isOpen ? u.open : u.closed) : u.closed + (u.isOpen ? u.open : 0), t: 0 }; anims.add(d); invalidate(); }
const anims = new Set();
function tap(e) {
  if (S.edit) { const it = pickItem(e), had = S.sel; setSel(it); if (it || had || S.mode !== 'walk') return; }
  setRay(e); const h = visibleHit(ray.intersectObjects([shell.root, itemsRoot], true)); if (!h) return;
  const door = findUp(h.object, 'door'); if (door && (S.mode !== 'walk' || h.distance < 3.2)) { toggleDoor(door); return; }
  const tg = findUp(h.object, 'toggle'); if (tg) { const s = tg.userData.toggle.target; s.material = s.material.clone(); s.material.emissiveIntensity = s.material.emissiveIntensity > 0.05 ? 0 : (s.material.userData.baseEmissive || 0.9); invalidate(); return; }
  if (S.mode === 'walk') { const p = floorPoint(e); if (p && h.point.y < 0.4) { walkTo(clamp(p.x * 100, BX0 + R, BX1 - R), clamp(-p.z * 100, BY0 + R, BY1 - R)); } }
}
const ptrs = new Map(); let gesture = null;
canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() }); $('#menu').hidden = true; $('#bMore').setAttribute('aria-expanded', 'false');
  if (ptrs.size === 1) {
    gesture = { type: 'cam', moved: false };
    if (S.edit) { const it = pickItem(e); if (it) { setSel(it); const p = floorPoint(e, (it.h || 0) / 100); gesture = { type: 'drag', it, moved: false, ox: p ? it.x - p.x * 100 : 0, oy: p ? it.y + p.z * 100 : 0, x0: it.x, y0: it.y, r0: it.rot, h0: it.h || 0, w0: it.wm || 0, z0: it.z || 0, mag: undefined, riders: ridersOf(it).map(o => ({ o, dx: o.x - it.x, dy: o.y - it.y })) }; } }
  } else if (ptrs.size === 2) { if (gesture?.type === 'drag' && gesture.moved) { /* 끌던 가구는 그대로 */ } else gesture = { type: 'pinch', moved: true, ...pinchState() }; }
});
function pinchState() { const [a, b] = [...ptrs.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 }; }
function pan(dx, dy) {
  const k = orbit.dist * Math.tan(rad(camera.fov) / 2) * 2 / innerHeight, az = S.mode === 'plan' ? 0 : orbit.az;
  const right = new THREE.Vector3(Math.cos(az), 0, -Math.sin(az)), fwd = new THREE.Vector3(Math.sin(az), 0, Math.cos(az));
  orbit.target.addScaledVector(right, -dx * k).addScaledVector(fwd, -dy * k / Math.max(0.35, Math.cos(S.mode === 'plan' ? 0 : orbit.pol)));
  orbit.target.x = clamp(orbit.target.x, BX0 / 100 - 1, BX1 / 100 + 1); orbit.target.z = clamp(orbit.target.z, -BY1 / 100 - 1, -BY0 / 100 + 1);
}
canvas.addEventListener('pointermove', e => {
  const p = ptrs.get(e.pointerId); if (!p || !gesture) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (Math.hypot(p.x - p.sx, p.y - p.sy) > 7) gesture.moved = true; if (!gesture.moved) return;
  if (gesture.type === 'drag') {
    const it = gesture.it, f = floorPoint(e, gesture.h0 / 100); if (!f) return;
    it.x = Math.round((f.x * 100 + gesture.ox) / 5) * 5; it.y = Math.round((-f.z * 100 + gesture.oy) / 5) * 5; const fp = footprint(it);
    it.x += Math.max(0, BX0 - fp[0]) - Math.max(0, fp[2] - BX1); it.y += Math.max(0, BY0 - fp[1]) - Math.max(0, fp[3] - BY1);
    const dd = CATALOG[it.type]; if (S.magnet) { if (dd.surface) { const was = it.wm, k = magnetSurface(it); if (k !== gesture.mag || !!was !== !!it.wm) { gesture.mag = k; it.obj.traverse(c => { if (c.userData.stand) c.visible = !it.wm; }); } } else if (dd.wall) snapWall(it); else if (!dd.flat) magnetEdges(it, gesture.riders.map(r => r.o)); }
    placeItem(it); for (const r of gesture.riders) { r.o.x = it.x + r.dx; r.o.y = it.y + r.dy; placeItem(r.o); } updateSel();
  } else if (gesture.type === 'pinch' && ptrs.size >= 2) {
    const s = pinchState(); if (S.mode !== 'walk') { orbit.dist = clamp(orbit.dist * gesture.d / Math.max(20, s.d), 2.2, 44); pan(s.cx - gesture.cx, s.cy - gesture.cy); } gesture.d = s.d; gesture.cx = s.cx; gesture.cy = s.cy;
  } else if (gesture.type === 'cam' && ptrs.size === 1) {
    if (S.mode === 'walk') { walk.yaw += dx * 0.0042; walk.pitch = clamp(walk.pitch + dy * 0.0042, -1.2, 1.2); }
    else if (S.mode === 'doll') { orbit.az -= dx * 0.006; orbit.pol = clamp(orbit.pol - dy * 0.005, 0.12, 1.42); }
    else pan(dx, dy);
  }
  trans = null; invalidate();
});
function endPtr(e) {
  const p = ptrs.get(e.pointerId); if (!p) return; ptrs.delete(e.pointerId);
  if (gesture?.type === 'drag' && ptrs.size === 0) { const g = gesture, it = g.it; if (g.moved) { snapWall(it); if (!isFree(it)) { it.x = g.x0; it.y = g.y0; it.rot = g.r0; it.h = g.h0; it.wm = g.w0; it.z = g.z0; placeItem(it); for (const r of g.riders) { r.o.x = it.x + r.dx; r.o.y = it.y + r.dy; placeItem(r.o); } hint('겹치는 자리라 원래 위치로 돌렸습니다'); } else if (g.mag === 'top') hint('가구 위에 올려 두었습니다'); else if (g.mag === 'wall') hint('벽에 걸었습니다'); if (CATALOG[it.type].surface) buildItem(it); save(); updateSel(); } }
  else if (gesture && !gesture.moved && e.type === 'pointerup' && performance.now() - p.t < 450) tap(e);
  if (ptrs.size === 0) gesture = null; else if (ptrs.size === 1 && gesture?.type === 'pinch') gesture = { type: 'cam', moved: true };
}
canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('wheel', e => { e.preventDefault(); if (S.mode !== 'walk') { orbit.dist = clamp(orbit.dist * Math.exp(e.deltaY * 0.0012), 2.2, 44); trans = null; invalidate(); } }, { passive: false });
canvas.addEventListener('contextmenu', e => e.preventDefault());

const joy = { x: 0, y: 0, id: null }, joyEl = $('#joy'), knob = joyEl.firstElementChild;
function joyMove(e) { const r = joyEl.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } joy.x = x; joy.y = y; knob.style.transform = `translate(${x * 33}px,${y * 33}px)`; walk.goal = null; invalidate(); }
joyEl.addEventListener('pointerdown', e => { joyEl.setPointerCapture(e.pointerId); joy.id = e.pointerId; joyMove(e); });
joyEl.addEventListener('pointermove', e => { if (joy.id === e.pointerId) joyMove(e); });
const joyEnd = e => { if (joy.id !== e.pointerId) return; joy.id = null; joy.x = joy.y = 0; knob.style.transform = ''; };
joyEl.addEventListener('pointerup', joyEnd); joyEl.addEventListener('pointercancel', joyEnd);
const keys = new Set();
addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.target.closest?.('button') && (e.code === 'Space' || e.code === 'Enter')) return; if (e.target.closest?.('textarea,input')) return; keys.add(e.code); if (e.code === 'Escape') { setSel(null); openShop(false); openShare(false); openBudget(false); } if (S.sel && S.edit) { if (e.code === 'KeyR') rotateSel(90); if (e.code === 'PageUp') { e.preventDefault(); liftSel(5); } if (e.code === 'PageDown') { e.preventDefault(); liftSel(-5); } if (e.code === 'Delete' || e.code === 'Backspace') { removeItem(S.sel); save(); } } invalidate(); });
addEventListener('keyup', e => keys.delete(e.code));

// ── 꾸미기 조작 ──────────────────────────────────────────
function rotateSel(deg) {
  const it = S.sel; if (!it) return; if (CATALOG[it.type].wall || it.wm) return hint('벽에 건 물건은 벽을 따라 끌어서 옮깁니다');
  const prev = it.rot, riders = ridersOf(it), c = Math.cos(rad(deg)), sn = Math.sin(rad(deg)); it.rot = (it.rot + deg) % 360;
  for (const o of riders) { const dx = o.x - it.x, dy = o.y - it.y; o.x = it.x + dx * c - dy * sn; o.y = it.y + dy * c + dx * sn; o.rot = (o.rot + deg) % 360; placeItem(o); }
  if (!isFree(it) && isFree(it, it.x, it.y, prev)) hint('돌리니 주변과 겹칩니다. 자리를 조금 옮겨 주세요'); placeItem(it); save(); updateSel();
}
// 문 앞·통로는 자동으로 놓는 자리에서 뺀다
const NOGO = [[232, 287, 363, 379], [232, 453, 363, 534]];
for (const d of shell.doors) if (!d.userData.door?.slide) { const p = d.getWorldPosition(new THREE.Vector3()), x = p.x * 100, y = -p.z * 100; NOGO.push([x - 90, y - 90, x + 90, y + 90]); }
function findSpot(it, x, y) { const flat = CATALOG[it.type].flat; for (let r = 0; r <= 500; r += 20) for (let a = 0; a < (r ? 16 : 1); a++) { const px = Math.round((x + Math.cos(a / 16 * 6.283) * r) / 5) * 5, py = Math.round((y + Math.sin(a / 16 * 6.283) * r) / 5) * 5; if (!isFree(it, px, py)) continue; const f = footprint(it, px, py); if (!flat && NOGO.some(z => overlap(f, z))) continue; return [px, py]; } return null; }
function freeSpotNear(it, x, y) { return findSpot(it, x, y) || [x, y]; }
/** 벽에 등을 붙인 채 옆으로 조금 밀어 빈자리를 찾는다 */
function nudge(it, riders = ridersOf(it)) {
  if (isFree(it)) return true; const a = rad(it.rot), ux = Math.cos(a), uy = Math.sin(a);
  for (let k = 5; k <= 90; k += 5) for (const sg of [1, -1]) if (isFree(it, it.x + ux * k * sg, it.y + uy * k * sg)) { moveBy(it, Math.round(ux * k * sg), Math.round(uy * k * sg), riders); return true; }
  return false;
}
// 같은 종류(크기만 다른 것) 묶음과 권장 자리
const famOf = t => CATALOG[t].fam || '#' + t, famList = t => Object.keys(CATALOG).filter(k => CATALOG[k].fam && CATALOG[k].fam === CATALOG[t].fam).sort((a, b) => CATALOG[a].size.w * CATALOG[a].size.h - CATALOG[b].size.w * CATALOG[b].size.h);
const SINGLE = new Set(['tv', 'tvConsole', 'bed', 'sofa', 'rug', 'desk']);
const SLOTS = {}; for (const d of DEFAULT_LAYOUT) (SLOTS[famOf(d.type)] ||= []).push({ x: d.x, y: d.y, rot: d.rot || 0, h: d.h || 0 });
/** 크기·모델만 바꾼다: 자리는 그대로, 등(벽 쪽)을 맞춰 둔다 */
function swapType(it, type) {
  const d0 = CATALOG[it.type].size.d, d1 = CATALOG[type].size.d, a = rad(it.rot), sh = (d1 - d0) * 50, riders = ridersOf(it);
  it.type = type; if (!CATALOG[type].flat && !it.h) { it.x += Math.sin(a) * sh; it.y -= Math.cos(a) * sh; }
  buildItem(it); const moved = !isFree(it), ok = nudge(it, riders); setSel(it);
  if (!ok) hint('이 크기는 지금 자리에 들어가지 않아 겹칩니다. 주변 가구를 옮기거나 작은 크기를 골라 주세요'); else if (moved) hint('크기에 맞춰 자리를 조금 옮겼습니다');
  return ok && !moved;
}
function toSlot(it, used) {
  for (const sl of SLOTS[famOf(it.type)] || []) { if (used?.has(sl)) continue; const keep = [it.x, it.y, it.rot, it.h];
    Object.assign(it, { x: sl.x, y: sl.y, rot: sl.rot, h: sl.h }); if (used || isFree(it)) { used?.add(sl); placeItem(it); return true; } [it.x, it.y, it.rot, it.h] = keep; }
  return false;
}
function addFromCatalog(type) {
  const fam = famOf(type), def = CATALOG[type], old = SINGLE.has(fam) && S.items.find(o => famOf(o.type) === fam);
  if (old) { if (old.type === type) { setSel(old); return hint(`${def.nameKo}는 이미 놓여 있습니다. 하나 더 두려면 복제를 누르세요`); } const clean = swapType(old, type); save(); if (clean) hint(`기존 자리에 ${def.nameKo}로 바꿔 넣었습니다`); return; }
  const tx = clamp(orbit.target.x * 100, 60, BX1 - 60), ty = clamp(-orbit.target.z * 100, 60, BY1 - 60);
  const it = addItem({ type, x: tx, y: ty, rot: 0 });
  if (def.surface && !def.mount) { const tops = S.items.filter(o => CATALOG[o.type].top && !o.h).sort((p, q) => Math.hypot(p.x - tx, p.y - ty) - Math.hypot(q.x - tx, q.y - ty));
    for (const o of tops) { const f = footprint(o), h = Math.round(CATALOG[o.type].top * 100), mw = def.size.w * 50 + 2, md = def.size.d * 50 + 2; it.h = h;
      for (let y = f[3] - md; y >= f[1] + md - 0.01; y -= 6) for (let x = f[0] + mw; x <= f[2] - mw + 0.01; x += 6) if (isFree(it, x, y)) { it.x = Math.round(x); it.y = Math.round(y); it.rot = o.rot; buildItem(it); setSel(it); save(); return hint(`${def.nameKo}를 ${CATALOG[o.type].nameKo} 위에 올렸습니다`); } }
    it.h = 0; }
  if (toSlot(it)) { setSel(it); save(); return hint(`${def.nameKo}를 권장 자리에 놓았습니다`); }
  const sp = findSpot(it, tx, ty); if (sp) [it.x, it.y] = sp; placeItem(it); snapWall(it); setSel(it); save();
  hint(def.wall ? `${def.nameKo}을 가까운 벽에 걸었습니다 — 벽을 따라 끌어 옮기세요` : sp ? `${def.nameKo} 추가 — 끌어서 자리를 잡으세요` : `빈자리가 없어 ${def.nameKo}가 다른 가구와 겹쳐 있습니다. 끌어서 옮겨 주세요`);
}
/** 자동 배치: 고른 가구·색은 두고 자리만 권장 위치로 */
function autoArrange() {
  const used = new Set(); setSel(null);
  for (const it of S.items) toSlot(it, used);
  settle(); let bad = 0, movedN = 0;
  for (const it of S.items) { if (CATALOG[it.type].surface || isFree(it)) continue; if (nudge(it)) { movedN++; continue; } const sp = findSpot(it, it.x, it.y); if (sp) { moveBy(it, sp[0] - it.x, sp[1] - it.y, ridersOf(it)); movedN++; } else bad++; }
  save(); for (const it of S.items) if (CATALOG[it.type].surface && !isFree(it)) bad++;
  hint(bad ? `자동 배치를 했지만 ${bad}개는 자리가 모자라 겹쳐 있습니다. 크기를 줄이거나 하나를 빼 주세요` : movedN ? `자동 배치 완료 — 자리가 모자란 ${movedN}개는 가까운 빈 곳으로 옮겼습니다` : '자동 배치 완료');
}
// 실제 제품·가격 목록
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function openShop(on, fam = null) {
  const box = $('#shop'); box.hidden = !on; if (!on) return; $('#menu').hidden = true; queueMicrotask(() => { let first = null; for (const c of $('#shopList').children) { c.hidden = !!fam && c.dataset.fam !== fam; if (!c.hidden && !first) first = c; } $('#shopAll').hidden = !fam; $('#shopList').scrollTop = 0; });
  $('#shopNote').textContent = `${PRODUCTS_ASOF} 웹 검색으로 확인한 값입니다. 가격은 판매처·카드·시점에 따라 달라지니 구매 전에 출처에서 다시 확인하세요. '미확인'은 검색으로 값을 찾지 못한 항목입니다.`;
  const list = $('#shopList'); if (list.children.length) return;
  for (const p of PRODUCTS) {
    const c = el('article', 'prod'); c.dataset.fam = famOf(p.type); c.append(el('small', '', p.kind), el('h3', '', p.name), el('div', 'mdl', p.model));
    const dl = el('dl'); const row = (k, v, note) => { const dd = el('dd', v ? '' : 'na'); dd.append(el('b', '', v || '미확인')); if (note) dd.append(el('i', '', note)); dl.append(el('dt', '', k), dd); };
    row('크기', p.dims, p.dims ? '' : '제품 상세 사양에서 확인이 필요합니다'); row('구매', p.buy, p.buyNote); row('렌탈·구독', p.rent, p.rentNote); c.append(dl);
    const foot = el('div', 'foot'), links = el('div'); for (const [t, u] of p.src) { const a = el('a', '', t); a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer'; links.append(a); }
    const b = el('button', '', '이 크기로 놓아 보기'); b.onclick = () => { openShop(false); setEdit(true, true); addFromCatalog(p.type); };
    foot.append(links, b); c.append(foot); list.append(c);
  }
}
$('#bShop').onclick = () => openShop(true); $('#aShop').onclick = () => S.sel && openShop(true, famOf(S.sel.type)); $('#shopAll').onclick = () => openShop(true); $('#shopX').onclick = () => openShop(false); $('#shop').addEventListener('pointerdown', e => { if (e.target.id === 'shop') openShop(false); });
$('#bAuto').onclick = () => { autoArrange(); $('#menu').hidden = true; };
$('#bDims').onclick = () => { S.dims = !S.dims; $('#bDims').setAttribute('aria-pressed', String(S.dims)); $('#dimsLabel').textContent = S.dims ? '치수 표시 켜짐' : '치수 표시 꺼짐'; updateSel(); hint(S.dims ? '가구를 고르면 벽·가구까지 거리가 보입니다(60cm 미만은 빨강)' : '치수 표시를 껐습니다'); };
$('#bMag').onclick = () => { S.magnet = !S.magnet; $('#bMag').setAttribute('aria-pressed', String(S.magnet)); $('#magLabel').textContent = S.magnet ? '자석 붙이기 켜짐' : '자석 붙이기 꺼짐'; hint(S.magnet ? '벽·탁자·가구 옆면에 가까이 가면 붙습니다' : '자석을 껐습니다. 자유롭게 놓을 수 있습니다'); };
$('#bUndo').onclick = () => histGo(-1); $('#bRedo').onclick = () => histGo(1);
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); histGo(e.shiftKey ? 1 : -1); } if ((e.ctrlKey || e.metaKey) && e.code === 'KeyY') { e.preventDefault(); histGo(1); } });
$('#aUp').onclick = () => liftSel(5); $('#aDown').onclick = () => liftSel(-5); $('#aZ0').onclick = () => liftSel(0);
$('#aRot').onclick = () => rotateSel(90); $('#aRot15').onclick = () => rotateSel(15);
$('#aDup').onclick = () => { const s = S.sel; if (!s) return; const it = addItem({ ...s, h: 0, wm: 0, z: CATALOG[s.type].surface ? 0 : s.z, v: { ...s.v } }); const sp = findSpot(it, clamp(s.x + 30, 30, BX1 - 30), clamp(s.y - 30, 30, BY1 - 30)); if (sp) [it.x, it.y] = sp; placeItem(it); snapWall(it); setSel(it); save(); if (!sp) hint('빈자리가 없어 복제한 가구가 겹쳐 있습니다. 끌어서 옮겨 주세요'); };
$('#aDel').onclick = () => { if (S.sel) { removeItem(S.sel); save(); } };

// 목록 썸네일: 본 렌더러로 작은 그림을 한 장씩 구워 둔다
const thumbs = new Map(), thumbQueue = []; let thumbRT = null, thumbScene = null, thumbCam = null;
const LUT = new Uint8ClampedArray(256).map((_, i) => Math.round(255 * Math.pow(i / 255, 1 / 2.2)));
function bakeThumb(type) {
  const N = 176; if (!thumbRT) { thumbRT = new THREE.WebGLRenderTarget(N, N, { samples: 4 }); thumbScene = new THREE.Scene(); thumbScene.environment = scene.environment; thumbScene.environmentIntensity = 1.1; const d = new THREE.DirectionalLight('#fff', 2.4); d.position.set(2, 4, 3); thumbScene.add(d); thumbCam = new THREE.PerspectiveCamera(28, 1, 0.05, 50); }
  const def = CATALOG[type], o = def.build({}); thumbScene.add(o);
  if (def.flat) { const fl = new THREE.Mesh(new THREE.BoxGeometry(def.size.w + 0.5, 0.004, def.size.d + 0.5), new THREE.MeshBasicMaterial({ color: '#8f8377' })); fl.position.y = -0.004; o.add(fl); }
  const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2 || 0.5;
  thumbCam.position.copy(c).add(new THREE.Vector3(0.75, def.flat ? 1.1 : 0.55, 1).normalize().multiplyScalar(r / Math.sin(rad(14)) * 1.02)); thumbCam.lookAt(c);
  const cp = renderer.clippingPlanes, bg = new THREE.Color(); renderer.getClearColor(bg); const ba = renderer.getClearAlpha();
  renderer.clippingPlanes = []; renderer.setRenderTarget(thumbRT); renderer.setClearColor('#e9e1d6', 1); renderer.clear(); renderer.render(thumbScene, thumbCam);
  const px = new Uint8Array(N * N * 4); renderer.readRenderTargetPixels(thumbRT, 0, 0, N, N, px); renderer.setRenderTarget(null); renderer.setClearColor(bg, ba); renderer.clippingPlanes = cp; thumbScene.remove(o);
  const cv = document.createElement('canvas'); cv.width = cv.height = N; const x = cv.getContext('2d'), im = x.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let i = 0; i < N * 4; i += 4) { const s = (N - 1 - y) * N * 4 + i, t = y * N * 4 + i; im.data[t] = LUT[px[s]]; im.data[t + 1] = LUT[px[s + 1]]; im.data[t + 2] = LUT[px[s + 2]]; im.data[t + 3] = 255; }
  x.putImageData(im, 0, 0); const url = cv.toDataURL('image/jpeg', 0.82); thumbs.set(type, url); document.querySelectorAll(`.card[data-type="${type}"] .ph`).forEach(ph => { const img = new Image(); img.alt = ''; img.src = url; ph.replaceWith(img); });
}
function renderCards() {
  const cats = $('#cats'); if (!cats.children.length) for (const c of CATEGORIES) { if (!Object.values(CATALOG).some(d => d.cat === c)) continue; const b = document.createElement('button'); b.textContent = c; b.onclick = () => { S.cat = c; renderCards(); }; cats.append(b); }
  [...cats.children].forEach(b => b.setAttribute('aria-pressed', String(b.textContent === S.cat)));
  const box = $('#cards'); box.replaceChildren(); box.scrollLeft = 0;
  for (const d of Object.values(CATALOG).filter(d => d.cat === S.cat)) {
    const b = document.createElement('button'); b.className = 'card'; b.dataset.type = d.id; b.setAttribute('aria-label', `${d.nameKo} 넣기`);
    const t = thumbs.get(d.id); if (t) { const img = new Image(); img.alt = ''; img.src = t; b.append(img); } else { const ph = document.createElement('div'); ph.className = 'ph'; b.append(ph); if (!thumbQueue.includes(d.id)) thumbQueue.push(d.id); }
    const n = document.createElement('b'); n.textContent = d.nameKo; const s = document.createElement('span'); s.textContent = `${Math.round(d.size.w * 100)}×${Math.round(d.size.d * 100)} cm`; b.append(n, s); b.onclick = () => addFromCatalog(d.id); box.append(b);
  }
  invalidate();
}

// ── 화면 버튼 ────────────────────────────────────────────
document.querySelectorAll('#modes button').forEach(b => b.onclick = () => setMode(b.dataset.mode));
$('#bEdit').onclick = () => setEdit(!S.edit);
$('#bNight').onclick = () => { S.night = !S.night; $('#bNight').setAttribute('aria-pressed', String(S.night)); $('#bNight').setAttribute('aria-label', S.night ? '낮 햇빛으로 보기' : '밤 조명으로 보기'); applyLighting(); };
addEventListener('pointerdown', e => { const m = $('#menu'); if (!m.hidden && !e.target.closest('#menu,#bMore')) { m.hidden = true; $('#bMore').setAttribute('aria-expanded', 'false'); armReset(false); } }, true);
$('#bMore').onclick = () => { const m = $('#menu'); m.hidden = !m.hidden; $('#bMore').setAttribute('aria-expanded', String(!m.hidden)); armReset(false); };
document.querySelectorAll('#qual button').forEach(b => b.onclick = () => { S.quality = +b.dataset.q; applyQuality(); });
// ── 예산 가안: 놓인 가구마다 낮은 값~높은 값을 더한다 ──
const won = v => v >= 10000 ? `${Math.floor(v / 10000)}억 ${Math.round(v % 10000).toLocaleString('ko-KR')}만` : `${(Math.round(v * 10) / 10).toLocaleString('ko-KR')}만`;
const range = (lo, hi) => lo === hi ? `${won(lo)} 원` : `${won(lo)} ~ ${won(hi)} 원`;
function budget() {
  const rows = new Map(); for (const it of S.items) { const b = BUDGET[it.type]; if (!b) continue; const r = rows.get(it.type) || { type: it.type, n: 0, b }; r.n++; rows.set(it.type, r); }
  const list = [...rows.values()].sort((p, q) => q.b.hi * q.n - p.b.hi * p.n); let lo = 0, hi = 0, rent = 0, rlo = 0, rhi = 0, rn = 0, okN = 0;
  for (const r of list) { lo += r.b.lo * r.n; hi += r.b.hi * r.n; if (r.b.ok) okN += r.n; if (r.b.rent) { rent += r.b.rent * r.n; rlo += r.b.lo * r.n; rhi += r.b.hi * r.n; rn += r.n; } }
  return { list, lo, hi, rent, rlo, rhi, rn, okN, n: list.reduce((a, r) => a + r.n, 0) };
}
function openBudget(on) {
  $('#budget').hidden = !on; if (!on) return; $('#menu').hidden = true; const B = budget(), sum = $('#budgetSum'), list = $('#budgetList'); sum.replaceChildren(); list.replaceChildren();
  sum.append(el('span', '', `지금 놓인 가구·가전 ${B.n}개를 모두 살 때`), el('b', '', `약 ${range(B.lo, B.hi)}`));
  if (B.rn) sum.append(el('span', '', `가전 ${B.rn}개를 렌탈·구독으로 돌리면: 월 약 ${Math.round(B.rent * 10000).toLocaleString('ko-KR')}원 + 나머지 구매 약 ${range(B.lo - B.rlo, B.hi - B.rhi)}`));
  $('#budgetNote').textContent = `가안입니다. '확인가'는 ${PRODUCTS_ASOF} 웹 검색으로 확인한 실제 제품 판매가(${B.okN}개), '어림값'은 확인하지 않은 보급형~중상급 예시 범위입니다. 배송·설치비, 붙박이 가전, 침구·커튼·조명 공사는 빠져 있습니다.`;
  for (const r of B.list) { const row = el('div', 'brow'), nm = el('b', '', CATALOG[r.type].nameKo + (r.n > 1 ? ` × ${r.n}` : '')), sm = el('small'), tag = el('span', 'tag' + (r.b.ok ? ' ok' : ''), r.b.ok ? '확인가' : '어림값');
    sm.append(tag, `${r.b.basis} 기준` + (r.b.rent ? ` · 렌탈 월 ${Math.round(r.b.rent * r.n * 10000).toLocaleString('ko-KR')}원` : '')); row.append(nm, el('span', 'amt', range(r.b.lo * r.n, r.b.hi * r.n)), sm); list.append(row); }
  if (!B.n) list.append(el('div', 'brow', '놓인 가구가 없습니다'));
}
$('#bBudget').onclick = () => openBudget(true); $('#budgetX').onclick = () => openBudget(false); $('#budget').addEventListener('pointerdown', e => { if (e.target.id === 'budget') openBudget(false); });
// ── 배치 공유: 배치를 짧은 코드로 바꿔 주고받는다(서버 없음) ──
const shareCode = () => 'HOME1.' + btoa(unescape(encodeURIComponent(JSON.stringify(S.items.map(i => [i.type, i.x, i.y, i.rot, i.h || 0, i.v || {}, i.wm ? 1 : 0, i.z || 0]))))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function parseShare(code) {
  const m = String(code).replace(/\s+/g, '').match(/HOME1\.([A-Za-z0-9_-]+)/); if (!m) return null;
  try { const arr = JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, '+').replace(/_/g, '/'))))); if (!Array.isArray(arr) || arr.length > 200) return null;
    const out = []; for (const r of arr) { if (!Array.isArray(r) || !Object.hasOwn(CATALOG, r[0]) || ![r[1], r[2], r[3], r[4]].every(Number.isFinite)) return null; const v = {}; if (r[5] && typeof r[5] === 'object') for (const [k, x] of Object.entries(r[5])) if (typeof x === 'string' && x.length < 24 && k.length < 24) v[k] = x;
      out.push({ type: r[0], x: clamp(r[1], BX0, BX1), y: clamp(r[2], BY0, BY1), rot: ((r[3] % 360) + 360) % 360, h: clamp(r[4], 0, 240), v, wm: r[6] ? 1 : 0, z: Number.isFinite(r[7]) ? clamp(r[7], -240, 240) : 0 }); } return out; } catch { return null; }
}
function applyShare(code) { const d = parseShare(code); if (!d) return false; setSel(null); for (const it of [...S.items]) removeItem(it); for (const x of d) addItem(x); save(); return true; }
const SLOTS_KEY = 'home3d.slots.v1';
function readSlots() { let a = null; try { a = JSON.parse(localStorage.getItem(SLOTS_KEY) || 'null'); } catch { a = null; } const out = [null, null, null]; if (Array.isArray(a)) for (let i = 0; i < 3; i++) if (a[i] && typeof a[i].code === 'string' && parseShare(a[i].code)) out[i] = { code: a[i].code, t: Number(a[i].t) || 0 }; return out; }
function writeSlot(i, v) { const a = readSlots(); a[i] = v; try { localStorage.setItem(SLOTS_KEY, JSON.stringify(a)); return true; } catch { return false; } }
function renderSlots() {
  const box = $('#slots'), a = readSlots(); box.replaceChildren();
  a.forEach((sl, i) => { const row = el('div', 'slot'), tx = el('div'), n = sl ? parseShare(sl.code).length : 0, d = sl && sl.t ? new Date(sl.t) : null;
    tx.append(el('b', '', `안 ${i + 1}`), el('small', '', sl ? `가구 ${n}개` + (d ? ` · ${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : '') : '비어 있음'));
    const bs = el('button', '', sl ? '덮어쓰기' : '여기에 저장'), bl = el('button', '', '불러오기'); bl.disabled = !sl;
    bs.onclick = () => { if (sl && !bs.classList.contains('arm')) { bs.classList.add('arm'); bs.textContent = '한 번 더'; return; } const ok = writeSlot(i, { code: shareCode(), t: Date.now() }); renderSlots(); $('#shareMsg').textContent = ok ? `지금 배치를 안 ${i + 1}에 저장했습니다.` : '이 환경에서는 저장소를 쓸 수 없어 저장하지 못했습니다. 아래 코드를 복사해 보관하세요.'; };
    bl.onclick = () => { if (applyShare(sl.code)) { openShare(false); hint(`안 ${i + 1}을 불러왔습니다. 되돌리려면 실행취소를 누르세요`); } };
    row.append(tx, bs, bl); box.append(row); });
}
function openShare(on) { $('#share').hidden = !on; if (!on) return; $('#menu').hidden = true; renderSlots(); $('#shareCode').value = shareCode(); $('#shareIn').value = ''; $('#shareMsg').textContent = ''; }
$('#bShare').onclick = () => openShare(true); $('#shareX').onclick = () => openShare(false); $('#share').addEventListener('pointerdown', e => { if (e.target.id === 'share') openShare(false); });
$('#shareCopy').onclick = async () => { const t = $('#shareCode'); t.focus(); t.select(); let ok = false; try { await navigator.clipboard.writeText(t.value); ok = true; } catch { try { ok = document.execCommand('copy'); } catch { ok = false; } } $('#shareMsg').textContent = ok ? '복사했습니다. 메신저에 붙여넣어 보내세요.' : '자동 복사가 막혀 있습니다. 코드가 선택돼 있으니 길게 눌러 복사하세요.'; };
$('#shareLoad').onclick = () => { if (applyShare($('#shareIn').value)) { openShare(false); hint('받은 배치로 바꿨습니다. 되돌리려면 실행취소를 누르세요'); } else $('#shareMsg').textContent = '코드를 읽지 못했습니다. HOME1. 으로 시작하는 코드 전체를 붙여넣어 주세요.'; };
if (location.hash.startsWith('#HOME1.')) queueMicrotask(() => { if (applyShare(location.hash.slice(1))) hint('공유받은 배치를 불러왔습니다'); });
let resetArmed = false; function armReset(on) { resetArmed = on; $('#bReset span').textContent = on ? '한 번 더 누르면 초기화합니다' : '처음 배치로 되돌리기'; }
$('#bReset').onclick = () => { if (!resetArmed) return armReset(true); armReset(false); setSel(null); loadLayout(true); save(); $('#menu').hidden = true; hint('처음 배치로 되돌렸습니다'); };

// ── WebXR (지원 기기에서만 단추가 보인다) ────────────────────
if (navigator.xr?.isSessionSupported) navigator.xr.isSessionSupported('immersive-vr').then(ok => {
  if (!ok) return; const b = $('#bVR'); b.hidden = false; renderer.xr.enabled = true;
  b.onclick = async () => {
    try {
      const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] }); setMode('walk', true); $('#menu').hidden = true;
      renderer.xr.setReferenceSpaceType('local-floor'); await renderer.xr.setSession(session); camera.position.set(0, 0, 0); camera.quaternion.identity(); rig.position.set(walk.x / 100, 0, -walk.y / 100);
      const ctl = renderer.xr.getController(0); rig.add(ctl);
      ctl.addEventListener('select', () => { const m = new THREE.Matrix4().extractRotation(ctl.matrixWorld); ray.ray.origin.setFromMatrixPosition(ctl.matrixWorld); ray.ray.direction.set(0, 0, -1).applyMatrix4(m); const p = new THREE.Vector3(); floorPlane.constant = 0; if (ray.ray.intersectPlane(floorPlane, p) && !blocked(p.x * 100, -p.z * 100)) { walk.x = p.x * 100; walk.y = -p.z * 100; rig.position.set(p.x, 0, p.z); } });
      session.addEventListener('end', () => { rig.position.set(0, 0, 0); rig.remove(ctl); invalidate(3); });
    } catch { hint('이 화면에서는 VR을 시작할 수 없습니다'); }
  };
}).catch(() => {});

// ── 루프 ────────────────────────────────────────────────
let last = performance.now(), slow = 0;
function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (renderer.xr.isPresenting) { renderer.render(scene, camera); return; }
  if (S.mode === 'walk') {
    let f = -joy.y, s = joy.x; if (keys.has('KeyW') || keys.has('ArrowUp')) f += 1; if (keys.has('KeyS') || keys.has('ArrowDown')) f -= 1; if (keys.has('KeyD')) s += 1; if (keys.has('KeyA')) s -= 1;
    if (keys.has('ArrowLeft') || keys.has('KeyQ')) { walk.yaw += dt * 1.8; invalidate(); } if (keys.has('ArrowRight') || keys.has('KeyE')) { walk.yaw -= dt * 1.8; invalidate(); }
    const sp = 150 * dt;
    if (f || s) { walk.goal = null; const sy = Math.sin(walk.yaw), cy = Math.cos(walk.yaw); stepWalk((-sy * f + cy * s) * sp, (cy * f + sy * s) * sp); invalidate(); }
    else if (walk.goal) { const dx = walk.goal.x - walk.x, dy = walk.goal.y - walk.y, d = Math.hypot(dx, dy); if (d < 6) walk.goal = (walk.path && walk.path.shift()) || null; else { if (d > 40) { let t = Math.atan2(-dx, dy) - walk.yaw; t = Math.atan2(Math.sin(t), Math.cos(t)); walk.yaw += t * 0.08; } const k = Math.min(sp * 1.15, d) / d; if (!stepWalk(dx * k, dy * k) && ++walk.stuck > 12) walk.goal = null; } invalidate(); }
  }
  for (const d of anims) { const u = d.userData.door, a = u.anim; a.t = Math.min(1, a.t + dt / 0.55); const k = 1 - Math.pow(1 - a.t, 3), v = a.from + (a.to - a.from) * k; if (u.slide) d.position.z = v; else d.rotation.y = v; if (a.t >= 1) { anims.delete(d); renderer.shadowMap.needsUpdate = true; } invalidate(); }
  if (thumbQueue.length && S.edit && !gesture) { bakeThumb(thumbQueue.shift()); }
  if (dirty <= 0) return; dirty--;
  applyCamera(dt); const t0 = performance.now(); gtao.enabled = !!QUAL[S.quality].ao; if (renderer.xr.isPresenting) renderer.render(scene, camera); else composer.render();
  if (S.quality > 0 && MOBILE) { slow = performance.now() - t0 > 45 ? slow + 1 : Math.max(0, slow - 1); if (slow > 40) { S.quality--; slow = 0; applyQuality(); } }
}

// ── 시작 ────────────────────────────────────────────────
loadLayout(); histPush(snapshot()); unstick(); applyQuality(); setMode('doll', true); applyLighting(); bakeEnv(); orbit.dist = dollFit();
renderer.setAnimationLoop(tick);
requestAnimationFrame(() => requestAnimationFrame(() => { $('#load').classList.add('out'); hint(HINT.doll); window.__ready = true; }));
// 검증용 훅(화면 캡처 도구가 쓴다)
window.__app = { walls: PLAN.walls, HIST, histGo, autoArrange, addFromCatalog, swapType, renderer, scene, gtao, sun, hemi, winLights, bakeEnv, get backdrop() { return backdrop; }, S, orbit, walk, setMode, setEdit, setSel, applyLighting, invalidate, isFree, footprint, blocked, walkTo, liftSel, settle, toggleDoor, doors: shell.doors, clearances, dimsRoot, readSlots, budget, shareCode, applyShare, magnetSurface, magnetEdges, nearWall, CATALOG, findPath, renderNow() { dirty = 2; tick(performance.now()); tick(performance.now() + 16); } };
