// 거실 가구. 원점 = 바닥 위 footprint 중심, 앞 = +Z, 단위 m.
import * as THREE from 'three';
import { M } from '../core/mat.js';
import { rbox, box, cyl, cushion, group, lathe, sphere, tube, mesh, uvBox } from '../core/geo.js';
import { painted } from '../core/tex.js';

const FABRICS = [
  { id: 'oat', nameKo: '오트밀', color: '#d6ccbb' }, { id: 'sage', nameKo: '세이지', color: '#a9b39b' },
  { id: 'char', nameKo: '차콜', color: '#55565a' }, { id: 'terra', nameKo: '테라코타', color: '#b9765a' },
  { id: 'navy', nameKo: '네이비', color: '#3d4a63' }, { id: 'ivory', nameKo: '아이보리', color: '#ece6da' },
];
const WOODS = [
  { id: 'oak', nameKo: '오크', color: '#c49a68' }, { id: 'walnut', nameKo: '월넛', color: '#7a5237' },
  { id: 'white', nameKo: '화이트', color: '#efece6' }, { id: 'black', nameKo: '블랙', color: '#2b2a29' },
];
export { FABRICS, WOODS };
const pick = (list, id) => (list.find(o => o.id === id) || list[0]).color;

function sofa(w, v, seats) {
  const g = new THREE.Group(), d = 0.92, f = M.fabric(pick(FABRICS, v.fabric), 'linen'), leg = M.wood(pick(WOODS, v.wood), { rough: 0.45 });
  const armW = 0.16, seatH = 0.42, baseH = 0.2, legH = 0.13;
  g.add(rbox(f, w, baseH, d - 0.04, 0, legH + baseH / 2, 0, { r: 0.03, seg: 4 }));
  g.add(rbox(f, w - 2 * armW + 0.02, 0.5, 0.2, 0, legH + baseH + 0.25, -d / 2 + 0.12, { r: 0.07, seg: 5 }));
  for (const s of [-1, 1]) g.add(rbox(f, armW, 0.44, d - 0.04, s * (w / 2 - armW / 2), legH + baseH + 0.2, 0, { r: 0.07, seg: 5 }));
  const sw = (w - 2 * armW) / seats;
  for (let i = 0; i < seats; i++) {
    const x = -w / 2 + armW + sw * (i + 0.5);
    g.add(cushion(f, sw - 0.012, 0.17, d - 0.3, x, legH + baseH + 0.075, 0.1, { puff: 0.3, r: 0.06 }));
    const b = cushion(f, sw - 0.03, 0.46, 0.2, x, legH + baseH + 0.36, -d / 2 + 0.3, { puff: 0.25, r: 0.085 }); b.rotation.x = -0.2; g.add(b);
  }
  const p1 = cushion(M.fabric(pick(FABRICS, v.accent || 'sage'), 'knit', { tile: 0.1 }), 0.44, 0.44, 0.15, -w / 2 + armW + 0.25, legH + baseH + 0.36, -0.02, { puff: 0.6, r: 0.07 }); p1.rotation.set(-0.35, 0.3, 0.08); g.add(p1);
  if (seats > 2) { const p2 = cushion(M.fabric('#efe8db', 'boucle', { tile: 0.12 }), 0.4, 0.4, 0.14, w / 2 - armW - 0.24, legH + baseH + 0.34, -0.02, { puff: 0.6, r: 0.065 }); p2.rotation.set(-0.38, -0.35, -0.06); g.add(p2); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = cyl(leg, 0.022, 0.014, legH, sx * (w / 2 - 0.09), legH / 2, sz * (d / 2 - 0.1), { seg: 12 }); g.add(l); }
  return g;
}
function roundTable(v, r, h, { shelf = false } = {}) {
  const g = new THREE.Group(), top = M.wood(pick(WOODS, v.wood), { rough: 0.4 }), mt = M.metal(v.metal || 'black');
  g.add(cyl(top, r, r, 0.022, 0, h - 0.011, 0, { seg: 48 }));
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; g.add(tube(mt, [[Math.cos(a) * r * 0.55, h - 0.02, Math.sin(a) * r * 0.55], [Math.cos(a) * r * 0.8, 0.006, Math.sin(a) * r * 0.8]], 0.008, { seg: 2, rseg: 8 })); }
  if (shelf) g.add(cyl(top, r * 0.62, r * 0.62, 0.016, 0, h * 0.38, 0, { seg: 40 }));
  return g;
}
function plantPot(v, h) {
  const g = new THREE.Group(), pot = M.ceramic(v.pot === 'terra' ? '#b7735a' : '#f2efe9'), leaf = M.leaf('#4d7447'), leaf2 = M.leaf('#6d9461');
  const pr = 0.15, ph = 0.28;
  g.add(lathe(pot, [[0.001, 0], [pr * 0.72, 0], [pr, ph], [pr * 0.94, ph], [pr * 0.9, ph - 0.03], [0.001, ph - 0.03]]));
  g.add(cyl(M.plastic('#3a2c22', { rough: 1 }), pr * 0.9, pr * 0.9, 0.01, 0, ph - 0.028, 0));
  const n = 13;
  for (let i = 0; i < n; i++) { // 산세베리아형 잎
    const a = i * 2.4, lr = 0.02 + (i / n) * 0.07, lh = h * (0.55 + ((i * 37) % 10) / 22), lw = 0.05 + ((i * 13) % 5) / 100;
    const s = new THREE.Shape(); s.moveTo(-lw / 2, 0); s.quadraticCurveTo(-lw * 0.75, lh * 0.55, 0, lh); s.quadraticCurveTo(lw * 0.75, lh * 0.55, lw / 2, 0);
    const m = mesh(new THREE.ShapeGeometry(s, 6), i % 3 ? leaf : leaf2); m.position.set(Math.cos(a) * lr, ph - 0.03, Math.sin(a) * lr); m.rotation.set(0, -a + 1.57, 0); m.rotateX((lr / 0.09) * 0.32); g.add(m);
  }
  return g;
}
function tvScreen() {
  return painted(512, 288, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f6c18a'); g.addColorStop(0.5, '#e58f7a'); g.addColorStop(1, '#3b4a6b'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fbe9c8'; c.beginPath(); c.arc(w * 0.7, h * 0.46, 26, 0, 7); c.fill();
    c.fillStyle = '#2a3350'; c.beginPath(); c.moveTo(0, h * 0.72); for (let x = 0; x <= w; x += 32) c.lineTo(x, h * (0.62 + 0.1 * Math.sin(x * 0.02) + 0.04 * Math.sin(x * 0.07))); c.lineTo(w, h); c.lineTo(0, h); c.fill();
    c.fillStyle = '#1b2238'; c.beginPath(); c.moveTo(0, h * 0.85); for (let x = 0; x <= w; x += 32) c.lineTo(x, h * (0.8 + 0.06 * Math.sin(x * 0.03 + 2))); c.lineTo(w, h); c.lineTo(0, h); c.fill();
  });
}

