// 앱 본체: 렌더러·조명·시점(둘러보기/입체/평면)·꾸미기(선택·이동·회전·추가·삭제)·저장.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildShell, PLAN, H } from '../arch/shell.js';
import { CATALOG, CATEGORIES } from '../data/catalog.js';
import { DEFAULT_LAYOUT } from '../data/layout.default.js';
import { contactShadow } from '../core/geo.js';

const $ = s => document.querySelector(s);
const rad = d => d * Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const MOBILE = matchMedia('(pointer:coarse)').matches || innerWidth < 760;
const STORE = 'home3d.layout.v2';
const CUT = 1.36;                       // 입체·평면 보기에서 벽을 자르는 높이(m)
const [BX0, BY0, BX1, BY1] = PLAN.bounds;
const CENTER = new THREE.Vector3((BX0 + BX1) / 200, 0, -(BY0 + BY1) / 200);

const S = { mode: 'doll', edit: false, night: false, quality: MOBILE ? 1 : 2, items: [], sel: null, cat: CATEGORIES[0] };
let dirty = 3; const invalidate = (n = 2) => { dirty = Math.max(dirty, n); };

// ── 렌더러 ──────────────────────────────────────────────
const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
renderer.localClippingEnabled = false;
const scene = new THREE.Scene();
const rig = new THREE.Group(); scene.add(rig);
const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 80); camera.rotation.order = 'YXZ'; rig.add(camera);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;

