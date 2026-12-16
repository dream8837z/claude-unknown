// 공용 PBR 재질 라이브러리. 같은 키는 한 번만 만든다.
import * as THREE from 'three';
import * as T from './tex.js';

const cache = new Map();
const texCache = new Map();
function tex(key, make) { if (!texCache.has(key)) texCache.set(key, make()); return texCache.get(key); }
function memo(key, make) { if (!cache.has(key)) { const m = make(); m.name = key; cache.set(key, m); } return cache.get(key); }
function cloneTex(t, rx, ry) { const c = t.clone(); c.repeat.set(rx, ry); c.needsUpdate = true; return c; }

// 모든 재질은 "1 UV 단위 = 1 m" 로 투영된 UV(geo.uvBox)를 전제로 한다.
export const M = {
  /** 마루 바닥: 타일 1장 = 1.2 m */
  floorWood(color = '#c8a678') {
    return memo('floorWood' + color, () => {
      const t = tex('planks' + color, () => T.woodPlanks({ color, size: 2048, rows: 14, plankLen: [0.45, 0.75] }));
      const s = 1 / 1.75; // 한 장 1.75 m → 널 폭 12.5 cm
      return new THREE.MeshStandardMaterial({ map: cloneTex(t.map, s, s), normalMap: cloneTex(t.normalMap, s, s), roughnessMap: cloneTex(t.roughnessMap, s, s), roughness: 0.7, normalScale: new THREE.Vector2(0.55, 0.55) });
    });
  },
  wood(color = '#b98a56', { rough = 0.5, tile = 0.8 } = {}) {
    return memo(`wood${color}${rough}${tile}`, () => {
      const t = tex('grain' + color, () => T.woodGrain({ color }));
      return new THREE.MeshStandardMaterial({ map: cloneTex(t.map, 1 / tile, 1 / tile), normalMap: cloneTex(t.normalMap, 1 / tile, 1 / tile), roughness: rough, normalScale: new THREE.Vector2(0.35, 0.35) });
    });
  },
  fabric(color = '#d9d0c1', weave = 'linen', { rough = 0.95, tile = 0.06 } = {}) {
    return memo(`fabric${color}${weave}${tile}`, () => {
      const t = tex('fabric' + weave, () => T.fabric({ weave }));
      const m = new THREE.MeshPhysicalMaterial({ color, map: cloneTex(t.map, 1 / (tile * 4), 1 / (tile * 4)), normalMap: cloneTex(t.normalMap, 1 / tile, 1 / tile), roughness: rough, sheen: weave === 'velvet' ? 1 : 0.5, sheenRoughness: 0.6, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.5) });
      m.normalScale.set(0.9, 0.9); return m;
    });
  },
  paint(color = '#f3efe7', { rough = 0.9, grain = 0.25 } = {}) {
    return memo(`paint${color}${rough}${grain}`, () => {
      const n = tex('grainN', () => T.grainNormal({}));
      return new THREE.MeshStandardMaterial({ color, roughness: rough, normalMap: grain ? cloneTex(n, 6, 6) : null, normalScale: new THREE.Vector2(grain, grain) });
    });
  },
  /** 하이그로시/무광 도장 가구 면 */
  lacquer(color = '#f4f2ee', { rough = 0.35 } = {}) {
    return memo(`lacquer${color}${rough}`, () => new THREE.MeshPhysicalMaterial({ color, roughness: rough, clearcoat: 0.4, clearcoatRoughness: 0.3 }));
  },
  plastic(color = '#eeeeee', { rough = 0.45 } = {}) {
    return memo(`plastic${color}${rough}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough }));
  },
  metal(kind = 'steel') {
    const P = { steel: ['#c9ccd0', 0.32], chrome: ['#e9ecef', 0.08], black: ['#1c1d1f', 0.45], brass: ['#c8a45c', 0.28], alu: ['#b9bcc0', 0.4], gun: ['#4a4d52', 0.35] }[kind] || ['#c9ccd0', 0.3];
    return memo('metal' + kind, () => new THREE.MeshStandardMaterial({ color: P[0], metalness: 1, roughness: P[1] }));
  },
  ceramic(color = '#fbfbf9') {
    return memo('ceramic' + color, () => new THREE.MeshPhysicalMaterial({ color, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }));
  },
  stone(color = '#f1efea') {
    return memo('stone' + color, () => { const t = tex('stone' + color, () => T.stone({ color })); return new THREE.MeshPhysicalMaterial({ map: cloneTex(t.map, 1 / 1.5, 1 / 1.5), roughness: 0.22, clearcoat: 0.5, clearcoatRoughness: 0.2 }); });
  },
  /** 타일: size = 한 장 크기(m) */
  tile(color = '#e9e6df', { size = 0.6, rough = 0.35, grout = '#b9b4aa', offset = false, vein = 0.5 } = {}) {
    return memo(`tile${color}${size}${rough}${offset}`, () => {
      const t = tex(`tile${color}${grout}${offset}${vein}`, () => T.tiles({ color, grout, offset, vein }));
      const s = 1 / (size * 2);
      return new THREE.MeshStandardMaterial({ map: cloneTex(t.map, s, s), normalMap: cloneTex(t.normalMap, s, s), roughness: rough, normalScale: new THREE.Vector2(0.6, 0.6) });
    });
  },
  glass({ tint = '#dfeef2', opacity = 0.16, rough = 0.03 } = {}) {
    return memo(`glass${tint}${opacity}${rough}`, () => new THREE.MeshPhysicalMaterial({ color: tint, roughness: rough, metalness: 0, transparent: true, opacity, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide }));
  },
  frosted() { return memo('frosted', () => new THREE.MeshPhysicalMaterial({ color: '#eef3f3', roughness: 0.55, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide })); },
  mirror() { return memo('mirror', () => new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: 1, roughness: 0.02, envMapIntensity: 1.4 })); },
  leather(color = '#3a3027') { return memo('leather' + color, () => { const n = tex('grainN2', () => T.grainNormal({ seed: 8, scale: 2, amount: 0.5 })); return new THREE.MeshPhysicalMaterial({ color, roughness: 0.55, normalMap: cloneTex(n, 14, 14), normalScale: new THREE.Vector2(0.5, 0.5), clearcoat: 0.15 }); }); },
  rubber(color = '#18181a') { return memo('rubber' + color, () => new THREE.MeshStandardMaterial({ color, roughness: 0.85 })); },
  emissive(color = '#fff4dd', intensity = 1) { const m = new THREE.MeshStandardMaterial({ color: '#111', emissive: color, emissiveIntensity: intensity, roughness: 0.4 }); m.userData.baseEmissive = intensity; return m; },
  /** 화면(TV·모니터): 그림 텍스처를 스스로 빛나게 */
  screen(texture, intensity = 1) { const m = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffffff', emissiveMap: texture, emissiveIntensity: intensity, roughness: 0.15 }); m.userData.baseEmissive = intensity; return m; },
  picture(texture) { return new THREE.MeshStandardMaterial({ map: texture, roughness: 0.8 }); },
  leaf(color = '#4f7a4a') { return memo('leaf' + color, () => new THREE.MeshStandardMaterial({ color, roughness: 0.55, side: THREE.DoubleSide })); },
  rug(opts = {}) { const t = T.rugPattern(opts); return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughness: 1, normalScale: new THREE.Vector2(1.2, 1.2) }); },
};
