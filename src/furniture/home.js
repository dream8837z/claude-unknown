// 가전·수납·생활 가구
import * as THREE from 'three';
import { M } from '../core/mat.js';
import { rbox, cyl, mesh, tube, sphere, lathe } from '../core/geo.js';
import { FABRICS, WOODS } from './living.js';
const pick = (l, id) => (l.find(o => o.id === id) || l[0]).color;
const APPL = [{ id: 'white', nameKo: '화이트', color: '#f1f0ec' }, { id: 'beige', nameKo: '베이지', color: '#ddd3c3' }, { id: 'grey', nameKo: '그레이', color: '#8d9094' }, { id: 'black', nameKo: '블랙', color: '#2a2b2d' }];

/** 냉장고: cols=문 열 수(1=상냉장·하냉동 2도어, 2=4도어) */
function fridge(v, w = 0.91, d = 0.72, h = 1.82, cols = 2) {
  const g = new THREE.Group(), p = M.lacquer(pick(APPL, v.color), { rough: 0.3 }), side = M.plastic('#c9cacc', { rough: 0.4 }), split = h * 0.42;
  g.add(rbox(side, w, h - 0.02, d - 0.06, 0, h / 2 + 0.01, -0.03, { r: 0.006 })); g.add(rbox(M.plastic('#1d1e20'), w - 0.04, 0.03, d - 0.1, 0, 0.015, -0.03, { r: 0.002 }));
  for (let c = 0; c < cols; c++) { const x = cols === 1 ? 0 : (c ? 1 : -1) * w / 4, dw = w / cols - 0.006;
    g.add(rbox(p, dw, h - split - 0.03, 0.06, x, split + (h - split) / 2, d / 2 - 0.03, { r: 0.006 })); g.add(rbox(p, dw, split - 0.05, 0.06, x, 0.04 + (split - 0.05) / 2, d / 2 - 0.03, { r: 0.006 }));
    if (cols === 1) for (const y of [split + 0.3, split - 0.3]) g.add(rbox(M.metal('steel'), 0.02, 0.3, 0.02, w / 2 - 0.06, y, d / 2 + 0.012, { r: 0.006 }));
  }
  return g;
}
const fridgeItem = (nameKo, sizeKo, w, d, h, cols) => ({ nameKo, fam: 'fridge', sizeKo, cat: '가전', size: { w, d, h }, variants: { color: APPL }, build: v => fridge(v, w, d, h, cols) });
const washer = (nameKo, sizeKo, k, stack) => ({ nameKo, fam: 'washer', sizeKo, cat: '가전', size: { w: +(0.6 * k).toFixed(2), d: +(0.64 * k).toFixed(2), h: +((stack ? 1.7 : 0.85) * k).toFixed(2) }, variants: { color: APPL }, build(v) { const g = new THREE.Group(), b = M.lacquer(pick(APPL, v.color)); drum(g, 0.01, b); if (stack) drum(g, 0.85, b); g.scale.setScalar(k); return g; } });
function styler(v, k = 1) {
  const g = new THREE.Group(), b = M.lacquer(pick(APPL, v.color), { rough: 0.25 }); if (k !== 1) g.scale.set(0.6 / 0.445, 1.965 / 1.84, 0.62 / 0.59);
  g.add(rbox(M.plastic('#c9cacc', { rough: 0.4 }), 0.445, 1.83, 0.53, 0, 0.925, -0.03, { r: 0.008 })); g.add(rbox(M.plastic('#1d1e20'), 0.41, 0.02, 0.5, 0, 0.01, -0.03, { r: 0.002 })); g.add(rbox(b, 0.445, 1.8, 0.05, 0, 0.93, 0.265, { r: 0.008 }));
  g.add(rbox(M.glass({ tint: '#111', opacity: 0.85 }), 0.3, 0.05, 0.004, 0, 1.45, 0.292, { r: 0.002, cast: false })); return g;
}
function drum(g, y, body) {
  g.add(rbox(body, 0.6, 0.84, 0.62, 0, y + 0.42, 0, { r: 0.012 })); g.add(rbox(M.plastic('#1d1e20'), 0.56, 0.02, 0.58, 0, y + 0.002, 0, { r: 0.002 }));
  const ring = mesh(new THREE.TorusGeometry(0.19, 0.03, 12, 40), M.metal('gun')); ring.position.set(0, y + 0.4, 0.31); g.add(ring);
  g.add(cyl(M.glass({ tint: '#1a1f26', opacity: 0.75 }), 0.185, 0.185, 0.02, 0, y + 0.4, 0.315, { axis: 'z', seg: 40, cast: false }));
  g.add(rbox(M.plastic('#17181a', { rough: 0.3 }), 0.5, 0.06, 0.008, 0, y + 0.77, 0.312, { r: 0.003 }));
}
export const items = {
  fridge: fridgeItem('냉장고 4도어(키친핏 600L)', '4도어 600L', 0.91, 0.72, 1.82, 2),
  fridge2: fridgeItem('냉장고 2도어(300L)', '2도어 300L', 0.6, 0.68, 1.72, 1),
  fridgeXL: fridgeItem('냉장고 4도어 대용량(870L)', '4도어 870L', 0.91, 0.92, 1.85, 2),
  fridgeKimchi: fridgeItem('김치냉장고 스탠드형', '김치 스탠드', 0.67, 0.72, 1.8, 1),
  styler: { nameKo: '의류관리기 3벌', fam: 'styler', sizeKo: '3벌', cat: '가전', size: { w: 0.45, d: 0.59, h: 1.85 }, variants: { color: APPL }, build: v => styler(v) },
  styler5: { nameKo: '의류관리기 5벌', fam: 'styler', sizeKo: '5벌', cat: '가전', size: { w: 0.6, d: 0.62, h: 1.97 }, variants: { color: APPL }, build: v => styler(v, 5) },
  washerTower: washer('세탁기·건조기 타워', '타워 21kg', 1, true), washerSingle: washer('드럼 세탁기', '단독 21kg', 1, false), washerTowerXL: washer('세탁기·건조기 타워 대용량', '타워 25kg', 1.15, true),
  airPurifier: {
    nameKo: '공기청정기', cat: '가전', size: { w: 0.32, d: 0.32, h: 0.6 }, variants: { color: APPL },
    build(v) { const g = new THREE.Group(), b = M.plastic(pick(APPL, v.color), { rough: 0.5 }); g.add(rbox(b, 0.32, 0.59, 0.32, 0, 0.295, 0, { r: 0.05, seg: 5 })); g.add(cyl(M.plastic('#2b2c2e'), 0.12, 0.12, 0.01, 0, 0.592, 0, { seg: 32 })); for (let i = 0; i < 9; i++) g.add(rbox(M.plastic('#2b2c2e'), 0.24, 0.006, 0.003, 0, 0.1 + i * 0.03, 0.161)); return g; },
  },
  standAircon: {
    nameKo: '스탠드 에어컨', cat: '가전', size: { w: 0.36, d: 0.36, h: 1.85 }, variants: { color: APPL },
    build(v) { const g = new THREE.Group(), b = M.lacquer(pick(APPL, v.color)); g.add(cyl(b, 0.17, 0.18, 1.84, 0, 0.92, 0, { seg: 40 })); for (const y of [1.3, 1.55]) g.add(cyl(M.plastic('#1d1e20'), 0.085, 0.085, 0.01, 0, y, 0.172, { axis: 'z', seg: 32 })); return g; },
  },
  microwaveCabinet: {
    nameKo: '전자레인지 수납장', cat: '주방', size: { w: 0.6, d: 0.45, h: 1.25 }, variants: { wood: WOODS },
    build(v) {
      const g = new THREE.Group(), wd = M.wood(pick(WOODS, v.wood)), w = 0.6, d = 0.45;
      for (const s of [-1, 1]) g.add(rbox(wd, 0.02, 1.25, d, s * (w / 2 - 0.01), 0.625, 0, { r: 0.004, rot: true }));
      for (const y of [0.05, 0.62, 0.95, 1.24]) g.add(rbox(wd, w - 0.04, 0.02, d, 0, y, 0, { r: 0.004 }));
      g.add(rbox(wd, w - 0.046, 0.54, 0.016, 0, 0.335, d / 2 - 0.008, { r: 0.004 }));
      g.add(rbox(M.plastic('#e9e8e4'), 0.46, 0.27, 0.34, 0, 0.765, 0, { r: 0.01 })); g.add(rbox(M.glass({ tint: '#111', opacity: 0.8 }), 0.3, 0.2, 0.004, -0.06, 0.765, 0.172, { r: 0.002, cast: false }));
      g.add(lathe(M.plastic('#f4f1ea'), [[0.001, 0], [0.1, 0], [0.12, 0.08], [0.11, 0.17], [0.06, 0.21], [0.001, 0.21]], 0, 0.96, 0)); return g;
    },
  },
  hanger: {
    nameKo: '행거', cat: '수납', size: { w: 1.04, d: 0.45, h: 1.67 }, variants: { wood: WOODS },
    build(v) {
      const g = new THREE.Group(), mt = M.metal('black'), wd = M.wood(pick(WOODS, v.wood));
      g.add(tube(mt, [[-0.48, 0, 0], [-0.48, 1.58, 0], [0.48, 1.58, 0], [0.48, 0, 0]], 0.012, { seg: 40, rseg: 8 }));
      for (const s of [-1, 1]) g.add(cyl(mt, 0.012, 0.012, 0.44, s * 0.48, 0.012, 0, { axis: 'z', seg: 8 }));
      g.add(rbox(wd, 0.94, 0.018, 0.36, 0, 0.18, 0, { r: 0.004 }));
      FABRICS.forEach((f, i) => g.add(rbox(M.fabric(f.color, 'linen'), 0.04, 0.72 - (i % 3) * 0.09, 0.4, -0.33 + i * 0.13, 1.16 + (i % 3) * 0.045, 0, { r: 0.018, seg: 3 })));
      return g;
    },
  },
  laundryBasket: { nameKo: '빨래 바구니', cat: '수납', size: { w: 0.4, d: 0.4, h: 0.5 }, variants: { fabric: FABRICS }, build(v) { const m = M.fabric(pick(FABRICS, v.fabric), 'knit', { tile: 0.12 }); const o = mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.5, 32, 1, true), m); o.material.side = THREE.DoubleSide; o.position.y = 0.25; const g = new THREE.Group(); g.add(o, cyl(m, 0.16, 0.16, 0.01, 0, 0.005, 0)); return g; } },
  shoeRack: {
    nameKo: '신발장', cat: '수납', size: { w: 0.8, d: 0.35, h: 1.0 }, variants: { wood: WOODS },
    build(v) { const g = new THREE.Group(), wd = M.wood(pick(WOODS, v.wood)); g.add(rbox(wd, 0.8, 0.96, 0.35, 0, 0.52, 0, { r: 0.006 })); for (const s of [-1, 1]) g.add(rbox(wd, 0.394, 0.93, 0.016, s * 0.2, 0.52, 0.18, { r: 0.004 })); for (const s of [-1, 1]) g.add(rbox(M.metal('black'), 0.008, 0.14, 0.012, s * 0.03, 0.6, 0.194)); g.add(rbox(M.plastic('#222'), 0.74, 0.04, 0.3, 0, 0.02, 0)); return g; },
  },
  wallShelf: { nameKo: '벽 선반', cat: '수납', size: { w: 0.8, d: 0.2, h: 0.24 }, wall: 1.4, variants: { wood: WOODS }, build(v) { const g = new THREE.Group(), wd = M.wood(pick(WOODS, v.wood)); g.add(rbox(wd, 0.8, 0.024, 0.2, 0, 0.012, 0, { r: 0.005 })); ['#8a9a8e', '#c9b99a', '#6f7f96'].forEach((c, i) => g.add(rbox(M.paint(c, { grain: 0 }), 0.03, 0.19 - i * 0.02, 0.14, -0.3 + i * 0.033, 0.12 - i * 0.01, 0, { r: 0.002 }))); g.add(sphere(M.ceramic('#e9e2d4'), 0.05, 0.22, 0.07, 0, { sy: 1.2 })); return g; } },
  desk: { nameKo: '일반 책상(120)', cat: '서재', size: { w: 1.2, d: 0.6, h: 0.73 }, variants: { wood: WOODS }, build(v) { const g = new THREE.Group(), wd = M.wood(pick(WOODS, v.wood)), mt = M.metal('black'); g.add(rbox(wd, 1.2, 0.028, 0.6, 0, 0.716, 0, { r: 0.006 })); for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(rbox(mt, 0.035, 0.7, 0.035, sx * 0.56, 0.35, sz * 0.26, { r: 0.004 })); return g; } },
};