function skyTexture(night) {
  const W = 4096, c = document.createElement('canvas'); c.width = W; c.height = 2048; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 2048);
  if (night) { g.addColorStop(0, '#070b16'); g.addColorStop(0.47, '#1a2238'); g.addColorStop(0.5, '#3b3545'); g.addColorStop(0.52, '#15161c'); g.addColorStop(1, '#0b0c10'); }
  else { g.addColorStop(0, '#5f9fdc'); g.addColorStop(0.36, '#a9cfee'); g.addColorStop(0.495, '#e4eef3'); g.addColorStop(0.52, '#b9bfb8'); g.addColorStop(1, '#8f958c'); }
  x.fillStyle = g; x.fillRect(0, 0, W, 2048);
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  if (!night) for (let i = 0; i < 26; i++) { const cx = rnd() * W, cy = 240 + rnd() * 520, r = 120 + rnd() * 240; const cg = x.createRadialGradient(cx, cy, 0, cx, cy, r); cg.addColorStop(0, 'rgba(255,255,255,.5)'); cg.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = cg; x.fillRect(cx - r, cy - r * 0.5, r * 2, r); }
  // 고층에서 내려다본 동네: 지평선 아래로 갈수록 건물이 가까워져 커진다
  const roofs = night ? ['#1b1e27', '#22252f', '#191b22', '#262a35'] : ['#d9d6cf', '#c9c4ba', '#b8b3a9', '#c4a79a', '#a9b3a4', '#e6e3dd', '#b9a08f', '#9fa9b0'];
  for (let r = 0; r < 46; r++) { const k = r / 45, y = 1026 + Math.pow(k, 1.7) * 470, bw = 5 + k * 46, bh = 3 + k * 30;
    for (let bx = -rnd() * bw; bx < W; bx += bw * (0.75 + rnd() * 0.9)) { if (rnd() < 0.12) { if (!night) { x.fillStyle = '#7f9a78'; x.fillRect(bx, y - bh * 0.4, bw * 0.8, bh * 0.5); } continue; }
      const w = bw * (0.5 + rnd() * 0.5), h = bh * (0.7 + rnd() * 1.6) * (rnd() < 0.07 ? 2.6 : 1); x.fillStyle = roofs[rnd() * roofs.length | 0]; x.fillRect(bx, y - h, w, h);
      x.fillStyle = night ? 'rgba(0,0,0,.35)' : 'rgba(60,60,70,.22)'; x.fillRect(bx + w * 0.62, y - h, w * 0.38, h);
      if (night) { for (let j = 0; j < 3; j++) if (rnd() > 0.5) { x.fillStyle = `rgba(255,${205 + rnd() * 40 | 0},150,.9)`; x.fillRect(bx + 1 + rnd() * (w - 3), y - h + 1 + rnd() * Math.max(1, h - 3), 2 + k * 2, 2 + k * 2); } }
      else if (h > 10) { x.fillStyle = 'rgba(70,80,95,.35)'; for (let wy = y - h + 3; wy < y - 2; wy += 5) x.fillRect(bx + 1.5, wy, w * 0.55, 1.6); } } }
  const hz = x.createLinearGradient(0, 1000, 0, 1130); hz.addColorStop(0, night ? 'rgba(40,44,66,.9)' : 'rgba(226,236,242,.95)'); hz.addColorStop(1, 'rgba(226,236,242,0)'); x.fillStyle = hz; x.fillRect(0, 1000, W, 130);
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const SKY = { day: skyTexture(false), night: skyTexture(true) };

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
const roomLights = [];
for (const [x, y, warm, power] of [[146, 205, 0, 7], [467, 150, 0, 7], [467, 330, 0, 7], [500, 705, 0, 7], [190, 765, 1, 4], [80, 634, 0, 4]]) {
  const p = new THREE.PointLight(warm ? '#ffdcae' : '#fff0d8', 0, 7.5, 1.6); p.position.set(x / 100, H - 0.25, -y / 100); p.userData.power = power; scene.add(p); roomLights.push(p);
}
const BG = { day: new THREE.Color('#e7e1d8'), night: new THREE.Color('#15161b') };
function applyBackground() { const n = S.night; scene.background = S.mode === 'walk' ? (n ? SKY.night : SKY.day) : (n ? BG.night : BG.day); document.body.style.background = n ? '#15161b' : '#e7e1d8'; }
function applyLighting() {
  const n = S.night;
  sun.intensity = n ? 0 : 3.6; sun.castShadow = !n; hemi.intensity = n ? 0.03 : 0.35;
  scene.environmentIntensity = n ? 0.1 : 0.5; applyBackground();
  renderer.toneMappingExposure = n ? 1.05 : 0.92;
  for (const p of roomLights) p.intensity = p.userData.power * (n ? 1 : 0.42);
  for (const l of shell.lights) l.mesh.material.emissiveIntensity = l.mesh.material.userData.baseEmissive * (n ? 1.5 : 0.75);
  for (const it of S.items) if (it.lamp) it.lamp.intensity = n ? it.lamp.userData.power : 0;
  renderer.shadowMap.needsUpdate = true; invalidate(3);
}
const QUAL = [{ pr: 1, sh: 1024 }, { pr: 1.5, sh: 2048 }, { pr: 2, sh: 4096 }];
function applyQuality() {
  const q = QUAL[S.quality]; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, q.pr));
  if (sun.shadow.mapSize.x !== q.sh) { sun.shadow.mapSize.set(q.sh, q.sh); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  renderer.shadowMap.needsUpdate = true; resize();
  document.querySelectorAll('#qual button').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.q === S.quality)));
}
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; if (S.edit) applyViewOffset(); camera.updateProjectionMatrix(); invalidate(3); }
addEventListener('resize', resize);