const tvConsoleItem = W => ({
  nameKo: `TV 거실장 ${W * 100}`, fam: 'tvConsole', sizeKo: `${W * 100}`, cat: '거실', size: { w: W, d: 0.4, h: 0.45 }, variants: { wood: WOODS },
  build(v) {
      const g = new THREE.Group(), wd = M.wood(pick(WOODS, v.wood)), w = W, d = 0.4;
      g.add(rbox(wd, w, 0.32, d, 0, 0.29, 0, { r: 0.006 }));
      for (let i = 0; i < 3; i++) g.add(rbox(wd, w / 3 - 0.008, 0.29, 0.016, -w / 3 + i * w / 3, 0.29, d / 2 + 0.006, { r: 0.004 }));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(cyl(M.metal('black'), 0.012, 0.01, 0.13, sx * (w / 2 - 0.08), 0.065, sz * (d / 2 - 0.06), { seg: 10 }));
      return g;
  },
});
const RUG_TONES = [{ id: 'beige', nameKo: '베이지', color: '#e7dfd1' }, { id: 'grey', nameKo: '그레이', color: '#cfd0cf' }, { id: 'sage', nameKo: '세이지', color: '#c5ccb9' }, { id: 'terra', nameKo: '테라코타', color: '#c99a7f' }, { id: 'navy', nameKo: '네이비', color: '#5b6880' }];
const rugItem = (W, D) => ({
  nameKo: `러그 ${W * 100}×${D * 100}`, fam: 'rug', sizeKo: `${W * 100}×${D * 100}`, cat: '거실', size: { w: W, d: D, h: 0.012 }, flat: true, variants: { tone: RUG_TONES },
  build(v) { const base = pick(RUG_TONES, v.tone); const o = rbox(M.rug({ base, accent: new THREE.Color(base).multiplyScalar(0.78).getStyle(), line: new THREE.Color(base).multiplyScalar(0.6).getStyle() }), W, 0.012, D, 0, 0.006, 0, { r: 0.005, cast: false }); const uv = o.geometry.attributes.uv, p = o.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / W + 0.5, p.getZ(i) / D + 0.5); return group(o); },
});
/** TV: 대각선 인치로 크기를 정한다(16:9) */
const tvItem = inch => { const sw = inch * 0.0254 * 0.8716, sh = inch * 0.0254 * 0.4903, w = +(sw + 0.016).toFixed(2), bh = sh + 0.016, foot = Math.min(0.28, 0.2 + inch * 0.001); return {
  nameKo: `${inch}인치 TV`, fam: 'tv', sizeKo: `${inch}″`, cat: '거실', size: { w, d: +(foot + 0.02).toFixed(2), h: +(bh + 0.05).toFixed(2) }, surface: true, mount: true,
  build() {
    const g = new THREE.Group(), bk = M.plastic('#0d0d0f', { rough: 0.35 });
    g.add(rbox(bk, w, bh, 0.03, 0, 0.05 + bh / 2, 0, { r: 0.006 }));
    const s = mesh(new THREE.PlaneGeometry(sw, sh), M.screen(tvScreen(), 0.9), { cast: false }); s.position.set(0, 0.05 + bh / 2, 0.0156); s.userData.screen = true; g.add(s);
    for (const sx of [-1, 1]) { const ft = rbox(bk, 0.03, 0.05, foot, sx * w * 0.34, 0.028, 0, { r: 0.006 }); ft.userData.stand = true; g.add(ft); }
    g.userData.toggle = { labelKo: 'TV 켜기/끄기', target: s }; return g;
  },
}; };
export const items = {
  sofa2: { nameKo: '2인 소파', fam: 'sofa', sizeKo: '2인', cat: '거실', size: { w: 1.6, d: 0.92, h: 0.92 }, variants: { fabric: FABRICS, wood: WOODS }, build: v => sofa(1.6, v, 2) },
  sofa3: { nameKo: '3인 패브릭 소파', fam: 'sofa', sizeKo: '3인', cat: '거실', size: { w: 2.1, d: 0.92, h: 0.92 }, variants: { fabric: FABRICS, wood: WOODS }, build: v => sofa(2.1, v, 3) },
  sofa4: { nameKo: '4인 패브릭 소파', fam: 'sofa', sizeKo: '4인', cat: '거실', size: { w: 2.6, d: 0.92, h: 0.92 }, variants: { fabric: FABRICS, wood: WOODS }, build: v => sofa(2.6, v, 4) },
  armchair: {
    nameKo: '1인 암체어', cat: '거실', size: { w: 0.78, d: 0.8, h: 0.78 }, variants: { fabric: FABRICS, wood: WOODS },
    build(v) {
      const g = new THREE.Group(), f = M.fabric(pick(FABRICS, v.fabric), 'boucle', { tile: 0.12 }), wd = M.wood(pick(WOODS, v.wood));
      g.add(cushion(f, 0.68, 0.16, 0.6, 0, 0.35, 0.04, { puff: 0.3, r: 0.06 }));
      const b = cushion(f, 0.62, 0.46, 0.16, 0, 0.58, -0.28, { puff: 0.3, r: 0.07 }); b.rotation.x = -0.22; g.add(b);
      for (const s of [-1, 1]) { g.add(rbox(wd, 0.04, 0.03, 0.72, s * 0.36, 0.52, 0, { r: 0.012 })); for (const z of [-0.32, 0.32]) g.add(rbox(wd, 0.04, 0.52, 0.04, s * 0.36, 0.26, z, { r: 0.012 })); g.add(rbox(wd, 0.03, 0.04, 0.62, s * 0.36, 0.26, 0, { r: 0.01 })); }
      g.add(rbox(wd, 0.7, 0.04, 0.03, 0, 0.26, 0.3, { r: 0.01 })); g.add(rbox(wd, 0.7, 0.04, 0.03, 0, 0.26, -0.3, { r: 0.01 })); return g;
    },
  },
  sideTable: { nameKo: '거실 협탁', cat: '거실', size: { w: 0.45, d: 0.45, h: 0.52 }, variants: { wood: WOODS }, build: v => { const g = roundTable(v, 0.22, 0.52, { shelf: true }); g.add(lathe(M.ceramic('#e9e2d4'), [[0.001, 0], [0.035, 0], [0.05, 0.06], [0.03, 0.13], [0.022, 0.16], [0.001, 0.16]], 0.06, 0.52, -0.04)); return g; } },
  coffeeTable: { nameKo: '커피 테이블', cat: '거실', size: { w: 0.8, d: 0.8, h: 0.36 }, variants: { wood: WOODS }, build: v => roundTable(v, 0.4, 0.36) },
  tvConsole: tvConsoleItem(1.6), tvConsole200: tvConsoleItem(2.0), tvConsole240: tvConsoleItem(2.4),
  tv43: tvItem(43), tv55: tvItem(55), tv65: tvItem(65), tv75: tvItem(75), tv85: tvItem(85), tv98: tvItem(98),
  rug: rugItem(2.0, 1.4), rug240: rugItem(2.4, 1.7), rug300: rugItem(3.0, 2.0),
  rugRound: {
    nameKo: '원형 러그 150', cat: '거실', size: { w: 1.5, d: 1.5, h: 0.012 }, flat: true, variants: { fabric: FABRICS },
    build(v) { return group(cyl(M.fabric(pick(FABRICS, v.fabric), 'boucle', { tile: 0.1 }), 0.75, 0.75, 0.012, 0, 0.006, 0, { seg: 64, cast: false })); },
  },
  floorLamp: {
    nameKo: '플로어 램프', cat: '거실', size: { w: 0.4, d: 0.4, h: 1.55 }, variants: { metal: [{ id: 'brass', nameKo: '브라스', color: 'brass' }, { id: 'black', nameKo: '블랙', color: 'black' }] },
    build(v) {
      const g = new THREE.Group(), mt = M.metal(pick(this.variants.metal, v.metal));
      g.add(cyl(mt, 0.14, 0.15, 0.018, 0, 0.009, 0, { seg: 40 })); g.add(cyl(mt, 0.011, 0.011, 1.28, 0, 0.65, 0, { seg: 12 }));
      const shade = mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.26, 40, 1, true), new THREE.MeshStandardMaterial({ color: '#f3ead8', emissive: '#ffd9a0', emissiveIntensity: 0.25, roughness: 0.9, side: THREE.DoubleSide })); shade.position.y = 1.42; g.add(shade);
      g.add(sphere(M.emissive('#ffe2b0', 1.2), 0.04, 0, 1.4, 0));
      g.userData.lamp = { y: 1.4, color: '#ffd7a1', intensity: 1.6, distance: 5 }; return g;
    },
  },
  plant: { nameKo: '화분(스투키)', cat: '소품', size: { w: 0.4, d: 0.4, h: 0.9 }, variants: { pot: [{ id: 'white', nameKo: '화이트', color: '#fff' }, { id: 'terra', nameKo: '테라코타', color: '#b7735a' }] }, build: v => { const g = plantPot(v, 0.95); g.scale.setScalar(0.78); const o = new THREE.Group(); o.add(g); g.position.set(0.011, 0, -0.03); return o; } },
  tableLamp: {
    nameKo: '탁상 램프', cat: '소품', size: { w: 0.24, d: 0.24, h: 0.42 }, surface: true, variants: { metal: [{ id: 'brass', nameKo: '브라스', color: 'brass' }, { id: 'black', nameKo: '블랙', color: 'black' }] },
    build(v) {
      const g = new THREE.Group(), mt = M.metal(pick(this.variants.metal, v.metal));
      g.add(cyl(mt, 0.07, 0.075, 0.014, 0, 0.007, 0, { seg: 32 })); g.add(cyl(mt, 0.008, 0.008, 0.26, 0, 0.14, 0, { seg: 10 }));
      const sh = mesh(new THREE.CylinderGeometry(0.085, 0.12, 0.16, 32, 1, true), new THREE.MeshStandardMaterial({ color: '#f3ead8', emissive: '#ffd9a0', emissiveIntensity: 0.3, roughness: 0.9, side: THREE.DoubleSide })); sh.position.y = 0.34; g.add(sh);
      g.add(sphere(M.emissive('#ffe2b0', 1.2), 0.028, 0, 0.33, 0));
      g.userData.lamp = { y: 0.34, color: '#ffd7a1', intensity: 0.9, distance: 3.5 }; return g;
    },
  },
  miniPlant: { nameKo: '미니 화분', cat: '소품', size: { w: 0.2, d: 0.2, h: 0.36 }, surface: true, variants: { pot: [{ id: 'white', nameKo: '화이트', color: '#fff' }, { id: 'terra', nameKo: '테라코타', color: '#b7735a' }] }, build: v => { const g = plantPot(v, 0.95); g.scale.setScalar(0.36); const o = new THREE.Group(); o.add(g); return o; } },
  photoFrame: {
    nameKo: '탁상 액자', cat: '소품', size: { w: 0.2, d: 0.1, h: 0.26 }, surface: true, variants: { wood: WOODS },
    build(v) { const g = new THREE.Group(), wd = M.wood(pick(WOODS, v.wood)), f = new THREE.Group(); f.add(rbox(wd, 0.2, 0.26, 0.016, 0, 0.13, 0, { r: 0.004 })); f.add(rbox(M.paint('#f4f1ea', { grain: 0 }), 0.165, 0.225, 0.004, 0, 0.13, 0.0075, { cast: false })); f.add(rbox(M.paint('#9fb0a2', { grain: 0 }), 0.11, 0.15, 0.004, 0, 0.13, 0.009, { cast: false })); f.rotation.x = -0.2; f.position.z = 0.02; g.add(f); g.add(rbox(wd, 0.02, 0.2, 0.01, 0, 0.1, -0.03, { r: 0.002 })); return g; },
  },
  wallFrame: {
    nameKo: '벽 액자', cat: '소품', size: { w: 0.6, d: 0.04, h: 0.8 }, wall: 1.05, variants: { wood: WOODS },
    build(v) { const g = new THREE.Group(), wd = M.wood(pick(WOODS, v.wood)); g.add(rbox(wd, 0.6, 0.8, 0.03, 0, 0.4, 0, { r: 0.004 })); g.add(rbox(M.paint('#f4f1ea', { grain: 0 }), 0.54, 0.74, 0.004, 0, 0.4, 0.0145, { cast: false })); g.add(rbox(M.paint('#b9a58c', { grain: 0 }), 0.34, 0.3, 0.004, 0, 0.5, 0.016, { cast: false })); g.add(cyl(M.paint('#7d8f84', { grain: 0 }), 0.1, 0.1, 0.004, 0.04, 0.3, 0.017, { axis: 'z', seg: 40, cast: false })); return g; },
  },
  wallClock: {
    nameKo: '벽시계', cat: '소품', size: { w: 0.34, d: 0.05, h: 0.34 }, wall: 1.6, variants: { metal: [{ id: 'black', nameKo: '블랙', color: 'black' }, { id: 'brass', nameKo: '브라스', color: 'brass' }] },
    build(v) { const g = new THREE.Group(), mt = M.metal(pick(this.variants.metal, v.metal)); g.add(cyl(mt, 0.17, 0.17, 0.04, 0, 0.17, 0, { axis: 'z', seg: 48 })); g.add(cyl(M.paint('#f6f3ec', { grain: 0 }), 0.155, 0.155, 0.004, 0, 0.17, 0.019, { axis: 'z', seg: 48, cast: false })); const bk = M.plastic('#161616'); const h1 = rbox(bk, 0.008, 0.085, 0.003, 0, 0.17 + 0.04, 0.023, { cast: false }), h2 = rbox(bk, 0.006, 0.12, 0.003, 0.05, 0.17 + 0.03, 0.024, { cast: false }); h2.rotation.z = -1.05; g.add(h1, h2); return g; },
  },
  bookshelf: {
    nameKo: '책장', cat: '거실', size: { w: 0.8, d: 0.3, h: 1.8 }, variants: { wood: WOODS },
    build(v) {
      const g = new THREE.Group(), wd = M.wood(pick(WOODS, v.wood)), w = 0.8, d = 0.3, h = 1.8, t = 0.02;
      for (const s of [-1, 1]) g.add(rbox(wd, t, h, d, s * (w / 2 - t / 2), h / 2, 0, { r: 0.003, rot: true }));
      g.add(rbox(wd, w - 2 * t, h, 0.008, 0, h / 2, -d / 2 + 0.004));
      const cols = ['#8a9a8e', '#c9b99a', '#6f7f96', '#d7cdbd', '#b9765a', '#3d4a63', '#e8e1d2', '#7d6a55'];
      for (let i = 0; i <= 5; i++) {
        const y = 0.06 + i * (h - 0.08) / 5; g.add(rbox(wd, w - 2 * t, t, d - 0.01, 0, y, 0.004, { r: 0.003 }));
        if (i < 5) { let x = -w / 2 + t + 0.03, k = i * 3; while (x < (i % 2 ? 0.05 : w / 2 - 0.1)) { const bw = 0.022 + ((k * 7) % 5) * 0.006, bh = 0.2 + ((k * 11) % 6) * 0.015; g.add(rbox(M.paint(cols[k % cols.length], { grain: 0 }), bw, bh, 0.16, x + bw / 2, y + t / 2 + bh / 2, 0.01, { r: 0.002 })); x += bw + 0.002; k++; } }
      }
      return g;
    },
  },
};
