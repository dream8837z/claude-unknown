// 화면 캡처 검증 도구: NODE_PATH=$(npm root -g) node tools/shots.mjs [출력폴더] [desk,phone]  (먼저 npm run build)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'); // 전역 설치된 Playwright 사용
import { preview } from 'vite';
import { mkdirSync } from 'node:fs';
const out = process.argv[2] || 'shots'; mkdirSync(out, { recursive: true });
const only = process.argv[3] ? process.argv[3].split(',') : null;
const server = await preview({ preview: { port: 4173, host: '127.0.0.1' } });
const browser = await chromium.launch();
const errors = [];
async function run(name, viewport, steps) {
  if (only && !only.includes(name)) return;
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  page.on('console', m => { if (m.type() === 'error') errors.push(`[${name}] ${m.text()}`); });
  page.on('pageerror', e => errors.push(`[${name}] ${e.message}`));
  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
  await page.evaluate(() => { document.querySelector('#hint').style.display = 'none'; });
  let i = 0;
  for (const [label, fn, arg] of steps) {
    if (fn) await page.evaluate(fn, arg);
    await page.evaluate(() => { window.__app.renderNow(); window.__app.renderNow(); });
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${out}/${name}-${String(++i).padStart(2, '0')}-${label}.png` });
    console.log('shot', name, label);
  }
  await page.close();
}
const W = (x, y, yawDeg, pitch = -0.05) => [({ x, y, yaw, pitch }) => { const a = window.__app; a.setMode('walk', true); Object.assign(a.walk, { x, y, yaw, pitch, goal: null }); }, { x, y, yaw: yawDeg * Math.PI / 180, pitch }];
const phone = { width: 390, height: 844 }, desk = { width: 1280, height: 800 };
await run('desk', desk, [
  ['doll', () => window.__app.setMode('doll', true)],
  ['doll-north', () => { const a = window.__app; a.orbit.az = 3.6; a.orbit.pol = 0.75; }],
  ['plan', () => window.__app.setMode('plan', true)],
  ['living-from-kitchen', ...W(430, 500, 180)],
  ['living-tv', ...W(380, 300, 250)],
  ['living-sofa', ...W(560, 60, 55)],
  ['bedroom', ...W(250, 340, 150, -0.12)],
  ['bedroom-wardrobe', ...W(250, 250, 40)],
  ['kitchen', ...W(360, 600, 300)],
  ['kitchen-tall', ...W(500, 700, 35)],
  ['corridor', ...W(360, 560, 30)],
  ['vanity', ...W(200, 650, 90)],
  ['entrance', ...W(190, 640, 0)],
  ['night-living', () => { const a = window.__app; a.S.night = true; a.applyLighting(); Object.assign(a.walk, { x: 430, y: 500, yaw: Math.PI, pitch: -0.05 }); }],
  ['night-doll', () => window.__app.setMode('doll', true)],
]);
await run('phone', phone, [
  ['doll', null],
  ['edit', () => { const a = window.__app; a.setEdit(true, true); a.setSel(a.S.items[3]); }],
  ['edit-thumbs', () => new Promise(r => setTimeout(r, 2500))],
  ['edit-off', () => window.__app.setEdit(false, true)],
  ['walk', ...W(430, 500, 180)],
  ['plan', () => window.__app.setMode('plan', true)],
]);
await browser.close(); await server.close?.(); server.httpServer?.close();
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');
process.exit(0);
