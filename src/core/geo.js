// 형상 도우미. 단위 m, Y가 위, 가구의 앞은 +Z.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/** 법선의 주축으로 투영한 UV (1 단위 = 1 m). rot=true면 결 방향을 90° 돌린다. */
export function uvBox(g, rot = false) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); }
    else if (ax >= az) { u = p.getZ(i); v = p.getY(i); }
    else { u = p.getX(i); v = p.getY(i); }
    if (rot) [u, v] = [v, u];
    uv[i * 2] = u; uv[i * 2 + 1] = v;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
export function mesh(g, m, { cast = true, receive = true } = {}) {
  const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = receive; return o;
}
/** 모서리를 둥글린 상자. 중심 (x,y,z), 크기 (w,h,d). */
export function rbox(m, w, h, d, x = 0, y = 0, z = 0, { r = 0.004, seg = 2, rot = false, cast = true } = {}) {
  r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
  const g = r > 0.0005 ? new RoundedBoxGeometry(w, h, d, seg, r) : new THREE.BoxGeometry(w, h, d);
  const o = mesh(uvBox(g, rot), m, { cast }); o.position.set(x, y, z); return o;
}
export function box(m, w, h, d, x = 0, y = 0, z = 0, o = {}) { return rbox(m, w, h, d, x, y, z, { ...o, r: 0 }); }
/** 원기둥. 중심 기준. axis: 'y'|'x'|'z' */
export function cyl(m, rTop, rBot, h, x = 0, y = 0, z = 0, { seg = 24, axis = 'y', cast = true } = {}) {
  const o = mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), m, { cast });
  if (axis === 'x') o.rotation.z = Math.PI / 2; if (axis === 'z') o.rotation.x = Math.PI / 2;
  o.position.set(x, y, z); return o;
}
export function sphere(m, r, x = 0, y = 0, z = 0, { seg = 20, sx = 1, sy = 1, sz = 1 } = {}) {
  const o = mesh(new THREE.SphereGeometry(r, seg, Math.max(8, seg * 0.7 | 0)), m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); return o;
}
/** 점들을 잇는 관(다리·수전·케이블) */
export function tube(m, pts, radius = 0.01, { seg = 32, rseg = 10, closed = false } = {}) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed, 'catmullrom', 0.2);
  return mesh(new THREE.TubeGeometry(c, seg, radius, rseg, closed), m);
}
/** 회전체. profile = [[r, y], ...] */
export function lathe(m, profile, x = 0, y = 0, z = 0, seg = 28) {
  const o = mesh(new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(p[0], p[1])), seg), m); o.position.set(x, y, z); return o;
}
/** 속을 채운 폭신한 쿠션: 가운데가 볼록하고 가장자리가 눌린 형태 */
export function cushion(m, w, h, d, x = 0, y = 0, z = 0, { puff = 0.35, r = null, seg = 10 } = {}) {
  r = r ?? Math.min(w, h, d) * 0.45;
  r = Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3);
  const g = new RoundedBoxGeometry(w, h, d, seg, r), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const px = p.getX(i) / (w / 2), py = p.getY(i), pz = p.getZ(i) / (d / 2);
    const k = Math.max(0, 1 - px * px) * Math.max(0, 1 - pz * pz); // 가운데 1, 가장자리 0
    p.setY(i, py * (1 - puff * 0.5 + puff * k));
  }
  g.computeVertexNormals();
  const o = mesh(uvBox(g), m); o.position.set(x, y, z); return o;
}
/** 2D 외곽선(Shape)을 두께만큼 밀어낸다. XY 평면에 그리고 Z로 민다. */
export function extrude(m, pts, depth, { bevel = 0.003, holes = [] } = {}) {
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  for (const h of holes) s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1]))));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 16 });
  return mesh(uvBox(g), m);
}
export function group(...children) { const g = new THREE.Group(); for (const c of children.flat()) if (c) g.add(c); return g; }
export function at(o, x = 0, y = 0, z = 0, ry = 0) { o.position.set(x, y, z); o.rotation.y = ry; return o; }
/** 가구 밑 접지 그림자(부드러운 타원). 값싼 AO 대용. */
let blobTex;
export function contactShadow(w, d, opacity = 0.45) {
  if (!blobTex) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 8, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.55, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); blobTex = new THREE.CanvasTexture(c);
  }
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity, depthWrite: false, toneMapped: false }));
  o.rotation.x = -Math.PI / 2; o.position.y = 0.003; o.renderOrder = 1; o.userData.contact = true; return o;
}
