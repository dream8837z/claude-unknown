// 침실 가구. 침대는 머리판이 -Z(뒤), 발치가 +Z(앞).
import * as THREE from 'three';
import { M } from '../core/mat.js';
import { rbox, cyl, cushion, mesh, lathe, sphere, uvBox } from '../core/geo.js';
import { FABRICS, WOODS } from './living.js';
const pick = (l, id) => (l.find(o => o.id === id) || l[0]).color;
const BEDDING = [{ id: 'white', nameKo: '화이트', color: '#f4f1ea' }, { id: 'sand', nameKo: '샌드', color: '#d9cdb8' }, { id: 'sage', nameKo: '세이지', color: '#b4bda7' }, { id: 'blue', nameKo: '더스티블루', color: '#a9b6c6' }, { id: 'grey', nameKo: '그레이', color: '#b9b9b8' }];

/** 포켓스프링 매트리스 + 패브릭 헤드보드 저상형 프레임 (매트리스 mw×2.0) */
function bed(v, mw, ml = 2.0) {
  const g = new THREE.Group(), fw = mw + 0.08, hbT = 0.1, L = ml + 0.06 + hbT, z0 = -L / 2;
  const up = M.fabric(pick(FABRICS, v.fabric || 'oat'), 'boucle', { tile: 0.1 }), mat = M.fabric('#f3f1ec', 'knit', { tile: 0.05 }), sheet = M.fabric(pick(BEDDING, v.bedding), 'linen', { tile: 0.02 }), wd = M.wood(pick(WOODS, v.wood || 'oak'));
  // 헤드보드(세로 채널 터프팅)
  const n = Math.round(fw / 0.2), cw = fw / n;
  for (let i = 0; i < n; i++) g.add(rbox(up, cw - 0.004, 0.95, hbT, -fw / 2 + cw * (i + 0.5), 0.14 + 0.475, z0 + hbT / 2, { r: 0.035, seg: 4 }));
  // 프레임
  const fz = z0 + hbT + (ml + 0.06) / 2;
  g.add(rbox(up, fw, 0.22, ml + 0.06, 0, 0.14 + 0.11, fz, { r: 0.03, seg: 3 }));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(rbox(wd, 0.06, 0.14, 0.06, sx * (fw / 2 - 0.08), 0.07, fz + sz * (ml / 2 - 0.08), { r: 0.01 }));
  // 매트리스(테이프 엣지)
  const mz = z0 + hbT + 0.01 + ml / 2, my = 0.36;
  g.add(rbox(mat, mw, 0.28, ml, 0, my + 0.14, mz, { r: 0.05, seg: 5 }));
  for (const y of [my + 0.04, my + 0.24]) g.add(rbox(M.fabric('#d9d5cc', 'linen'), mw + 0.004, 0.008, ml + 0.004, 0, y, mz, { r: 0.003 }));
  // 이불: 속이 찬 두께 + 굵은 주름·잔주름, 가장자리는 둥글게 흘러내린다
  const dl = ml * 0.7, dw = mw + 0.07, top = my + 0.31, dz = mz + (ml - dl) / 2 + 0.03;
  const wr = (x, z) => 0.016 * Math.sin(x * 5.1 + z * 2.3) * Math.cos(z * 3.7 - x * 1.3) + 0.009 * Math.sin(x * 11 - z * 7 + 1.7) + 0.006 * Math.sin(z * 19 + x * 4) * Math.sin(x * 15 - z * 3) + 0.004 * Math.sin(x * 31 + z * 27);
  const dg = new THREE.BoxGeometry(dw, 0.085, dl, 64, 3, 64), p = dg.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ex = Math.abs(x) / (dw / 2), ez = (z + dl / 2) / dl, upper = (y + 0.0425) / 0.085;
    let ny = y + wr(x, z) * (0.35 + 0.65 * upper) + 0.018 * (1 - Math.pow(ex, 4)) * upper;
    if (ex > 0.82) ny -= Math.pow((ex - 0.82) / 0.18, 2) * 0.1 * (1 + 0.2 * Math.sin(z * 13));   // 옆으로 흘러내림
    if (ez > 0.9) ny -= Math.pow((ez - 0.9) / 0.1, 2) * 0.11 * (1 + 0.2 * Math.sin(x * 9));      // 발치
    if (ez < 0.06) ny += (0.06 - ez) * 0.5 * upper;                                             // 접어 올린 끝이 도톰하다
    p.setY(i, ny);
  }
  dg.computeVertexNormals(); const duvet = mesh(uvBox(dg), sheet); duvet.position.set(0, top, dz); g.add(duvet);
  // 접어 넘긴 단(속 시트 색이 보인다)
  const cuffG = new THREE.BoxGeometry(dw - 0.01, 0.06, 0.34, 48, 2, 10), cp = cuffG.attributes.position;
  for (let i = 0; i < cp.count; i++) { const x = cp.getX(i), z = cp.getZ(i), ex = Math.abs(x) / (dw / 2); let ny = cp.getY(i) + wr(x * 1.3, z + 2) * 0.7 + 0.02 * Math.cos(z / 0.34 * Math.PI); if (ex > 0.85) ny -= Math.pow((ex - 0.85) / 0.15, 2) * 0.07; cp.setY(i, ny); }
  cuffG.computeVertexNormals(); const cuff = mesh(uvBox(cuffG), M.fabric('#fbfaf6', 'linen', { tile: 0.02 })); cuff.position.set(0, top + 0.045, dz - dl / 2 + 0.15); g.add(cuff);
  // 베개: 뒤에 세운 큰 베개 2 + 앞에 눕힌 베개 2
  const pw = Math.min(0.7, (mw - 0.1) / 2), pm = M.fabric('#fbfaf6', 'linen', { tile: 0.02 }), sham = M.fabric(pick(BEDDING, v.bedding), 'linen', { tile: 0.02 });
  for (const s of [-1, 1]) {
    const back = cushion(sham, pw, 0.16, 0.5, 0, 0, 0, { puff: 0.7, r: 0.06 }); back.rotation.x = -1.05; back.position.set(s * (pw / 2 + 0.03), my + 0.5, mz - ml / 2 + 0.14); g.add(back);
    const pl = cushion(pm, pw - 0.04, 0.15, 0.42, 0, 0, 0, { puff: 0.8, r: 0.06 }); pl.rotation.x = -0.18; pl.rotation.y = s * 0.05; pl.position.set(s * (pw / 2 + 0.03), my + 0.36, mz - ml / 2 + 0.42); g.add(pl);
  }
  // 발치 담요: 이불 주름을 따라 얹히고 양옆으로 늘어진다
  const tg = new THREE.BoxGeometry(dw + 0.006, 0.022, 0.52, 56, 1, 14), tp = tg.attributes.position, tz = ml / 2 - 0.46 - (dz - mz);
  for (let i = 0; i < tp.count; i++) { const x = tp.getX(i), z = tp.getZ(i), ex = Math.abs(x) / (dw / 2); let ny = tp.getY(i) + wr(x, z + tz) + 0.018 * (1 - Math.pow(ex, 4)) + 0.004 * Math.sin(x * 40 + z * 9); if (ex > 0.82) ny -= Math.pow((ex - 0.82) / 0.18, 2) * 0.1 * (1 + 0.2 * Math.sin((z + tz) * 13)); tp.setY(i, ny); }
  tg.computeVertexNormals(); const th = mesh(uvBox(tg), M.fabric(pick(FABRICS, v.throw || 'sage'), 'knit', { tile: 0.07 })); th.position.set(0, top + 0.058, dz + tz); g.add(th);
  return g;
}
function nightstand(v) {
  const g = new THREE.Group(), wd = M.wood(pick(WOODS, v.wood)), w = 0.45, d = 0.4;
  g.add(rbox(wd, w, 0.36, d, 0, 0.14 + 0.18, 0, { r: 0.008 }));
  for (const y of [0.235, 0.405]) { g.add(rbox(wd, w - 0.012, 0.155, 0.014, 0, y, d / 2 + 0.005, { r: 0.004 })); g.add(cyl(M.metal('brass'), 0.009, 0.009, 0.02, 0, y, d / 2 + 0.02, { axis: 'z', seg: 12 })); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(cyl(wd, 0.016, 0.011, 0.14, sx * (w / 2 - 0.05), 0.07, sz * (d / 2 - 0.05), { seg: 10 }));
  // 무드등
  g.add(lathe(M.ceramic('#e6dccb'), [[0.001, 0], [0.05, 0], [0.06, 0.05], [0.03, 0.13], [0.012, 0.16], [0.001, 0.16]], -0.08, 0.5, -0.04));
  const sh = mesh(new THREE.CylinderGeometry(0.07, 0.095, 0.13, 32, 1, true), new THREE.MeshStandardMaterial({ color: '#f5ecda', emissive: '#ffd9a0', emissiveIntensity: 0.3, roughness: 0.9, side: THREE.DoubleSide })); sh.position.set(-0.08, 0.73, -0.04); g.add(sh);
  g.userData.lamp = { x: -0.08, y: 0.72, z: -0.04, color: '#ffd2a0', intensity: 0.8, distance: 3 };
  g.add(rbox(M.paint('#8a9a8e', { grain: 0 }), 0.14, 0.02, 0.2, 0.1, 0.51, 0.04, { r: 0.003 }));
  return g;
}
function drawers(v, w, h, rows, cols = 1) {
  const g = new THREE.Group(), wd = M.wood(pick(WOODS, v.wood)), d = 0.45, legH = 0.1, bh = h - legH;
  g.add(rbox(wd, w, bh, d, 0, legH + bh / 2, 0, { r: 0.008 }));
  const fh = (bh - 0.02) / rows, fw = (w - 0.012) / cols;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const x = -w / 2 + 0.006 + fw * (c + 0.5), y = legH + 0.01 + fh * (r + 0.5); g.add(rbox(wd, fw - 0.006, fh - 0.006, 0.014, x, y, d / 2 + 0.005, { r: 0.004 })); g.add(rbox(M.metal('brass'), 0.1, 0.008, 0.012, x, y + fh * 0.22, d / 2 + 0.018, { r: 0.003 })); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(cyl(wd, 0.018, 0.012, legH, sx * (w / 2 - 0.06), legH / 2, sz * (d / 2 - 0.06), { seg: 10 }));
  return g;
}
const bedItem = (nameKo, mw, sizeKo, ml = 2.0) => ({ nameKo, fam: 'bed', sizeKo, cat: '침실', size: { w: mw + 0.08, d: +(ml + 0.16).toFixed(3), h: 1.09 }, variants: { fabric: FABRICS, bedding: BEDDING, wood: WOODS }, build: v => bed(v, mw, ml) });
export const items = {
  bedLK: bedItem('포켓스프링 침대 라지킹 180', 1.8, 'LK 180'),
  bedSLK: bedItem('포켓스프링 침대 라지킹 170×207.5', 1.7, 'LK 170', 2.075),
  bedK: bedItem('포켓스프링 침대 킹 160', 1.6, 'K 160'),
  bedQ: bedItem('포켓스프링 침대 퀸 150', 1.5, 'Q 150'),
  bedSS: bedItem('포켓스프링 침대 슈퍼싱글 110', 1.1, 'SS 110'),
  nightstand: { nameKo: '침실 협탁(무드등)', cat: '침실', size: { w: 0.45, d: 0.4, h: 0.8 }, variants: { wood: WOODS }, build: nightstand },
  dresser: { nameKo: '서랍장', cat: '침실', size: { w: 0.9, d: 0.45, h: 0.85 }, variants: { wood: WOODS }, build: v => drawers(v, 0.9, 0.85, 4) },
  vanity: {
    nameKo: '화장대', cat: '침실', size: { w: 0.8, d: 0.45, h: 1.35 }, variants: { wood: WOODS },
    build(v) { const g = drawers(v, 0.8, 0.75, 1, 2), mt = M.metal('brass'); const mr = cyl(M.mirror(), 0.26, 0.26, 0.008, 0, 1.06, -0.19, { axis: 'z', seg: 48 }); g.add(mr); const rim = mesh(new THREE.TorusGeometry(0.262, 0.008, 8, 48), mt); rim.position.set(0, 1.06, -0.19); g.add(rim); g.add(cyl(mt, 0.008, 0.008, 0.1, 0, 0.79, -0.19, { seg: 8 })); return g; },
  },
  floorMirror: {
    nameKo: '전신거울', cat: '침실', size: { w: 0.5, d: 0.3, h: 1.65 }, variants: { wood: WOODS },
    build(v) { const g = new THREE.Group(), wd = M.wood(pick(WOODS, v.wood)), o = new THREE.Group(); o.add(rbox(wd, 0.5, 1.65, 0.025, 0, 0.825, 0, { r: 0.008 })); const mr = mesh(new THREE.PlaneGeometry(0.44, 1.59), M.mirror(), { cast: false }); mr.position.set(0, 0.825, 0.0135); o.add(mr); o.rotation.x = -0.14; o.position.z = 0.1; g.add(o); return g; },
  },
};
