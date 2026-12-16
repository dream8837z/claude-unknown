// 절차적(캔버스) PBR 텍스처. 외부 이미지를 받지 않는다.
import * as THREE from 'three';

export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
function canvas(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}
function hexToRgb(hex) { const c = new THREE.Color(hex); return [c.r * 255, c.g * 255, c.b * 255]; }
function shade([r, g, b], k) { return `rgb(${Math.max(0, Math.min(255, r * k)) | 0},${Math.max(0, Math.min(255, g * k)) | 0},${Math.max(0, Math.min(255, b * k)) | 0})`; }

/** 높이(회색조) 캔버스 → 노멀맵 캔버스 */
export function heightToNormal(src, strength = 2) {
  const w = src.width, h = src.height;
  const sd = src.getContext('2d').getImageData(0, 0, w, h).data;
  const out = canvas(w, h), octx = out.getContext('2d'), od = octx.createImageData(w, h);
  const H = (x, y) => sd[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    od.data[i] = (-dx / l * 0.5 + 0.5) * 255; od.data[i + 1] = (dy / l * 0.5 + 0.5) * 255;
    od.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; od.data[i + 3] = 255;
  }
  octx.putImageData(od, 0, 0); return out;
}
function toTex(c, { srgb = false, repeat = [1, 1], aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso;
  return t;
}
function speckle(ctx, w, h, n, r, alpha, rand) {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${alpha * rand()})` : `rgba(0,0,0,${alpha * rand()})`;
    ctx.fillRect(rand() * w, rand() * h, r, r);
  }
}

/** 마루: 캔버스 1장 = size(m) 정사각 영역. planks는 가로 방향(u)으로 길다. */
export function woodPlanks({ color = '#c9a574', size = 1024, rows = 8, plankLen = [0.55, 0.9], seed = 7, gap = true } = {}) {
  const rand = rng(seed), c = canvas(size, size), ctx = c.getContext('2d');
  const hc = canvas(size, size), hx = hc.getContext('2d');
  const base = hexToRgb(color), rh = size / rows;
  hx.fillStyle = '#808080'; hx.fillRect(0, 0, size, size);
  for (let r = 0; r < rows; r++) {
    let x = -rand() * size * 0.5;
    while (x < size) {
      const len = (plankLen[0] + rand() * (plankLen[1] - plankLen[0])) * size, tone = 0.93 + rand() * 0.11;
      const hue = [base[0] * (0.985 + rand() * 0.03), base[1] * (0.985 + rand() * 0.03), base[2] * (0.97 + rand() * 0.05)];
      for (const ox of [0, size]) { // 가로 타일링
        ctx.fillStyle = shade(hue, tone); ctx.fillRect(x - ox, r * rh, len, rh);
        const n = 26 + (rand() * 20 | 0);
        for (let i = 0; i < n; i++) { // 나뭇결
          const gy = r * rh + rand() * rh, a = 0.03 + rand() * 0.07;
          ctx.strokeStyle = rand() > 0.35 ? `rgba(70,40,15,${a})` : `rgba(255,240,215,${a})`;
          ctx.lineWidth = 0.6 + rand() * 1.6; ctx.beginPath(); ctx.moveTo(x - ox, gy);
          const wob = (rand() - 0.5) * rh * 0.25;
          ctx.bezierCurveTo(x - ox + len * 0.3, gy + wob, x - ox + len * 0.7, gy - wob, x - ox + len, gy + (rand() - 0.5) * 3); ctx.stroke();
        }
        if (rand() > 0.72) { // 옹이
          const kx = x - ox + len * (0.2 + rand() * 0.6), ky = r * rh + rh * (0.3 + rand() * 0.4), kr = rh * (0.06 + rand() * 0.07);
          const g = ctx.createRadialGradient(kx, ky, 0, kx, ky, kr * 2.4);
          g.addColorStop(0, 'rgba(60,35,15,0.55)'); g.addColorStop(1, 'rgba(60,35,15,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(kx, ky, kr * 3.2, kr * 1.5, 0, 0, 7); ctx.fill();
        }
        if (gap) {
          ctx.fillStyle = 'rgba(40,24,10,0.55)'; ctx.fillRect(x - ox + len - 1.5, r * rh, 1.5, rh);
          hx.fillStyle = '#303030'; hx.fillRect(x - ox + len - 2, r * rh, 2.5, rh);
        }
      }
      x += len;
    }
    if (gap) { ctx.fillStyle = 'rgba(40,24,10,0.5)'; ctx.fillRect(0, r * rh, size, 1.5); hx.fillStyle = '#303030'; hx.fillRect(0, r * rh - 1, size, 2.5); }
  }
  speckle(hx, size, size, size * 6, 2, 0.05, rand);
  for (let i = 0; i < size * 14; i++) { // 나무 기공: 결을 따라 짧고 가는 홈
    const px = rand() * size, py = rand() * size, l = 4 + rand() * 18, a = 0.05 + rand() * 0.1;
    ctx.fillStyle = `rgba(70,42,18,${a})`; ctx.fillRect(px, py, l, 0.8); hx.fillStyle = `rgba(40,40,40,${a * 2})`; hx.fillRect(px, py, l, 1);
  }
  const rc = canvas(size, size), rx = rc.getContext('2d');
  rx.drawImage(c, 0, 0); rx.globalCompositeOperation = 'saturation'; rx.fillStyle = '#808080'; rx.fillRect(0, 0, size, size);
  return { map: toTex(c, { srgb: true }), normalMap: toTex(heightToNormal(hc, 1.6)), roughnessMap: toTex(rc) };
}

/** 가구용 원목/무늬목 결 (u 방향 결) */
export function woodGrain({ color = '#b98a56', size = 512, seed = 3, contrast = 1 } = {}) {
  const rand = rng(seed), c = canvas(size, size), ctx = c.getContext('2d'), base = hexToRgb(color);
  ctx.fillStyle = shade(base, 1); ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 260; i++) {
    const y = rand() * size, a = (0.03 + rand() * 0.08) * contrast;
    ctx.strokeStyle = rand() > 0.4 ? `rgba(60,34,12,${a})` : `rgba(255,235,205,${a})`; ctx.lineWidth = 0.5 + rand() * 2.2;
    const w1 = (rand() - 0.5) * 18, w2 = (rand() - 0.5) * 18;
    for (const oy of [0, size, -size]) { ctx.beginPath(); ctx.moveTo(0, y + oy); ctx.bezierCurveTo(size * 0.33, y + oy + w1, size * 0.66, y + oy + w2, size, y + oy); ctx.stroke(); }
  }
  const hc = canvas(size, size), hx = hc.getContext('2d'); hx.drawImage(c, 0, 0);
  return { map: toTex(c, { srgb: true }), normalMap: toTex(heightToNormal(hc, 0.7)) };
}

/** 직물: linen | boucle | knit | velvet */
export function fabric({ weave = 'linen', size = 256, seed = 11 } = {}) {
  const rand = rng(seed), hc = canvas(size, size), hx = hc.getContext('2d');
  hx.fillStyle = '#808080'; hx.fillRect(0, 0, size, size);
  if (weave === 'boucle') {
    for (let i = 0; i < 2600; i++) {
      const x = rand() * size, y = rand() * size, r = 2 + rand() * 4, v = 90 + rand() * 150 | 0;
      hx.strokeStyle = `rgb(${v},${v},${v})`; hx.lineWidth = 1.5;
      for (const [ox, oy] of [[0, 0], [size, 0], [0, size], [-size, 0], [0, -size]]) { hx.beginPath(); hx.arc(x + ox, y + oy, r, rand() * 6, rand() * 6 + 4); hx.stroke(); }
    }
  } else if (weave === 'velvet') {
    speckle(hx, size, size, size * size / 3, 1, 0.12, rand);
  } else {
    const step = weave === 'knit' ? 8 : 4;
    for (let y = 0; y < size; y += step) for (let x = 0; x < size; x += step) {
      const over = ((x / step) + (y / step)) % 2 === 0, v = (over ? 170 : 95) + (rand() * 40 - 20) | 0;
      hx.fillStyle = `rgb(${v},${v},${v})`;
      if (over) hx.fillRect(x, y + 0.5, step, step - 1); else hx.fillRect(x + 0.5, y, step - 1, step);
    }
  }
  const cc = canvas(size, size), cx = cc.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, size, size);
  speckle(cx, size, size, size * 40, 2, 0.06, rand);
  for (let i = 0; i < 60; i++) { cx.strokeStyle = `rgba(0,0,0,${rand() * 0.035})`; cx.lineWidth = 1; cx.beginPath(); const y = rand() * size; cx.moveTo(0, y); cx.lineTo(size, y + (rand() - 0.5) * 6); cx.stroke(); }
  return { map: toTex(cc, { srgb: true }), normalMap: toTex(heightToNormal(hc, weave === 'boucle' ? 2.6 : 1.5)) };
}

/** 미세 요철(벽지·도장·플라스틱) */
export function grainNormal({ size = 256, seed = 5, amount = 0.25, scale = 1 } = {}) {
  const rand = rng(seed), hc = canvas(size, size), hx = hc.getContext('2d');
  hx.fillStyle = '#808080'; hx.fillRect(0, 0, size, size); speckle(hx, size, size, size * size / (2 * scale), scale, amount, rand);
  return toTex(heightToNormal(hc, 1.2));
}

/** 타일: cols×rows 장, 줄눈 포함 */
export function tiles({ color = '#e9e6df', grout = '#b9b4aa', size = 512, cols = 2, rows = 2, seed = 9, vein = 0.5, offset = false } = {}) {
  const rand = rng(seed), c = canvas(size, size), ctx = c.getContext('2d'), base = hexToRgb(color);
  const hc = canvas(size, size), hx = hc.getContext('2d'); hx.fillStyle = '#404040'; hx.fillRect(0, 0, size, size);
  ctx.fillStyle = grout; ctx.fillRect(0, 0, size, size);
  const tw = size / cols, th = size / rows, g = Math.max(1.5, size / 256);
  for (let r = 0; r < rows; r++) for (let q = -1; q < cols; q++) {
    const x = q * tw + (offset && r % 2 ? tw / 2 : 0), y = r * th;
    ctx.fillStyle = shade(base, 0.97 + rand() * 0.06); ctx.fillRect(x + g, y + g, tw - 2 * g, th - 2 * g);
    hx.fillStyle = '#b0b0b0'; hx.fillRect(x + g, y + g, tw - 2 * g, th - 2 * g);
    ctx.save(); ctx.beginPath(); ctx.rect(x + g, y + g, tw - 2 * g, th - 2 * g); ctx.clip();
    for (let i = 0; i < 5 * vein; i++) {
      ctx.strokeStyle = `rgba(120,115,105,${0.05 + rand() * 0.1})`; ctx.lineWidth = 0.6 + rand() * 1.4; ctx.beginPath();
      let px = x + rand() * tw, py = y + rand() * th; ctx.moveTo(px, py);
      for (let k = 0; k < 6; k++) { px += (rand() - 0.3) * tw * 0.3; py += (rand() - 0.5) * th * 0.3; ctx.lineTo(px, py); } ctx.stroke();
    }
    ctx.restore();
  }
  speckle(ctx, size, size, size * 8, 1.5, 0.03, rand);
  return { map: toTex(c, { srgb: true }), normalMap: toTex(heightToNormal(hc, 1.2)) };
}

/** 인조대리석/쿼츠 상판 */
export function stone({ color = '#f1efea', size = 512, seed = 21, vein = 1 } = {}) {
  const rand = rng(seed), c = canvas(size, size), ctx = c.getContext('2d');
  ctx.fillStyle = color; ctx.fillRect(0, 0, size, size); speckle(ctx, size, size, size * 30, 1.5, 0.05, rand);
  for (let i = 0; i < 9 * vein; i++) {
    ctx.strokeStyle = `rgba(110,105,98,${0.06 + rand() * 0.12})`; ctx.lineWidth = 0.5 + rand() * 2.5; ctx.beginPath();
    let x = rand() * size, y = rand() * size; ctx.moveTo(x, y);
    for (let k = 0; k < 10; k++) { x += (rand() - 0.2) * size * 0.15; y += (rand() - 0.5) * size * 0.12; ctx.lineTo(x, y); } ctx.stroke();
  }
  return { map: toTex(c, { srgb: true }) };
}

/** 러그 무늬 (테두리 + 은은한 기하) */
export function rugPattern({ base = '#e7dfd1', accent = '#b9a488', line = '#8c7a62', size = 512, seed = 31 } = {}) {
  const rand = rng(seed), c = canvas(size, Math.round(size * 0.7)), ctx = c.getContext('2d'), w = c.width, h = c.height;
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = accent; ctx.lineWidth = w * 0.012; ctx.strokeRect(w * 0.05, w * 0.05, w * 0.9, h - w * 0.1);
  ctx.lineWidth = w * 0.004; ctx.strokeStyle = line; ctx.strokeRect(w * 0.075, w * 0.075, w * 0.85, h - w * 0.15);
  ctx.strokeStyle = accent; ctx.lineWidth = w * 0.006;
  const d = w * 0.11;
  for (let y = w * 0.1 + d / 2; y < h - w * 0.1; y += d) for (let x = w * 0.1 + d / 2; x < w - w * 0.1; x += d) {
    ctx.globalAlpha = 0.35 + rand() * 0.3; ctx.beginPath(); ctx.moveTo(x, y - d * 0.36); ctx.lineTo(x + d * 0.36, y); ctx.lineTo(x, y + d * 0.36); ctx.lineTo(x - d * 0.36, y); ctx.closePath(); ctx.stroke();
  }
  ctx.globalAlpha = 1; speckle(ctx, w, h, w * 60, 2, 0.05, rand);
  const hc = canvas(256, 256), hx = hc.getContext('2d'); hx.fillStyle = '#808080'; hx.fillRect(0, 0, 256, 256); speckle(hx, 256, 256, 30000, 2, 0.5, rand);
  const t = toTex(c, { srgb: true }); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return { map: t, normalMap: toTex(heightToNormal(hc, 2.5), { repeat: [10, 7] }) };
}

/** 임의 그림을 그리는 캔버스 텍스처 (화면·액자) */
export function painted(w, h, draw, { srgb = true } = {}) {
  const c = canvas(w, h); draw(c.getContext('2d'), w, h);
  const t = toTex(c, { srgb }); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
