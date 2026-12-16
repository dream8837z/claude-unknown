// 조작 검증: NODE_PATH=$(npm root -g) node tools/e2e.mjs  (먼저 npm run build)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { preview } from 'vite';
const server = await preview({ preview: { port: 4174, host: '127.0.0.1' } });
const browser = await chromium.launch(); const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => m.type() === 'error' && errs.push(m.text()));
const results = []; const ok = (name, pass, info = '') => { results.push(pass); console.log(pass ? 'PASS' : 'FAIL', name, info); };
const open = async () => { await page.goto('http://127.0.0.1:4174/'); await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 }); };
const st = () => page.evaluate(() => window.__app.S.items.map(i => ({ type: i.type, x: i.x, y: i.y, rot: i.rot })));
const proj = i => page.evaluate(i => { const a = window.__app, it = a.S.items[i]; a.renderNow(); const v = it.obj.position.clone(); v.y += 0.3; v.project(it.obj.parent.parent.children[0].children[0]); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; }, i);
await open();
let items = await st(); ok('기본 배치 13개', items.length === 13, `${items.length}개`);
ok('기본 배치 전부 충돌 없음', await page.evaluate(() => window.__app.S.items.every(i => window.__app.isFree(i))));
ok('냉장고·세탁기 중복 없음', !items.some(i => ['fridge', 'washerTower', 'standAircon'].includes(i.type)));
// 꾸미기: 평면 보기에서 협탁을 끌어 옮긴다
await page.click('#bEdit'); await page.click('[data-mode="plan"]'); const idx = items.findIndex(i => i.type === 'sideTable'); let p = await proj(idx);
for (let k = 0; k < 40; k++) { await page.waitForTimeout(500); const q = await proj(idx); const still = Math.hypot(q.x - p.x, q.y - p.y) < 0.5; p = q; if (still && k > 2) break; } // 시점 전환이 끝날 때까지
console.log('  협탁 화면 좌표', Math.round(p.x), Math.round(p.y), '→ 닿는 요소:', await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.id || document.elementFromPoint(x, y)?.className, p));
await page.mouse.move(p.x, p.y); await page.mouse.down(); for (let k = 1; k <= 8; k++) { await page.mouse.move(p.x + k * 6, p.y - k * 9); await page.waitForTimeout(30); } await page.mouse.up(); await page.waitForTimeout(200);
let after = await st(); ok('끌어서 이동', Math.hypot(after[idx].x - items[idx].x, after[idx].y - items[idx].y) > 20, `(${items[idx].x},${items[idx].y}) → (${after[idx].x},${after[idx].y})`);
ok('선택 패널 표시', await page.isVisible('#selbar'), await page.textContent('#selname'));
await page.click('#aRot'); let r = await st(); ok('90° 회전', r[idx].rot === (items[idx].rot + 90) % 360, `${items[idx].rot}° → ${r[idx].rot}°`);
// 벽 속으로 끌면 되돌아간다
const p2 = await proj(idx); const before = (await st())[idx];
await page.mouse.move(p2.x, p2.y); await page.mouse.down(); for (let k = 1; k <= 10; k++) { await page.mouse.move(p2.x - k * 14, p2.y); await page.waitForTimeout(20); } await page.mouse.up(); await page.waitForTimeout(200);
const back = (await st())[idx]; ok('겹치는 자리는 거부(벽·가구)', await page.evaluate(i => window.__app.isFree(window.__app.S.items[i]), idx), `(${before.x},${before.y}) → (${back.x},${back.y})`);
// 추가·색상·복제·삭제
await page.click('#cats button:has-text("침실")'); await page.click('.card[data-type="dresser"]'); await page.waitForTimeout(200);
r = await st(); ok('목록에서 가구 추가', r.length === 14 && r[13].type === 'dresser', `서랍장 (${r[13]?.x},${r[13]?.y})`);
ok('추가한 가구가 빈자리에 놓임', await page.evaluate(() => window.__app.isFree(window.__app.S.items[13])));
await page.click('#selvars .sw:nth-child(2)'); ok('색상 변경', await page.evaluate(() => window.__app.S.items[13].v.wood) === 'walnut');
await page.click('#aDup'); ok('복제', (await st()).length === 15);
await page.click('#aDel'); ok('삭제', (await st()).length === 14);
// 저장 후 새로 고침
const saved = await st(); await open(); const re = await st(); ok('새로 고침 뒤 배치 유지', JSON.stringify(saved) === JSON.stringify(re), `${re.length}개`);
// 둘러보기: 벽 충돌, 문 여닫기
await page.click('[data-mode="walk"]'); await page.waitForTimeout(900);
const w = await page.evaluate(async () => { const a = window.__app; Object.assign(a.walk, { x: 480, y: 480, yaw: -Math.PI / 2 }); const e = k => window.dispatchEvent(new KeyboardEvent(k, { code: 'KeyW' })); e('keydown'); await new Promise(r => setTimeout(r, 4000)); e('keyup'); return { x: a.walk.x, y: a.walk.y, blocked: a.blocked(a.walk.x, a.walk.y) }; });
ok('동쪽 벽에서 멈춤', w.x > 500 && w.x <= 612 && !w.blocked, `x=${w.x.toFixed(0)} (벽 안쪽 면 632)`);
ok('화면 오류 없음', errs.length === 0, errs.join(' | '));
// 초기화
await page.click('#bMore'); await page.click('#bReset'); await page.click('#bReset'); ok('처음 배치로 되돌리기', (await st()).length === 13);
// 크기 교체·자동 배치·실행취소
const T = () => page.evaluate(() => { const a = window.__app, f = t => a.S.items.find(i => i.type.startsWith(t)); const tv = f('tv4') || f('tv5') || f('tv6') || f('tv7') || f('tv8') || f('tv9'), sofa = f('sofa'); return { tv: tv.type, tvx: tv.x, tvy: tv.y, n: a.S.items.length, sofa: [sofa.x, sofa.y], hi: a.HIST.i }; });
const t0 = await T();
await page.evaluate(() => window.__app.addFromCatalog('tv85')); let t1 = await T();
ok('큰 TV는 기존 TV 자리에 교체', t1.tv === 'tv85' && t1.n === t0.n && t1.tvx === t0.tvx && t1.tvy === t0.tvy, `${t0.tv}→${t1.tv} (${t1.tvx},${t1.tvy}) ${t1.n}개`);
await page.evaluate(() => window.__app.addFromCatalog('fridgeXL')); ok('대형 냉장고 추가·충돌 없음', await page.evaluate(() => { const a = window.__app, it = a.S.items.find(i => i.type === 'fridgeXL'); return !!it && a.isFree(it); }));
await page.click('#bUndo'); await page.click('#bUndo'); t1 = await T(); ok('실행취소 2번 → 원래대로', t1.tv === t0.tv && t1.n === t0.n, `${t1.tv} ${t1.n}개`);
await page.click('#bRedo'); t1 = await T(); ok('다시 실행', t1.tv === 'tv85');
await page.evaluate(() => { const a = window.__app, s = a.S.items.find(i => i.type.startsWith('sofa')); s.x = 480; s.y = 300; a.autoArrange(); }); t1 = await T();
ok('자동 배치로 소파가 권장 자리로', t1.sofa[0] === 351 && t1.sofa[1] === 170 && t1.tv === 'tv85', `소파 (${t1.sofa})`);
await page.evaluate(() => { const a = window.__app; a.setEdit(true, true); a.setSel(a.S.items.find(i => i.type.startsWith('tv') && !i.type.startsWith('tvC'))); }); await page.waitForTimeout(300);
ok('크기 선택 칩 6개(TV)', await page.locator('#selvars .chip').count() === 6);
await page.locator('#selvars .chip', { hasText: '65' }).click(); ok('칩으로 65인치 교체', (await T()).tv === 'tv65');
ok('화면 오류 없음(추가 기능)', errs.length === 0, errs.join(' | '));
await browser.close(); server.httpServer?.close();
console.log(`\n${results.filter(Boolean).length}/${results.length} 통과`); process.exit(results.every(Boolean) ? 0 : 1);