// ── 가구 ────────────────────────────────────────────────
const itemsRoot = new THREE.Group(); scene.add(itemsRoot);
const METAL_HEX = { brass: '#c8a45c', black: '#1c1d1f', steel: '#c9ccd0', chrome: '#e9ecef', alu: '#b9bcc0', gun: '#4a4d52' };
function footprint(it, x = it.x, y = it.y, rot = it.rot) {              // 회전을 감안한 바닥 사각형(cm)
  const d = CATALOG[it.type].size, a = rad(rot), c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  const hw = (d.w * c + d.d * s) * 50, hd = (d.w * s + d.d * c) * 50; return [x - hw, y - hd, x + hw, y + hd];
}
function buildItem(it) {
  const def = CATALOG[it.type]; if (it.obj) itemsRoot.remove(it.obj);
  const o = def.build(it.v || {}); o.userData.item = it; it.obj = o; it.lamp = null;
  if (!def.flat && !it.h && !def.wall) { const cs = contactShadow(def.size.w * 1.25, def.size.d * 1.3, 0.38); cs.position.y = 0.014; o.add(cs); }
  if (o.userData.lamp) { const L = o.userData.lamp, p = new THREE.PointLight(L.color, 0, L.distance || 4, 1.8); p.position.set(L.x || 0, L.y || 1, L.z || 0); p.userData.power = (L.intensity || 1) * 2.2; o.add(p); it.lamp = p; if (S.night) p.intensity = p.userData.power; }
  itemsRoot.add(o); placeItem(it);
}
function placeItem(it) { const def = CATALOG[it.type]; it.obj.position.set(it.x / 100, (it.h || 0) / 100 + (def.wall && !it.h ? def.wall : 0), -it.y / 100); it.obj.rotation.y = rad(it.rot); }
function addItem(d, select = false) {
  if (!CATALOG[d.type]) return null;
  const it = { type: d.type, x: d.x, y: d.y, rot: d.rot || 0, h: d.h || 0, v: { ...(d.v || {}) } }; S.items.push(it); buildItem(it); if (select) setSel(it); return it;
}
function removeItem(it) { itemsRoot.remove(it.obj); S.items.splice(S.items.indexOf(it), 1); if (S.sel === it) setSel(null); }
const overlap = (a, b, pad = 0) => a[0] < b[2] - pad && a[2] > b[0] + pad && a[1] < b[3] - pad && a[3] > b[1] + pad;
function isFree(it, x = it.x, y = it.y, rot = it.rot) {
  const def = CATALOG[it.type], f = footprint(it, x, y, rot);
  if (f[0] < BX0 - 0.5 || f[1] < BY0 - 0.5 || f[2] > BX1 + 0.5 || f[3] > BY1 + 0.5) return false;
  if (it.h || def.wall || def.flat) return true;
  for (const r of shell.colliders) if (overlap(f, r, 0.6)) return false;
  for (const o of S.items) { if (o === it || o.h) continue; const od = CATALOG[o.type]; if (od.flat || od.wall) continue; if (overlap(f, footprint(o), 0.6)) return false; }
  return true;
}
function save() { try { localStorage.setItem(STORE, JSON.stringify(S.items.map(({ type, x, y, rot, h, v }) => ({ type, x, y, rot, h, v })))); } catch { /* 저장소를 쓸 수 없는 환경 */ } rebuildWalk(); renderer.shadowMap.needsUpdate = true; invalidate(3); }
function loadLayout(reset = false) {
  for (const it of [...S.items]) removeItem(it);
  let data = null; if (!reset) try { data = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch { data = null; }
  for (const d of (Array.isArray(data) && data.length ? data : DEFAULT_LAYOUT)) addItem(d);
  rebuildWalk(); renderer.shadowMap.needsUpdate = true; invalidate(3);
}

// ── 선택 표시 ────────────────────────────────────────────
const selBox = new THREE.Group(); selBox.visible = false; scene.add(selBox);
const selLine = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([0, 1, 2, 3].map(() => new THREE.Vector3())), new THREE.LineBasicMaterial({ color: '#d97706', depthTest: false, transparent: true }));
const selFill = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#d97706', transparent: true, opacity: 0.16, depthTest: false })); selFill.rotation.x = -Math.PI / 2;
const selArrow = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.14, 3), new THREE.MeshBasicMaterial({ color: '#d97706', depthTest: false, transparent: true })); selArrow.rotation.x = Math.PI / 2;
selLine.renderOrder = selFill.renderOrder = selArrow.renderOrder = 20; selBox.add(selFill, selLine, selArrow);
function updateSel() {
  const it = S.sel; selBox.visible = !!it; $('#selbar').hidden = !it || !S.edit; if (!it) { invalidate(); return; }
  const def = CATALOG[it.type], w = def.size.w / 2 + 0.03, d = def.size.d / 2 + 0.03, ok = isFree(it), col = ok ? '#d97706' : '#dc2626';
  selLine.geometry.setFromPoints([[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, z]) => new THREE.Vector3(x, 0, z)));
  selFill.scale.set(w * 2, d * 2, 1); selArrow.position.set(0, 0, d + 0.1);
  for (const m of [selLine, selFill, selArrow]) m.material.color.set(col);
  selBox.position.set(it.x / 100, (it.h || 0) / 100 + 0.02, -it.y / 100); selBox.rotation.y = rad(it.rot);
  $('#selbar').classList.toggle('bad', !ok);
  $('#selsize').textContent = ok ? `${Math.round(def.size.w * 100)} × ${Math.round(def.size.d * 100)} × ${Math.round(def.size.h * 100)} cm` : '다른 가구나 벽과 겹칩니다';
  invalidate();
}
function setSel(it) {
  S.sel = it; if (it) {
    const def = CATALOG[it.type]; $('#selname').textContent = def.nameKo;
    const box = $('#selvars'); box.replaceChildren();
    for (const [key, list] of Object.entries(def.variants || {})) {
      const g = document.createElement('div'); g.className = 'vg'; const cur = it.v[key] || list[0].id;
      for (const o of list) { const b = document.createElement('button'); b.className = 'sw'; b.style.background = METAL_HEX[o.color] || o.color; b.setAttribute('aria-label', o.nameKo); b.title = o.nameKo; b.setAttribute('aria-pressed', String(o.id === cur)); b.onclick = () => { it.v[key] = o.id; buildItem(it); setSel(it); save(); }; g.append(b); }
      box.append(g);
    }
    box.hidden = !box.children.length;
  }
  updateSel();
}

