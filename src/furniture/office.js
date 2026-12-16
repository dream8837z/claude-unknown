// 컴퓨터 책상 세트·의자·식탁
import * as THREE from 'three';
import { M } from '../core/mat.js';
import { rbox, cyl, cushion, tube, mesh, sphere } from '../core/geo.js';
import { painted } from '../core/tex.js';
import { FABRICS, WOODS } from './living.js';
const pick = (l, id) => (l.find(o => o.id === id) || l[0]).color;

function monitorScreen() {
  return painted(512, 288, (c, w, h) => {
    c.fillStyle = '#1e2430'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a3242'; c.fillRect(0, 0, 96, h); c.fillStyle = '#161b24'; c.fillRect(0, 0, w, 18);
    const cols = ['#7fb4ff', '#c9d3e3', '#f0b36e', '#8fd19e', '#c9d3e3', '#e58fa3'];
    for (let i = 0; i < 17; i++) { let x = 112 + (i % 4) * 10; for (let k = 0; k < 2 + (i * 7) % 4; k++) { const len = 24 + ((i * 13 + k * 29) % 70); c.fillStyle = cols[(i + k) % cols.length]; c.fillRect(x, 30 + i * 14, len, 5); x += len + 8; } }
    for (let i = 0; i < 12; i++) { c.fillStyle = '#56627a'; c.fillRect(10, 30 + i * 16, 40 + (i * 17) % 36, 5); }
  });
}
function deskSet(v, w) {
  const g = new THREE.Group(), d = 0.6, h = 0.73, top = M.wood(pick(WOODS, v.wood), { rough: 0.45 }), mt = M.metal(v.wood === 'white' ? 'alu' : 'black'), bk = M.plastic('#131315', { rough: 0.4 });
  g.add(rbox(top, w, 0.028, d, 0, h - 0.014, 0, { r: 0.006 }));
  for (const s of [-1, 1]) { const x = s * (w / 2 - 0.05); g.add(rbox(mt, 0.045, h - 0.03, 0.03, x, (h - 0.03) / 2, -d / 2 + 0.06, { r: 0.004 })); g.add(rbox(mt, 0.045, h - 0.03, 0.03, x, (h - 0.03) / 2, d / 2 - 0.06, { r: 0.004 })); g.add(rbox(mt, 0.045, 0.03, d - 0.12, x, h - 0.045, 0, { r: 0.004 })); }
  g.add(rbox(mt, w - 0.1, 0.03, 0.02, 0, h - 0.045, -d / 2 + 0.06));
  // 27" 모니터
  const mw = 0.614, mh = 0.365, my = h + 0.11 + mh / 2;
  g.add(rbox(bk, mw, mh, 0.022, -0.08, my, -0.14, { r: 0.005 }));
  const s = mesh(new THREE.PlaneGeometry(mw - 0.014, mh - 0.02), M.screen(monitorScreen(), 0.85), { cast: false }); s.position.set(-0.08, my + 0.003, -0.1285); g.add(s);
  g.add(rbox(bk, 0.05, 0.16, 0.02, -0.08, h + 0.08, -0.165, { r: 0.004 })); g.add(rbox(bk, 0.24, 0.012, 0.18, -0.08, h + 0.006, -0.15, { r: 0.004 }));
  // 키보드·마우스·패드
  g.add(rbox(M.fabric('#2a2b2e', 'linen', { tile: 0.03 }), 0.7, 0.003, 0.3, -0.06, h + 0.0015, 0.1, { r: 0.001, cast: false }));
  g.add(rbox(M.plastic('#e8e6e1'), 0.36, 0.018, 0.125, -0.12, h + 0.012, 0.1, { r: 0.005 }));
  const key = new THREE.BoxGeometry(0.0165, 0.006, 0.0165), keys = new THREE.InstancedMesh(key, M.plastic('#f6f5f2', { rough: 0.6 }), 75), mm = new THREE.Matrix4();
  for (let r = 0; r < 5; r++) for (let c = 0; c < 15; c++) { mm.setPosition(-0.12 - 0.166 + c * 0.0237, h + 0.024, 0.1 - 0.047 + r * 0.0235); keys.setMatrixAt(r * 15 + c, mm); } g.add(keys);
  g.add(sphere(M.plastic('#e8e6e1'), 0.032, 0.17, h + 0.012, 0.11, { sx: 1, sy: 0.55, sz: 1.6 }));
  // 본체 (강화유리 측면)
  const px = w / 2 - 0.16;
  g.add(rbox(bk, 0.21, 0.44, 0.42, px, h + 0.22, -0.06, { r: 0.008 }));
  const gl = mesh(new THREE.PlaneGeometry(0.38, 0.4), M.glass({ tint: '#223', opacity: 0.45 }), { cast: false }); gl.rotation.y = -Math.PI / 2; gl.position.set(px - 0.106, h + 0.22, -0.06); g.add(gl);
  for (const z of [-0.16, 0.04]) { const ring = mesh(new THREE.TorusGeometry(0.05, 0.006, 8, 28), M.emissive('#7fd0ff', 1.4), { cast: false }); ring.rotation.y = Math.PI / 2; ring.position.set(px - 0.1, h + 0.25, z); g.add(ring); }
  // 스탠드
  const lx = -w / 2 + 0.12; g.add(cyl(mt, 0.07, 0.075, 0.015, lx, h + 0.008, -0.16, { seg: 32 }));
  g.add(tube(mt, [[lx, h + 0.01, -0.16], [lx, h + 0.3, -0.18], [lx + 0.16, h + 0.42, -0.1]], 0.007, { seg: 16, rseg: 8 }));
  const hd = cyl(mt, 0.035, 0.06, 0.07, lx + 0.18, h + 0.4, -0.085, { seg: 24 }); hd.rotation.z = -0.6; g.add(hd);
  g.userData.lamp = { x: lx + 0.2, y: h + 0.36, z: -0.08, color: '#ffe6c2', intensity: 0.6, distance: 2 };
  return g;
}
function officeChair(v) {
  const g = new THREE.Group(), f = M.fabric(pick(FABRICS, v.fabric || 'char'), 'knit', { tile: 0.04 }), bk = M.plastic('#1a1a1c', { rough: 0.5 }), mt = M.metal('alu');
  for (let i = 0; i < 5; i++) { const a = i * 1.2566, x = Math.cos(a), z = Math.sin(a); g.add(tube(bk, [[0, 0.11, 0], [x * 0.15, 0.085, z * 0.15], [x * 0.3, 0.06, z * 0.3]], 0.017, { seg: 6, rseg: 8 })); g.add(sphere(bk, 0.028, x * 0.3, 0.028, z * 0.3, { seg: 12 })); }
  g.add(cyl(mt, 0.024, 0.03, 0.3, 0, 0.26, 0, { seg: 16 })); g.add(rbox(bk, 0.22, 0.03, 0.22, 0, 0.415, 0, { r: 0.01 }));
  g.add(cushion(f, 0.5, 0.09, 0.48, 0, 0.475, 0.02, { puff: 0.25, r: 0.04 }));
  const b = cushion(f, 0.46, 0.56, 0.07, 0, 0.84, -0.24, { puff: 0.2, r: 0.03 }); b.rotation.x = -0.12; g.add(b);
  g.add(tube(bk, [[0, 0.42, -0.1], [0, 0.44, -0.27], [0, 0.72, -0.3]], 0.02, { seg: 10, rseg: 8 }));
  for (const s of [-1, 1]) { g.add(tube(bk, [[s * 0.2, 0.43, 0], [s * 0.28, 0.5, 0], [s * 0.28, 0.66, 0]], 0.012, { seg: 8, rseg: 8 })); g.add(rbox(bk, 0.06, 0.025, 0.24, s * 0.28, 0.672, 0.01, { r: 0.01 })); }
  return g;
}
function woodChair(v) {
  const g = new THREE.Group(), wd = M.wood(pick(WOODS, v.wood), { rough: 0.5 });
  g.add(rbox(wd, 0.42, 0.03, 0.42, 0, 0.45, 0, { r: 0.012 }));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(cyl(wd, 0.016, 0.012, 0.44, sx * 0.17, 0.22, sz * 0.17, { seg: 12 }));
  for (const sx of [-1, 1]) g.add(cyl(wd, 0.014, 0.014, 0.4, sx * 0.17, 0.66, -0.19, { seg: 12 }));
  g.add(rbox(wd, 0.4, 0.1, 0.02, 0, 0.8, -0.19, { r: 0.008 })); return g;
}
const dining = (nameKo, sizeKo, W) => ({
  nameKo, fam: 'dining', sizeKo, cat: '주방', size: { w: W, d: 0.8, h: 0.74 }, variants: { wood: WOODS },
  build(v) { const g = new THREE.Group(), wd = M.wood(pick(WOODS, v.wood), { rough: 0.45 }); g.add(rbox(wd, W, 0.03, 0.8, 0, 0.725, 0, { r: 0.01 })); for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(cyl(wd, 0.025, 0.018, 0.71, sx * (W / 2 - 0.07), 0.355, sz * 0.33, { seg: 14 })); return g; },
});
export const items = {
  deskSet: { nameKo: '컴퓨터 책상 세트(120)', fam: 'desk', sizeKo: '120', cat: '서재', size: { w: 1.2, d: 0.6, h: 1.22 }, variants: { wood: WOODS }, build: v => deskSet(v, 1.2) },
  deskSet160: { nameKo: '컴퓨터 책상 세트(160)', fam: 'desk', sizeKo: '160', cat: '서재', size: { w: 1.6, d: 0.6, h: 1.22 }, variants: { wood: WOODS }, build: v => deskSet(v, 1.6) },
  deskSet140: { nameKo: '컴퓨터 책상 세트(140)', fam: 'desk', sizeKo: '140', cat: '서재', size: { w: 1.4, d: 0.6, h: 1.22 }, variants: { wood: WOODS }, build: v => deskSet(v, 1.4) },
  officeChair: { nameKo: '사무용 의자', cat: '서재', size: { w: 0.62, d: 0.62, h: 1.12 }, variants: { fabric: FABRICS }, build: officeChair },
  diningTable: dining('2인 식탁', '2인', 0.8), diningTable4: dining('4인 식탁', '4인', 1.2), diningTable6: dining('6인 식탁', '6인', 1.6),
  diningChair: { nameKo: '원목 의자', cat: '주방', size: { w: 0.44, d: 0.46, h: 0.86 }, variants: { wood: WOODS }, build: woodChair },
  stool: { nameKo: '스툴', cat: '주방', size: { w: 0.34, d: 0.34, h: 0.45 }, variants: { wood: WOODS }, build(v) { const g = new THREE.Group(), wd = M.wood(pick(WOODS, v.wood)); g.add(cyl(wd, 0.17, 0.17, 0.035, 0, 0.43, 0, { seg: 40 })); for (let i = 0; i < 3; i++) { const a = i * 2.094; g.add(tube(wd, [[Math.cos(a) * 0.09, 0.42, Math.sin(a) * 0.09], [Math.cos(a) * 0.15, 0.01, Math.sin(a) * 0.15]], 0.014, { seg: 2, rseg: 10 })); } return g; } },
};
