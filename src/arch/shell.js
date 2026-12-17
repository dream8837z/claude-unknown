// 평면도(단위 cm, 원점 = 침실 안쪽 남서 모서리, +x 동, +y 북) → 3D 건축 요소.
// 치수 출처: 도면 표기값(292·392·263·66·329·438·114·322·188·92·288·64, 천장 240, 창 210/하단 24, 방문 227)
// 회색 구역(욕실·팬트리·현관·주방 설비)은 도면 픽셀 실측 근사값이며, 기본 제공 설비·마감은 공식 VR 사진을 보고 맞췄다.
import * as THREE from 'three';
import { M } from '../core/mat.js';
import { rbox, box, cyl, mesh, uvBox, tube, lathe, sphere, extrude } from '../core/geo.js';

export const H = 2.4;
export const PLAN = {
  bounds: [0, 0, 632, 872],
  rooms: [
    { id: 'bedroom', nameKo: '침실', rect: [0, 0, 292, 392], dims: '292 × 392' },
    { id: 'living', nameKo: '거실', rect: [303, 0, 632, 438], dims: '329 × 438' },
    { id: 'kitchen', nameKo: '주방', rect: [303, 438, 632, 872], dims: '벽 322+' },
    { id: 'bath', nameKo: '욕실', rect: [0, 453, 144, 805], dims: '미확인' },
    { id: 'pantry', nameKo: '팬트리', rect: [155, 403, 292, 595], dims: '미확인' },
    { id: 'entrance', nameKo: '현관', rect: [155, 606, 226, 872], dims: '미확인' },
  ],
  // 벽 사각형 [x0,y0,x1,y1] (전체 높이)
  walls: [
    [-12, -12, 0, 883], [632, -12, 643, 883], [-12, 872, 144, 883], [226, 872, 643, 883],
    [-12, -12, 51, 0], [240, -12, 341, 0], [529.5, -12, 643, 0],
    [292, 0, 303, 287], [292, 379, 303, 453], [292, 534, 303, 606],
    [150, 391, 292, 403], [144, 397, 155.5, 600], [155.5, 595, 292, 606],
    [0, 442, 144, 453], [0, 557, 77, 566], [0, 702, 75, 712], [144, 707, 155.5, 816],
    [0, 805, 144, 816], [104, 816, 113, 872], [566, 108, 632, 119], [555, 76, 566, 119], [555, 0, 566, 8],
  ],
  // 개구부 위·아래 벽 [x0,y0,x1,y1,z0,z1(cm)]
  partial: [
    [51, -12, 240, 0, 0, 24], [51, -12, 240, 0, 234, 240], [341, -12, 529.5, 0, 0, 24], [341, -12, 529.5, 0, 234, 240],
    [292, 287, 303, 379, 227, 240], [292, 453, 303, 534, 215, 240], [144, 872, 226, 883, 212, 240],
    [144, 600, 155.5, 707, 215, 240], [555, 8, 566, 76, 205, 240], [113, 868, 150, 872, 210, 240],
    [77, 557, 144, 566, 205, 240], [75, 702, 144, 712, 205, 240],
  ],
  windows: [{ x0: 51, x1: 240, room: 'bedroom' }, { x0: 341, x1: 529.5, room: 'living' }],
  // 단면 보기에서 윗면을 막아 줄 키 큰 붙박이(붙박이장·신발장·키큰장)
  tallSolids: [[0, 403, 144, 442], [226, 707, 301, 872], [311, 810, 451, 872]],
};
const m = v => v / 100;
/** 평면 cm → 월드 m */
export const toWorld = (x, y, h = 0) => new THREE.Vector3(x / 100, h / 100, -y / 100);