// ── 시점 ────────────────────────────────────────────────
const orbit = { az: 0.55, pol: 0.82, dist: 13, target: CENTER.clone() };
const walk = { x: 352, y: 610, yaw: Math.PI, pitch: -0.06, goal: null, stuck: 0 };
const FOV = { walk: 72, doll: 38, plan: 30 };
const walkFov = () => camera.aspect >= 1.2 ? FOV.walk : clamp(2 * Math.atan(Math.tan(rad(37)) / camera.aspect) * 180 / Math.PI, FOV.walk, 100);
let trans = null;                                                     // 시점 전환 보간
function fitDist(fov, pad) { const t = Math.tan(rad(fov) / 2); return Math.max((BY1 - BY0 + pad) / 200 / t, (BX1 - BX0 + pad) / 200 / t / camera.aspect); }
function dollFit() { const t = Math.tan(rad(FOV.doll) / 2); return Math.max(8.6 / 2 / t, 11.6 / 2 / t / camera.aspect); }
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
const HINT = { walk: '왼쪽 원으로 걷고, 화면을 끌어 둘러보세요', doll: '끌어서 돌리고, 두 손가락으로 확대·이동', plan: '끌어서 이동, 두 손가락으로 확대', edit: '가구를 누른 채 끌어 옮기세요' };
let hintT = 0; function hint(msg) { const h = $('#hint'); h.textContent = msg; h.classList.add('on'); clearTimeout(hintT); hintT = setTimeout(() => h.classList.remove('on'), 3200); }
function setMode(mode, quiet = false) {
  if (mode === 'walk' && S.edit) setEdit(false, true);
  trans = quiet ? null : { p: camera.position.clone(), q: camera.quaternion.clone(), fov: camera.fov, t: 0 };
  S.mode = mode; const cut = mode !== 'walk';
  if (mode === 'plan') { orbit.target.copy(CENTER); orbit.dist = fitDist(FOV.plan, 150); }
  if (mode === 'doll') orbit.dist = clamp(orbit.dist, 4, dollFit() * 1.3);
  shell.ceil.visible = !cut; caps.visible = cut; labels.visible = mode === 'plan'; renderer.clippingPlanes = cut ? [clipPlane] : [];
  $('#joy').hidden = mode !== 'walk'; walk.goal = null; applyBackground();
  document.querySelectorAll('#modes button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
  renderer.shadowMap.needsUpdate = true; if (!quiet) hint(S.edit ? HINT.edit : HINT[mode]); invalidate(3);
}
function applyViewOffset() { const sh = S.edit ? $('#sheet').offsetHeight : 0; if (sh && innerWidth < 900) camera.setViewOffset(innerWidth, innerHeight, 0, Math.round(sh * 0.42), innerWidth, innerHeight); else camera.clearViewOffset(); invalidate(3); }
function setEdit(on, quiet = false) {
  S.edit = on; if (on && S.mode === 'walk') setMode('doll');
  $('#sheet').hidden = !on; $('#bEdit').setAttribute('aria-pressed', String(on)); $('#editLabel').textContent = on ? '완료' : '꾸미기';
  if (!on) setSel(null); else { renderCards(); if (!quiet) hint(HINT.edit); }
  document.documentElement.style.setProperty('--sheet-h', on ? $('#sheet').offsetHeight + 'px' : '0px'); applyViewOffset(); updateSel();
}

// ── 걷기 충돌 ────────────────────────────────────────────
let walkRects = [];
const EXTRA_BLOCK = [[144, 872, 226, 883], [555, 8, 566, 76], [113, 866, 150, 872], [294, 453, 301, 494]];
function rebuildWalk() { walkRects = [...shell.colliders, ...EXTRA_BLOCK, ...S.items.filter(it => !it.h && !CATALOG[it.type].flat && !CATALOG[it.type].wall).map(it => footprint(it))]; }
const R = 20;
function blocked(x, y) { if (x < BX0 + R || x > BX1 - R || y < BY0 + R || y > BY1 - R) return true; for (const r of walkRects) if (x > r[0] - R && x < r[2] + R && y > r[1] - R && y < r[3] + R) return true; return false; }
function stepWalk(dx, dy) { let moved = false; if (dx && !blocked(walk.x + dx, walk.y)) { walk.x += dx; moved = true; } if (dy && !blocked(walk.x, walk.y + dy)) { walk.y += dy; moved = true; } return moved; }
function unstick() { if (!blocked(walk.x, walk.y)) return; for (let r = 10; r < 300; r += 10) for (let a = 0; a < 16; a++) { const x = walk.x + Math.cos(a / 16 * 6.283) * r, y = walk.y + Math.sin(a / 16 * 6.283) * r; if (!blocked(x, y)) { walk.x = x; walk.y = y; return; } } }

// ── 입력 ────────────────────────────────────────────────
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function setRay(e) { ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); }
function visibleHit(list) { for (const h of list) { if (renderer.clippingPlanes.length && h.point.y > CUT + 0.001) continue; if (h.object.userData.contact || !h.object.visible) continue; return h; } return null; }
function pickItem(e) { setRay(e); const h = visibleHit(ray.intersectObjects(itemsRoot.children, true)); if (!h) return null; let o = h.object; while (o && !o.userData.item) o = o.parent; return o ? o.userData.item : null; }
function floorPoint(e, h = 0) { setRay(e); const p = new THREE.Vector3(); floorPlane.constant = -h; return ray.ray.intersectPlane(floorPlane, p) ? p : null; }
function findUp(o, key) { while (o) { if (o.userData && o.userData[key]) return o; o = o.parent; } return null; }
function toggleDoor(d) { const u = d.userData.door; u.isOpen = !u.isOpen; u.anim = { from: u.slide ? d.position.z : d.rotation.y, to: u.slide ? (u.isOpen ? u.open : u.closed) : u.closed + (u.isOpen ? u.open : 0), t: 0 }; anims.add(d); invalidate(); }
const anims = new Set();
function tap(e) {
  if (S.edit) { setSel(pickItem(e)); return; }
  setRay(e); const h = visibleHit(ray.intersectObjects([shell.root, itemsRoot], true)); if (!h) return;
  const door = findUp(h.object, 'door'); if (door && (S.mode !== 'walk' || h.distance < 3.2)) { toggleDoor(door); return; }
  const tg = findUp(h.object, 'toggle'); if (tg) { const s = tg.userData.toggle.target; s.material = s.material.clone(); s.material.emissiveIntensity = s.material.emissiveIntensity > 0.05 ? 0 : (s.material.userData.baseEmissive || 0.9); invalidate(); return; }
  if (S.mode === 'walk') { const p = floorPoint(e); if (p && h.point.y < 0.4) { walk.goal = { x: clamp(p.x * 100, BX0 + R, BX1 - R), y: clamp(-p.z * 100, BY0 + R, BY1 - R) }; walk.stuck = 0; invalidate(); } }
}
const ptrs = new Map(); let gesture = null;
canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() }); $('#menu').hidden = true; $('#bMore').setAttribute('aria-expanded', 'false');
  if (ptrs.size === 1) {
    gesture = { type: 'cam', moved: false };
    if (S.edit) { const it = pickItem(e); if (it) { setSel(it); const p = floorPoint(e, (it.h || 0) / 100); gesture = { type: 'drag', it, moved: false, ox: p ? it.x - p.x * 100 : 0, oy: p ? it.y + p.z * 100 : 0, x0: it.x, y0: it.y }; } }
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
    const it = gesture.it, f = floorPoint(e, (it.h || 0) / 100); if (!f) return;
    it.x = Math.round((f.x * 100 + gesture.ox) / 5) * 5; it.y = Math.round((-f.z * 100 + gesture.oy) / 5) * 5; const fp = footprint(it);
    it.x += Math.max(0, BX0 - fp[0]) - Math.max(0, fp[2] - BX1); it.y += Math.max(0, BY0 - fp[1]) - Math.max(0, fp[3] - BY1); placeItem(it); updateSel();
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
  if (gesture?.type === 'drag' && ptrs.size === 0) { const g = gesture, it = g.it; if (g.moved) { if (!isFree(it)) { it.x = g.x0; it.y = g.y0; placeItem(it); hint('겹치는 자리라 원래 위치로 돌렸습니다'); } updateSel(); save(); } }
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
addEventListener('keydown', e => { if (e.target.closest?.('button')) return; keys.add(e.code); if (e.code === 'Escape') setSel(null); if (S.sel && S.edit) { if (e.code === 'KeyR') rotateSel(90); if (e.code === 'Delete' || e.code === 'Backspace') { removeItem(S.sel); save(); } } invalidate(); });
addEventListener('keyup', e => keys.delete(e.code));

// ── 꾸미기 조작 ──────────────────────────────────────────
function rotateSel(deg) { const it = S.sel; if (!it) return; const prev = it.rot; it.rot = (it.rot + deg) % 360; if (!isFree(it) && isFree(it, it.x, it.y, prev)) hint('돌리니 주변과 겹칩니다. 자리를 조금 옮겨 주세요'); placeItem(it); updateSel(); save(); }
function freeSpotNear(it, x, y) { for (let r = 0; r <= 400; r += 20) for (let a = 0; a < (r ? 16 : 1); a++) { const px = Math.round((x + Math.cos(a / 16 * 6.283) * r) / 5) * 5, py = Math.round((y + Math.sin(a / 16 * 6.283) * r) / 5) * 5; if (isFree(it, px, py)) return [px, py]; } return [x, y]; }
function addFromCatalog(type) {
  const tx = clamp(orbit.target.x * 100, 60, BX1 - 60), ty = clamp(-orbit.target.z * 100, 60, BY1 - 60);
  const it = addItem({ type, x: tx, y: ty, rot: 0 }); [it.x, it.y] = freeSpotNear(it, tx, ty); placeItem(it); setSel(it); save(); hint(`${CATALOG[type].nameKo} 추가 — 끌어서 자리를 잡으세요`);
}
$('#aRot').onclick = () => rotateSel(90); $('#aRot15').onclick = () => rotateSel(15);
$('#aDup').onclick = () => { const s = S.sel; if (!s) return; const it = addItem({ ...s, v: { ...s.v } }); [it.x, it.y] = freeSpotNear(it, s.x + 30, s.y - 30); placeItem(it); setSel(it); save(); };
$('#aDel').onclick = () => { if (S.sel) { removeItem(S.sel); save(); } };

// 목록 썸네일: 본 렌더러로 작은 그림을 한 장씩 구워 둔다
const thumbs = new Map(), thumbQueue = []; let thumbRT = null, thumbScene = null, thumbCam = null;
const LUT = new Uint8ClampedArray(256).map((_, i) => Math.round(255 * Math.pow(i / 255, 1 / 2.2)));
function bakeThumb(type) {
  const N = 176; if (!thumbRT) { thumbRT = new THREE.WebGLRenderTarget(N, N, { samples: 4 }); thumbScene = new THREE.Scene(); thumbScene.environment = scene.environment; thumbScene.environmentIntensity = 1.1; const d = new THREE.DirectionalLight('#fff', 2.4); d.position.set(2, 4, 3); thumbScene.add(d); thumbCam = new THREE.PerspectiveCamera(28, 1, 0.05, 50); }
  const def = CATALOG[type], o = def.build({}); thumbScene.add(o);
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
$('#bMore').onclick = () => { const m = $('#menu'); m.hidden = !m.hidden; $('#bMore').setAttribute('aria-expanded', String(!m.hidden)); armReset(false); };
document.querySelectorAll('#qual button').forEach(b => b.onclick = () => { S.quality = +b.dataset.q; applyQuality(); });
let resetArmed = false; function armReset(on) { resetArmed = on; $('#bReset span').textContent = on ? '한 번 더 누르면 지금 배치가 사라집니다' : '처음 배치로 되돌리기'; }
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
    else if (walk.goal) { const dx = walk.goal.x - walk.x, dy = walk.goal.y - walk.y, d = Math.hypot(dx, dy); if (d < 6) walk.goal = null; else { const k = Math.min(sp * 1.15, d) / d; if (!stepWalk(dx * k, dy * k) && ++walk.stuck > 12) walk.goal = null; } invalidate(); }
  }
  for (const d of anims) { const u = d.userData.door, a = u.anim; a.t = Math.min(1, a.t + dt / 0.55); const k = 1 - Math.pow(1 - a.t, 3), v = a.from + (a.to - a.from) * k; if (u.slide) d.position.z = v; else d.rotation.y = v; if (a.t >= 1) { anims.delete(d); renderer.shadowMap.needsUpdate = true; } invalidate(); }
  if (thumbQueue.length && S.edit && !gesture) { bakeThumb(thumbQueue.shift()); }
  if (dirty <= 0) return; dirty--;
  applyCamera(dt); const t0 = performance.now(); renderer.render(scene, camera);
  if (S.quality > 0 && MOBILE) { slow = performance.now() - t0 > 45 ? slow + 1 : Math.max(0, slow - 1); if (slow > 40) { S.quality--; slow = 0; applyQuality(); } }
}

// ── 시작 ────────────────────────────────────────────────
loadLayout(); unstick(); applyQuality(); applyLighting(); setMode('doll', true); orbit.dist = dollFit();
renderer.setAnimationLoop(tick);
requestAnimationFrame(() => requestAnimationFrame(() => { $('#load').classList.add('out'); hint(HINT.doll); window.__ready = true; }));
// 검증용 훅(화면 캡처 도구가 쓴다)
window.__app = { S, orbit, walk, setMode, setEdit, setSel, applyLighting, invalidate, isFree, footprint, blocked, renderNow() { dirty = 2; tick(performance.now()); tick(performance.now() + 16); } };