function slab(mat, r, z0, z1, o = {}) { // r=[x0,y0,x1,y1] cm, z cm
  return rbox(mat, m(r[2] - r[0]), m(z1 - z0), m(r[3] - r[1]), m((r[0] + r[2]) / 2), m((z0 + z1) / 2), -m((r[1] + r[3]) / 2), { r: 0, ...o });
}
function curtain(mat, w, h, folds = 9) {
  const g = new THREE.PlaneGeometry(w, h, folds * 6, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin((x / w) * folds * Math.PI * 2) * 0.03 + Math.sin(x * 40) * 0.004); }
  g.computeVertexNormals(); return mesh(uvBox(g), mat);
}
function windowUnit(x0, x1) {
  const g = new THREE.Group(), w = m(x1 - x0), cx = m((x0 + x1) / 2), z = 0.06, sill = 0.24, hh = 2.1;
  const fr = M.plastic('#f4f4f2', { rough: 0.4 }), gl = M.glass({});
  const bar = (bw, bh, x, y, d = 0.11) => g.add(rbox(fr, bw, bh, d, cx + x, y, z, { r: 0.004 }));
  bar(w, 0.06, 0, sill + 0.03); bar(w, 0.06, 0, sill + hh - 0.03); bar(0.06, hh, -w / 2 + 0.03, sill + hh / 2); bar(0.06, hh, w / 2 - 0.03, sill + hh / 2);
  for (const [s, dz] of [[-1, 0.02], [1, -0.02]]) { // 미닫이 2짝
    const sw = w / 2 + 0.02, sx = cx + s * (w / 4 - 0.01);
    for (const [bw, bh, x, y] of [[sw, 0.05, 0, sill + 0.085], [sw, 0.05, 0, sill + hh - 0.085], [0.05, hh - 0.12, -sw / 2 + 0.025, sill + hh / 2], [0.05, hh - 0.12, sw / 2 - 0.025, sill + hh / 2]])
      g.add(rbox(fr, bw, bh, 0.035, sx + x, y, z + dz, { r: 0.004 }));
    const p = mesh(new THREE.PlaneGeometry(sw - 0.1, hh - 0.22), gl, { cast: false }); p.position.set(sx, sill + hh / 2, z + dz); g.add(p);
  }
  g.add(rbox(M.stone('#eeece7'), w + 0.04, 0.02, 0.16, cx, sill - 0.01, -0.03, { r: 0.004 }));
  // 커튼 박스와 커튼(속커튼 + 양옆 암막)
  g.add(rbox(M.paint('#f6f3ec'), w + 0.5, 0.1, 0.02, cx, H - 0.05, -0.2));
  const sheer = curtain(new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.42, roughness: 1, side: THREE.DoubleSide, depthWrite: false }), w + 0.2, 2.3, 16); sheer.position.set(cx, 1.22, -0.1); sheer.castShadow = false; g.add(sheer);
  for (const s of [-1, 1]) { const c = curtain(M.fabric('#cfc4b1', 'linen', { tile: 0.03 }), 0.4, 2.3, 5); c.material.side = THREE.DoubleSide; c.position.set(cx + s * (w / 2 + 0.06), 1.22, -0.15); g.add(c); }
  return g;
}
/** 여닫이문. hinge(cm), 닫힘 방향 dir(라디안: 문짝이 뻗는 방향), open(라디안) */
function door(hx, hy, width, height, closedAngle, open, { mat = M.lacquer('#f1eee8', { rough: 0.5 }), handle = true, thick = 0.04 } = {}) {
  const pivot = new THREE.Group(); pivot.position.copy(toWorld(hx, hy)); pivot.rotation.y = closedAngle + open;
  const w = m(width), h = m(height);
  pivot.add(rbox(mat, w - 0.006, h - 0.008, thick, w / 2, h / 2 + 0.004, 0, { r: 0.004 }));
  if (handle) for (const s of [-1, 1]) { pivot.add(cyl(M.metal('steel'), 0.022, 0.022, 0.008, w - 0.07, 1.0, s * (thick / 2 + 0.004), { axis: 'z', seg: 16 })); pivot.add(rbox(M.metal('steel'), 0.12, 0.018, 0.018, w - 0.12, 1.0, s * (thick / 2 + 0.035), { r: 0.008 })); }
  pivot.userData.door = { closed: closedAngle, open, isOpen: true }; return pivot;
}
function frame(g, r, height, axis) { // 문틀
  const fm = M.lacquer('#efebe4', { rough: 0.5 }), t = 0.035;
  if (axis === 'y') { for (const y of [r[1], r[3]]) g.add(slab(fm, [r[0] - 1, y - (y === r[1] ? 0 : t * 100), r[2] + 1, y + (y === r[1] ? t * 100 : 0)], 0, height)); g.add(slab(fm, [r[0] - 1, r[1], r[2] + 1, r[3]], height - t * 100, height)); }
  else { for (const x of [r[0], r[2]]) g.add(slab(fm, [x - (x === r[0] ? 0 : t * 100), r[1] - 1, x + (x === r[0] ? t * 100 : 0), r[3] + 1], 0, height)); g.add(slab(fm, [r[0], r[1] - 1, r[2], r[3] + 1], height - t * 100, height)); }
}
function cabinetRun(g, r, face, { h = 86, top = true, doors = 60, mat, toe = 10, colliders } = {}) {
  // face: 문 방향 'S'|'N'|'E'|'W'
  const body = mat || M.lacquer('#eeebe5', { rough: 0.45 });
  g.add(slab(body, r, toe, h, { r: 0.003 })); g.add(slab(M.plastic('#2a2a2c'), [r[0] + (face === 'W' ? 5 : 0), r[1] + (face === 'S' ? 5 : 0), r[2] - (face === 'E' ? 5 : 0), r[3] - (face === 'N' ? 5 : 0)], 0, toe));
  const horiz = face === 'S' || face === 'N', len = horiz ? r[2] - r[0] : r[3] - r[1], n = Math.max(1, Math.round(len / doors)), dw = len / n;
  for (let i = 0; i < n; i++) {
    const a = i * dw + 0.2, b = (i + 1) * dw - 0.2;
    const rr = face === 'S' ? [r[0] + a, r[1] - 1.8, r[0] + b, r[1]] : face === 'N' ? [r[0] + a, r[3], r[0] + b, r[3] + 1.8] : face === 'W' ? [r[0] - 1.8, r[1] + a, r[0], r[1] + b] : [r[2], r[1] + a, r[2] + 1.8, r[1] + b];
    g.add(slab(body, rr, toe + 0.3, h - 3.2, { r: 0.004 }));
  }
  if (top) { const o = 2; g.add(slab(M.stone('#f1efea'), [r[0] - (face === 'W' ? o : 0), r[1] - (face === 'S' ? o : 0), r[2] + (face === 'E' ? o : 0), r[3] + (face === 'N' ? o : 0)], h, h + 3, { r: 0.004 })); }
  colliders && colliders.push(r);
}

export function buildShell() {
  const root = new THREE.Group(), tall = new THREE.Group(), base = new THREE.Group(), ceil = new THREE.Group(); // tall = 벽 낮추기 대상
  root.add(base, tall, ceil); const colliders = PLAN.walls.map(w => w.slice());
  const lights = [], doors = [];
  const wallM = M.paint('#f4f3f0'), white = M.paint('#f8f7f4', { grain: 0.12 });
  // 바닥
  const fl = slab(M.floorWood('#d9c8ad'), [0, 0, 632, 872], -6, 0); fl.userData.floor = true; base.add(fl);
  const bt = M.tile('#c9c8c4', { size: 0.6, rough: 0.45 }), dt = M.tile('#5a5d61', { size: 0.3, rough: 0.5, grout: '#3c3e41' }), et = M.tile('#b4b3af', { size: 0.6, rough: 0.4, grout: '#8f8c84' });
  for (const [r, mt] of [[[0, 453, 144, 557], dt], [[0, 566, 155.5, 702], bt], [[0, 712, 144, 805], dt], [[155.5, 760, 226, 872], et], [[566, 0, 632, 108], et], [[113, 816, 150, 872], et]]) { const t = slab(mt, r, 0, 0.4, { cast: false }); t.userData.floor = true; base.add(t); }
  base.add(slab(M.paint('#3a3a3c'), [-12, -12, 643, 883], -8, -6));
  // 벽
  for (const w of PLAN.walls) tall.add(slab(wallM, w, 0, 240));
  for (const p of PLAN.partial) tall.add(slab(wallM, p, p[4], p[5]));
  // 걸레받이
  const skirt = M.lacquer('#e2e0db', { rough: 0.5 });
  for (const w of PLAN.walls) { const r = [Math.max(w[0], -1) - 0.8, Math.max(w[1], -1) - 0.8, Math.min(w[2], 633) + 0.8, Math.min(w[3], 873) + 0.8]; if (r[2] > r[0] && r[3] > r[1]) base.add(slab(skirt, r, 0, 7, { cast: false })); }
  // 천장 몰딩(2단): 벽과 천장이 만나는 선을 정리한다
  const crown = M.lacquer('#f1efea', { rough: 0.55 });
  for (const w of PLAN.walls) for (const [out, z0, z1] of [[1.6, 234.5, 240], [0.7, 231, 234.5]]) { const r = [Math.max(w[0], -1) - out, Math.max(w[1], -1) - out, Math.min(w[2], 633) + out, Math.min(w[3], 873) + out]; if (r[2] > r[0] && r[3] > r[1]) tall.add(slab(crown, r, z0, z1, { cast: false })); }
  // 창대(창 아래 선반)와 콘센트·스위치 판
  for (const w of PLAN.windows) tall.add(slab(M.stone('#eeece6'), [w.x0 - 4, 0, w.x1 + 4, 7], 0, 3, { cast: false }));
  const plate = M.plastic('#f6f5f1', { rough: 0.35 }), hole = M.plastic('#2a2b2d');
  for (const [x, y, ax] of [[631.2, 150, 'x'], [631.2, 300, 'x'], [631.2, 480, 'x'], [0.8, 60, 'x'], [291.2, 60, 'x'], [303.8, 60, 'x'], [303.8, 250, 'x'], [200, 0.8, 'y']]) {
    const r = ax === 'x' ? [x - 0.5, y - 6, x + 0.5, y + 6] : [x - 6, y - 0.5, x + 6, y + 0.5]; base.add(slab(plate, r, 26, 34, { cast: false, r: 0.003 }));
    for (const d of [-2.6, 2.6]) base.add(slab(hole, ax === 'x' ? [x - 0.62, y + d - 1.5, x + 0.62, y + d + 1.5] : [x + d - 1.5, y - 0.62, x + d + 1.5, y + 0.62], 28.5, 31.5, { cast: false, r: 0.012 }));
  }
  // 욕실 벽 타일 마감(안쪽 면)
  const wt = M.tile('#d9d7d2', { size: 0.45, rough: 0.3, offset: true });
  for (const r of [[0, 453, 0.8, 805], [0, 453, 144, 453.8], [0, 804.2, 144, 805], [143.2, 707, 144, 805], [143.2, 453, 144, 600], [0, 566, 77, 566.8], [0, 556.2, 77, 557], [0, 712, 75, 712.8], [0, 701.2, 75, 702]]) tall.add(slab(wt, r, 0, 239, { cast: false }));
  // 천장 + 조명 (현장 사진 기준: 거실·침실 면조명, 주방 라인조명, 복도·욕실 매입등)
  const c = slab(white, [-12, -12, 643, 883], 240, 246); ceil.add(c);
  const spot = (x, y, room, warm = false) => { const d = cyl(M.emissive(warm ? '#ffe2b8' : '#fff3dc', 2.2), 0.045, 0.045, 0.006, m(x), H - 0.004, -m(y), { seg: 20, cast: false }); const ring = cyl(M.plastic('#fafafa'), 0.06, 0.06, 0.004, m(x), H - 0.002, -m(y), { seg: 24, cast: false }); ceil.add(ring, d); lights.push({ x, y, room, mesh: d, power: 0.5 }); };
  const panel = (x, y, w, d, room) => { const p = rbox(M.emissive('#fff6e6', 1.6), m(w), 0.008, m(d), m(x), H - 0.005, -m(y), { r: 0.002, cast: false }); ceil.add(rbox(M.plastic('#fafafa'), m(w + 5), 0.006, m(d + 5), m(x), H - 0.003, -m(y), { r: 0.002, cast: false }), p); lights.push({ x, y, room, mesh: p, power: 1.6 }); };
  panel(146, 205, 62, 62, 'bedroom'); panel(467, 150, 62, 62, 'living'); panel(467, 330, 62, 62, 'living'); panel(500, 705, 12, 130, 'kitchen');
  for (const [x, y, r, w] of [[190, 700, 'entrance', 1], [190, 830, 'entrance', 1], [350, 470, 'kitchen', 0], [350, 640, 'kitchen', 0], [350, 790, 'kitchen', 0], [222, 500, 'pantry', 0], [80, 505, 'bath', 0], [80, 634, 'bath', 0], [80, 758, 'bath', 0], [72, 360, 'bedroom', 0]]) spot(x, y, r, !!w);
  // 천장형 시스템 에어컨(1방향, 창가)
  for (const [x, y] of [[146, 58], [437, 58]]) { ceil.add(rbox(M.plastic('#f4f4f2'), 1.05, 0.03, 0.44, m(x), H - 0.015, -m(y), { r: 0.01, cast: false })); ceil.add(rbox(M.plastic('#dcdcd9'), 0.86, 0.032, 0.1, m(x), H - 0.016, -m(y - 10), { r: 0.006, cast: false })); ceil.add(rbox(M.plastic('#c9c9c6'), 0.86, 0.032, 0.16, m(x), H - 0.016, -m(y + 8), { r: 0.006, cast: false })); }
  // 창
  for (const w of PLAN.windows) tall.add(windowUnit(w.x0, w.x1));
  // 문틀 + 문
  const doorM = M.lacquer('#e3e0db', { rough: 0.55 });
  frame(tall, [292, 287, 303, 379], 227, 'y'); frame(tall, [144, 872, 226, 883], 212, 'x'); frame(tall, [144, 600, 155.5, 707], 215, 'y');
  frame(tall, [77, 557, 144, 566], 205, 'x'); frame(tall, [75, 702, 144, 712], 205, 'x');
  const addDoor = d => { tall.add(d); doors.push(d); return d; };
  addDoor(door(290, 379, 92, 226.5, -Math.PI / 2, -1.45, { mat: doorM }));                 // 방문: 북쪽 경첩, 침실 안으로 열림
  addDoor(door(78, 561.5, 65, 204.5, 0, -1.4, { mat: doorM }));                          // 화장실 문(안쪽으로)
  addDoor(door(76, 707, 67, 204.5, 0, 1.4, { mat: doorM }));                             // 샤워실 문(안쪽으로)
  const ed = addDoor(door(144, 878, 82, 211.5, 0, 0, { mat: M.lacquer('#3c4046', { rough: 0.4 }), thick: 0.05 })); ed.userData.door.isOpen = false; ed.userData.door.open = -1.4;
  tall.add(rbox(M.plastic('#1b1c1e'), 0.07, 0.2, 0.03, m(218), 1.05, -8.7, { r: 0.008 })); // 도어락
  // 보일러실 문(민무늬), 설비실 문
  tall.add(slab(doorM, [557, 8, 561, 76], 0, 205)); tall.add(sphere(M.metal('steel'), 0.025, m(554.5), 1.0, -m(16)));
  tall.add(slab(doorM, [113, 868, 150, 871], 0, 210));
  // 팬트리 미닫이(흰 문 + 검은 홈). 두 짝이 함께 남쪽 벽 속(포켓)으로 밀려 들어가 81cm가 다 열린다
  const slit = M.plastic('#1d1d1f');
  const sf = new THREE.Group(); sf.add(slab(doorM, [298.5, 453, 301, 494], 1, 214), slab(slit, [298, 492, 298.5, 494], 1, 214));
  const sl = new THREE.Group(); sl.add(slab(doorM, [294.5, 494, 297, 535], 1, 214), slab(slit, [294, 494, 294.5, 496], 1, 214));
  const pantryBlock = [294, 453, 301, 535];
  sf.userData.door = { slide: true, closed: 0, open: 0.41, isOpen: true, mate: sl, block: pantryBlock }; sf.position.z = 0.41;
  sl.userData.door = { slide: true, closed: 0, open: 0.82, isOpen: true, mate: sf }; sl.position.z = 0.82; tall.add(sf, sl); doors.push(sf, sl);
  // 붙박이장 (침실 북쪽 x 0..144): 흰 문 4짝 + 검은 홈 손잡이
  const wd = M.lacquer('#f4f3f0', { rough: 0.55 }); tall.add(slab(wd, [0, 403, 144, 442], 0, 240));
  for (let i = 0; i < 4; i++) tall.add(slab(wd, [i * 36 + 0.3, 393, (i + 1) * 36 - 0.3, 403], 6, 239.5, { r: 0.004 }));
  for (const x of [36, 108]) tall.add(slab(slit, [x - 1, 392.6, x + 1, 403], 6, 239.5));
  tall.add(slab(M.plastic('#2a2a2c'), [0, 395, 144, 403], 0, 6)); colliders.push([0, 392, 144, 442]);
  // ── 주방(기본 제공): 동쪽 벽 조리대(인덕션·싱크) + 거실 쪽 반도형 카운터 + 북쪽 벽 냉장고장·전자레인지장
  const K = new THREE.Group(); tall.add(K);
  const oak = M.wood('#e1cba9', { rough: 0.55 }), wht = M.lacquer('#f4f3f0', { rough: 0.5 });
  cabinetRun(base, [568, 550, 632, 808], 'W', { colliders, mat: oak }); cabinetRun(base, [451, 808, 632, 872], 'S', { colliders, mat: oak }); cabinetRun(base, [408, 550, 568, 614], 'N', { colliders, mat: oak });
  base.add(slab(M.stone('#f1efea'), [404, 546, 634, 616], 86, 89, { r: 0.004 }));              // 반도형 상판(살짝 돌출)
  // 키큰장: 전자레인지장(311..381) + 냉장고장(381..451)
  K.add(slab(wht, [311, 810, 381, 872], 0, 118)); K.add(slab(wht, [311, 810, 381, 872], 160, 232)); K.add(slab(wht, [311, 850, 381, 872], 118, 160)); K.add(slab(wht, [311, 810, 313, 850], 118, 160)); K.add(slab(wht, [379, 810, 381, 850], 118, 160));
  K.add(slab(wht, [311.3, 808, 380.7, 810], 4, 117.6, { r: 0.004 })); K.add(slab(wht, [311.3, 808, 380.7, 810], 160.4, 231.5, { r: 0.004 }));
  K.add(rbox(M.plastic('#141416', { rough: 0.3 }), 0.5, 0.29, 0.36, m(346), 1.33, -m(832), { r: 0.01 })); K.add(rbox(M.glass({ tint: '#0a0a0c', opacity: 0.75 }), 0.34, 0.2, 0.004, m(336), 1.33, -m(813.8), { cast: false })); K.add(rbox(M.plastic('#2b2c2f'), 0.1, 0.22, 0.004, m(364), 1.33, -m(813.8), { cast: false }));
  K.add(slab(wht, [381, 810, 451, 872], 0, 232)); for (const [a, b] of [[4, 74.6], [75.4, 189.6], [190.4, 231.5]]) K.add(slab(wht, [381.3, 808, 450.7, 810], a, b, { r: 0.004 }));
  K.add(slab(slit, [380.4, 807.6, 381.6, 810], 4, 231.5)); colliders.push([311, 808, 451, 872]);
  // 상부장(북·동) + 오픈 선반 + 후드 + 벽 타일
  K.add(slab(wht, [451, 837, 632, 872], 150, 232)); for (let i = 0; i < 3; i++) K.add(slab(wht, [451.3 + i * 60.3, 835.2, 451 + (i + 1) * 60.3 - 0.3, 837], 150.4, 231.6, { r: 0.004 }));
  K.add(slab(wht, [597, 614, 632, 837], 150, 232)); for (let i = 0; i < 4; i++) K.add(slab(wht, [595.2, 614.3 + i * 55.7, 597, 614 + (i + 1) * 55.7 - 0.3], 150.4, 231.6, { r: 0.004 }));
  K.add(slab(wht, [629, 550, 632, 614], 150, 232)); for (const y of [550, 612]) K.add(slab(wht, [597, y, 632, y + 2], 150, 232)); for (const z of [150, 177, 204, 230]) K.add(slab(wht, [597, 550, 632, 614], z, z + 2));
  const bs = M.tile('#f6f5f2', { size: 0.3, rough: 0.2 }); K.add(slab(bs, [631.2, 550, 632, 837], 89, 150, { cast: false })); K.add(slab(bs, [451, 871.2, 632, 872], 89, 150, { cast: false }));
  const st = M.metal('steel'), ix = m(598), iy = -m(652);
  K.add(rbox(st, 0.48, 0.05, 0.6, m(606), 1.475, iy, { r: 0.006 })); K.add(rbox(M.plastic('#17181a', { rough: 0.2 }), 0.012, 0.045, 0.6, m(582), 1.48, iy, { r: 0.003, cast: false }));
  // 인덕션 3구
  base.add(rbox(M.plastic('#0b0b0c', { rough: 0.08 }), 0.5, 0.006, 0.58, ix, 0.893, iy, { r: 0.004, cast: false }));
  for (const [dx, dz, r] of [[0.1, -0.15, 0.085], [0.1, 0.13, 0.07], [-0.11, 0, 0.1]]) { const t = mesh(new THREE.TorusGeometry(r, 0.0025, 6, 40), M.plastic('#7a7b7e'), { cast: false }); t.rotation.x = Math.PI / 2; t.position.set(ix + dx, 0.8965, iy + dz); base.add(t); }
  // 싱크(동쪽 벽, 인덕션 북쪽)
  const sx = m(597), sy = -m(748);
  base.add(rbox(st, 0.44, 0.005, 0.7, sx, 0.892, sy, { r: 0.002, cast: false })); base.add(rbox(M.metal('gun'), 0.36, 0.006, 0.6, sx - 0.01, 0.8925, sy, { r: 0.03, cast: false })); base.add(cyl(st, 0.03, 0.03, 0.004, sx - 0.01, 0.896, sy, { seg: 20, cast: false }));
  base.add(tube(st, [[sx + 0.25, 0.89, sy], [sx + 0.25, 1.2, sy], [sx + 0.17, 1.27, sy], [sx + 0.09, 1.2, sy]], 0.011, { seg: 24, rseg: 10 })); base.add(cyl(st, 0.02, 0.022, 0.04, sx + 0.25, 0.91, sy)); base.add(rbox(st, 0.012, 0.012, 0.07, sx + 0.25, 0.93, sy + 0.04, { r: 0.004 }));
  // 현관 수납장(신발장): 흰 문 + 검은 홈, 현관 쪽(서)·복도 쪽(남) 두 면
  K.add(slab(wht, [226, 707, 301, 872], 0, 232)); for (let i = 0; i < 4; i++) K.add(slab(wht, [224, 707.3 + i * 41.25, 226, 707 + (i + 1) * 41.25 - 0.3], 4, 231.5, { r: 0.004 }));
  for (let i = 0; i < 2; i++) K.add(slab(wht, [226.3 + i * 37.5, 705, 226 + (i + 1) * 37.5 - 0.3, 707], 4, 231.5, { r: 0.004 }));
  for (const y of [748.25, 830.75]) K.add(slab(slit, [223.6, y - 1, 226, y + 1], 4, 231.5)); K.add(slab(slit, [262.5, 704.6, 264.5, 707], 4, 231.5)); colliders.push([224, 705, 303, 872]);
  base.add(slab(M.stone('#2b2b2d'), [155.5, 752, 226, 760], 0, 0.8, { cast: false }));         // 현관 디딤석
  tall.add(slab(M.mirror(), [155.5, 822, 156.4, 866], 6, 215, { cast: false }));               // 현관 전신거울
  // 팬트리 선반
  const sh = M.lacquer('#efede8', { rough: 0.6 }); const boxes = ['#c9b99a', '#e8e1d2', '#8a9a8e', '#d7cdbd'];
  for (const z of [40, 80, 120, 160, 200]) { K.add(slab(sh, [156, 404, 196, 594], z, z + 2)); K.add(slab(sh, [196, 560, 291, 594], z, z + 2)); for (let i = 0; i < 4; i++) K.add(slab(M.paint(boxes[(i + z) % 4], { grain: 0 }), [160, 412 + i * 45, 192, 448 + i * 45], z + 2, z + 26, { r: 0.006 })); }
  colliders.push([156, 404, 196, 594], [196, 560, 291, 594]);
  // ── 욕실(3분할): 화장실(남) · 세면대+세탁기(중앙, 복도로 열림) · 샤워실(북)
  const cer = M.ceramic(), B = base, ch = M.metal('chrome');
  B.add(rbox(cer, 0.36, 0.4, 0.2, 0.19, 0.6, -5.05, { r: 0.03, seg: 4 })); B.add(rbox(cer, 0.34, 0.36, 0.5, 0.42, 0.2, -5.05, { r: 0.09, seg: 6 })); B.add(rbox(M.plastic('#f6f6f4'), 0.44, 0.04, 0.37, 0.5, 0.4, -5.05, { r: 0.016, seg: 3 })); colliders.push([0, 485, 72, 525]);
  tall.add(rbox(M.metal('gun'), 0.008, 0.14, 0.2, 0.012, 1.0, -5.05, { r: 0.004, cast: false }));
  B.add(slab(oak, [0, 585, 52, 643], 8, 78, { r: 0.004 })); for (const [a, b] of [[585.3, 613.8], [614.2, 642.7]]) B.add(slab(oak, [52, a, 53.8, b], 9, 77, { r: 0.004 })); B.add(slab(M.stone('#f1efea'), [0, 583, 56, 645], 78, 81, { r: 0.004 }));
  B.add(rbox(cer, 0.4, 0.13, 0.5, 0.27, 0.875, -6.14, { r: 0.05, seg: 6 })); B.add(rbox(M.ceramic('#eeeeec'), 0.31, 0.01, 0.41, 0.27, 0.937, -6.14, { r: 0.04, seg: 4, cast: false }));
  B.add(tube(ch, [[0.06, 0.81, -6.14], [0.06, 1.12, -6.14], [0.13, 1.17, -6.14], [0.2, 1.1, -6.14]], 0.011, { seg: 20 }));
  const wm = M.plastic('#f3f3f1', { rough: 0.35 }); B.add(rbox(wm, 0.56, 0.84, 0.58, 0.29, 0.43, -6.74, { r: 0.012 })); B.add(slab(M.stone('#f1efea'), [0, 643, 61, 704], 86, 89, { r: 0.004 }));
  { const t = mesh(new THREE.TorusGeometry(0.19, 0.022, 10, 40), M.plastic('#e4e4e2', { rough: 0.3 })); t.rotation.y = Math.PI / 2; t.position.set(0.575, 0.4, -6.74); B.add(t); B.add(cyl(M.glass({ tint: '#111316', opacity: 0.8 }), 0.175, 0.175, 0.01, 0.573, 0.4, -6.74, { axis: 'x', seg: 36, cast: false })); B.add(rbox(M.plastic('#26272a'), 0.006, 0.07, 0.2, 0.572, 0.78, -6.86, { cast: false })); B.add(cyl(M.plastic('#dcdcda'), 0.035, 0.035, 0.02, 0.578, 0.78, -6.62, { axis: 'x', seg: 20 })); }
  tall.add(slab(wht, [0, 578, 13, 704], 122, 196)); tall.add(slab(M.mirror(), [13, 579, 13.6, 703], 122.5, 195.5, { cast: false })); colliders.push([0, 583, 61, 704]);
  tall.add(tube(ch, [[0.02, 1.1, -5.7], [0.07, 1.1, -5.7], [0.07, 1.1, -5.78]], 0.008, { seg: 8 }));
  tall.add(tube(ch, [[0.03, 1.0, -7.6], [0.06, 1.0, -7.6], [0.06, 2.05, -7.6], [0.3, 2.1, -7.6]], 0.011, { seg: 20 })); tall.add(cyl(ch, 0.11, 0.11, 0.012, 0.32, 2.09, -7.6, { seg: 32 })); tall.add(rbox(ch, 0.05, 0.05, 0.22, 0.04, 1.0, -7.6, { r: 0.012 }));
  // 월패드(거실 동쪽 벽), 스위치
  tall.add(rbox(M.plastic('#161618', { rough: 0.2 }), 0.012, 0.13, 0.22, m(632) - 0.006, 1.42, -m(330), { r: 0.004, cast: false }));
  for (const [x, y] of [[291.6, 270], [303.4, 395], [632 - 0.4, 130]]) tall.add(rbox(M.plastic('#f6f6f4'), 0.008, 0.12, 0.075, m(x), 1.2, -m(y), { r: 0.003, cast: false }));
  return { root, tall, base, ceil, colliders, lights, doors };
}
