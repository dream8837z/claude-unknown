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
await page.evaluate(() => window.__app.setEdit(true, true)); await page.click('[data-mode="walk"]'); await page.waitForTimeout(900);
ok('둘러보기에서도 꾸미기가 유지됨', await page.evaluate(() => window.__app.S.edit === true && window.__app.S.mode === 'walk' && !document.querySelector('#sheet').hidden)); await page.evaluate(() => window.__app.setEdit(false, true));
const cw = await browser.newContext(); const pw = await cw.newPage(); await pw.goto('http://127.0.0.1:4174/'); await pw.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
ok('거실에서 현관·복도·욕실까지 걸어서 도달', await pw.evaluate(() => { const a = window.__app, S = 10, seen = new Set(['43,30']), q = [[43, 30]];
  while (q.length) { const [x, y] = q.shift(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, k = nx + ',' + ny; if (nx < 0 || ny < 0 || nx >= 64 || ny >= 88 || seen.has(k) || a.blocked(nx * S + 5, ny * S + 5)) continue; seen.add(k); q.push([nx, ny]); } }
  return ['19,82', '19,65', '5,75', '10,50', '45,65'].every(k => seen.has(k)); }));
await pw.evaluate(() => { const a = window.__app; a.setMode('walk', true); Object.assign(a.walk, { x: 430, y: 300, yaw: 0, goal: null }); a.walkTo(190, 830); });
for (let k = 0; k < 120; k++) { await pw.waitForTimeout(500); if (await pw.evaluate(() => !window.__app.walk.goal)) break; }
{ const e = await pw.evaluate(() => [Math.round(window.__app.walk.x), Math.round(window.__app.walk.y)]); ok('한 번 눌러 거실→현관까지 모퉁이를 돌아 도착', Math.hypot(e[0] - 190, e[1] - 830) < 12, e.join(',')); }
ok('팬트리: 열려 있으면 들어가는 길이 있고, 문을 닫으면 길이 없어지며, 다시 열면 돌아옴', await pw.evaluate(() => { const a = window.__app, d = a.doors.find(x => x.userData.door.block), mate = d.userData.door.mate; const p1 = a.findPath(430, 300, 240, 480); a.toggleDoor(mate); const shut = !d.userData.door.isOpen && !mate.userData.door.isOpen, p2 = a.findPath(430, 300, 240, 480); a.toggleDoor(d); const p3 = a.findPath(430, 300, 240, 480); return !!p1 && Math.hypot(p1.at(-1).x - 240, p1.at(-1).y - 480) < 8 && shut && p2 === null && !!p3; }));
await cw.close();
const w = await page.evaluate(async () => { const a = window.__app; Object.assign(a.walk, { x: 480, y: 480, yaw: -Math.PI / 2 }); const e = k => window.dispatchEvent(new KeyboardEvent(k, { code: 'KeyW' })); e('keydown'); await new Promise(r => setTimeout(r, 4000)); e('keyup'); return { x: a.walk.x, y: a.walk.y, blocked: a.blocked(a.walk.x, a.walk.y) }; });
ok('동쪽 벽에서 멈춤', w.x > 500 && w.x <= 612 && !w.blocked, `x=${w.x.toFixed(0)} (벽 안쪽 면 632)`);
ok('화면 오류 없음', errs.length === 0, errs.join(' | '));
// 초기화
await page.click('#bMore'); await page.click('#bReset'); await page.click('#bReset'); ok('처음 배치로 되돌리기', (await st()).length === 13);
// 크기 교체·자동 배치·실행취소
const T = () => page.evaluate(() => { const a = window.__app, f = t => a.S.items.find(i => i.type.startsWith(t)); const tv = f('tv4') || f('tv5') || f('tv6') || f('tv7') || f('tv8') || f('tv9'), sofa = f('sofa'); return { tv: tv.type, tvx: tv.x, tvy: tv.y, n: a.S.items.length, sofa: [sofa.x, sofa.y], hi: a.HIST.i }; });
const t0 = await T();
await page.evaluate(() => window.__app.addFromCatalog('tv75')); let t1 = await T();
ok('큰 TV는 기존 TV 자리에 교체', t1.tv === 'tv75' && t1.n === t0.n && t1.tvx === t0.tvx && t1.tvy === t0.tvy, `${t0.tv}→${t1.tv} (${t1.tvx},${t1.tvy}) ${t1.n}개`);
await page.evaluate(() => window.__app.addFromCatalog('fridgeXL')); ok('대형 냉장고 추가·충돌 없음', await page.evaluate(() => { const a = window.__app, it = a.S.items.find(i => i.type === 'fridgeXL'); return !!it && a.isFree(it); }));
await page.click('#bUndo'); await page.click('#bUndo'); t1 = await T(); ok('실행취소 2번 → 원래대로', t1.tv === t0.tv && t1.n === t0.n, `${t1.tv} ${t1.n}개`);
await page.click('#bRedo'); t1 = await T(); ok('다시 실행', t1.tv === 'tv75');
await page.evaluate(() => { const a = window.__app, s = a.S.items.find(i => i.type.startsWith('sofa')); s.x = 480; s.y = 300; a.autoArrange(); }); t1 = await T();
ok('자동 배치로 소파가 권장 자리로', t1.sofa[0] === 351 && t1.sofa[1] === 170 && t1.tv === 'tv75', `소파 (${t1.sofa})`);
await page.evaluate(() => { const a = window.__app; a.setEdit(true, true); a.setSel(a.S.items.find(i => i.type.startsWith('tv') && !i.type.startsWith('tvC'))); }); await page.waitForTimeout(300);
ok('크기 선택 칩 6개(TV)', await page.locator('#selsizes .chip').count() === 6);
await page.locator('#selsizes .chip', { hasText: '65' }).click(); ok('칩으로 65인치 교체', (await T()).tv === 'tv65');
// 전수점검 지적 재발 방지
const R = fn => page.evaluate(fn);
await R(() => { const a = window.__app; a.setSel(null); document.querySelector('#bMore').click(); document.querySelector('#bReset').click(); document.querySelector('#bReset').click(); });
ok('일반 책상을 넣어도 컴퓨터 책상이 바뀌지 않음', await R(() => { const a = window.__app; a.addFromCatalog('desk'); return a.S.items.some(i => i.type === 'deskSet') && a.S.items.some(i => i.type === 'desk'); }));
const big = await R(() => { const a = window.__app; a.addFromCatalog('tv98'); const t = a.S.items.find(i => i.type === 'tv98'); return { free: a.isFree(t), hint: document.querySelector('#hint').textContent }; });
ok('들어가지 않는 98인치는 겹침을 알림', !big.free && big.hint.includes('겹칩니다'), big.hint);
const t85 = await R(() => { const a = window.__app; a.addFromCatalog('tv85'); const t = a.S.items.find(i => i.type === 'tv85'); return { free: a.isFree(t), y: t.y }; });
ok('85인치는 벽을 피해 자리를 옮겨 놓임', t85.free, `y=${t85.y}`);
ok('거실장을 빼면 TV가 바닥으로 내려옴', await R(() => { const a = window.__app; a.setEdit(true, true); a.setSel(a.S.items.find(i => i.type === 'tvConsole')); document.querySelector('#aDel').click(); return (a.S.items.find(i => i.type === 'tv85').h || 0) === 0; }));
await page.click('#bUndo');
ok('TV 복제본이 원본과 겹치지 않음', await R(() => { const a = window.__app, t = a.S.items.find(i => i.type === 'tv85'); a.setSel(t); document.querySelector('#aDup').click(); const c = a.S.items.filter(i => i.type === 'tv85'); return c.length === 2 && (c[0].x !== c[1].x || c[0].y !== c[1].y) && c.every(i => a.isFree(i)); }));
const sh = await R(() => { const a = window.__app; a.addFromCatalog('wallShelf'); const s = a.S.items.find(i => i.type === 'wallShelf'), f = a.footprint(s); return { x: s.x, y: s.y, rot: s.rot, f }; });
ok('벽 선반이 벽면에 붙음', await R(() => { const a = window.__app, s = a.S.items.find(i => i.type === 'wallShelf'), f = a.footprint(s); return a.walls.some(w => (Math.abs(f[0] - w[2]) < 1 || Math.abs(f[2] - w[0]) < 1) && s.y > w[1] && s.y < w[3] || (Math.abs(f[1] - w[3]) < 1 || Math.abs(f[3] - w[1]) < 1) && s.x > w[0] && s.x < w[2]); }), JSON.stringify(sh));
await R(() => { const a = window.__app; for (const it of [...a.S.items]) { a.setSel(it); document.querySelector('#aDel').click(); } }); await page.reload(); await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
ok('전부 비운 집이 새로 고침 뒤에도 비어 있음', await R(() => window.__app.S.items.length === 0));
await R(() => { document.querySelector('#bMore').click(); document.querySelector('#bReset').click(); document.querySelector('#bReset').click(); });
ok('Ctrl+R은 가구를 돌리지 않음', await R(() => { const a = window.__app; a.setEdit(true, true); const s = a.S.items.find(i => i.type === 'sofa3'); a.setSel(s); const r = s.rot; window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR', ctrlKey: true })); return s.rot === r; }));
await R(() => { window.__app.setEdit(false, true); document.querySelector('#bMore').click(); document.querySelector('#bShop').click(); });
const shop = await R(() => ({ n: document.querySelectorAll('#shopList .prod').length, na: document.querySelectorAll('#shopList dd.na').length, links: [...document.querySelectorAll('#shopList a')].every(a => a.href.startsWith('https://') && a.target === '_blank'), inView: document.querySelector('#shopBox').getBoundingClientRect().bottom <= innerHeight }));
ok('실제 제품 목록 14개·출처 링크·화면 안', shop.n === 14 && shop.links && shop.inView, JSON.stringify(shop));
ok('제품에서 "이 크기로 놓아 보기" → 5벌 의류관리기 배치', await R(() => { const a = window.__app; [...document.querySelectorAll('#shopList .prod')].find(p => p.textContent.includes('SC5GMR52S')).querySelector('button').click(); const it = a.S.items.find(i => i.type === 'styler5'); return !!it && a.isFree(it) && document.querySelector('#shop').hidden; }));
ok('침대를 시몬스 LK 170×207.5로 교체', await R(() => { const a = window.__app; a.addFromCatalog('bedSLK'); const b = a.S.items.find(i => i.type === 'bedSLK'); return !!b && a.isFree(b) && !a.S.items.some(i => i.type === 'bedLK'); }));
// 자석: 깨끗한 기본 배치에서 확인
{ const cm = await browser.newContext({ viewport: { width: 1100, height: 800 } }); const pm = await cm.newPage(); await pm.goto('http://127.0.0.1:4174/'); await pm.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
  const m = await pm.evaluate(() => { const a = window.__app, C = a.CATALOG, o = {}; a.setEdit(true, true);
    a.addFromCatalog('tableLamp'); const lamp = a.S.items.at(-1); o.lampOn = lamp.h > 0 && a.isFree(lamp);
    const side = a.S.items.find(i => i.type === 'sideTable'); Object.assign(lamp, { x: side.x + 30, y: side.y + 5, h: 0 }); o.pull = a.magnetSurface(lamp) === 'top' && lamp.h === 52 && Math.abs(lamp.x - side.x) < 23;
    Object.assign(lamp, { x: 470, y: 300, h: 52 }); o.drop = a.magnetSurface(lamp) === null && lamp.h === 0;
    const tv = a.S.items.find(i => C[i.type].mount); Object.assign(tv, { x: 25, y: 305 }); o.tvWall = a.magnetSurface(tv) === 'wall' && tv.wm === 1 && tv.h >= 55 && tv.rot === 90 && tv.x < 6 && a.isFree(tv);
    const con = a.S.items.find(i => i.type === 'tvConsole'); Object.assign(tv, { x: con.x - 15, y: con.y + 10 }); o.tvBack = a.magnetSurface(tv) === 'top' && tv.h === 45 && !tv.wm;
    const sofa = a.S.items.find(i => i.type === 'sofa3'); const f0 = a.footprint(sofa); sofa.x += 8 - (f0[0] - 303); o.edge = a.magnetEdges(sofa) && Math.abs(a.footprint(sofa)[0] - 303) < 0.01;
    a.addFromCatalog('wallClock'); const ck = a.S.items.at(-1); o.clock = a.nearWall(ck).d < 1;
    return o; });
  ok('탁상 램프를 넣으면 탁자 위에 올라감', m.lampOn); ok('탁자 근처로 끌면 윗면에 붙음', m.pull); ok('탁자에서 멀어지면 바닥으로 내려옴', m.drop);
  ok('TV를 벽 가까이 끌면 벽걸이로 붙음', m.tvWall); ok('TV를 거실장 쪽으로 끌면 다시 얹힘', m.tvBack); ok('소파가 벽 12cm 안에서 벽면에 딱 붙음', m.edge); ok('벽시계가 벽에 붙음', m.clock, JSON.stringify(m));
  await pm.click('#bMore'); await pm.click('#bMag'); ok('자석 끄기 단추', await pm.evaluate(() => window.__app.S.magnet === false && document.querySelector('#magLabel').textContent.includes('꺼짐')));
  await cm.close(); }
{ const sh = await R(() => { const a = window.__app, before = a.S.items.map(i => [i.type, i.x, i.y, i.rot, i.h || 0].join()).join('|'), code = a.shareCode(), n = a.S.items.length; a.autoArrange(); const bad = a.applyShare('HOME1.abc') || a.applyShare('nonsense'); const ok = a.applyShare('  ' + code.slice(0, 40) + '\n' + code.slice(40) + ' '); return { ok, bad, same: a.S.items.map(i => [i.type, i.x, i.y, i.rot, i.h || 0].join()).join('|') === before, n, len: code.length }; });
  ok('배치 코드로 내보내고 그대로 불러옴(잘못된 코드는 거부)', sh.ok && !sh.bad && sh.same, JSON.stringify(sh));
  await page.evaluate(() => window.__app.setEdit(false, true)); await page.click('#bMore'); await page.click('#bShare'); ok('공유 창에 코드 표시', await R(() => !document.querySelector('#share').hidden && document.querySelector('#shareCode').value.startsWith('HOME1.'))); await page.click('#shareX'); }
{ const cb = await browser.newContext({ viewport: { width: 390, height: 844 } }); const pb = await cb.newPage(); await pb.goto('http://127.0.0.1:4174/'); await pb.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
  const bg = await pb.evaluate(() => { const a = window.__app, B = a.budget(), miss = a.S.items.filter(i => !B.list.some(r => r.type === i.type)).length; const all = Object.keys(a.CATALOG).filter(k => !B.list.some(r => r.type === k)); a.addFromCatalog('fridge'); const B2 = a.budget(); return { n: B.n, lo: B.lo, hi: B.hi, miss, rent2: B2.rent, grew: B2.lo > B.lo }; });
  ok('기본 배치 예산 가안: 13개 전부 합산·범위 계산', bg.n === 13 && bg.miss === 0 && Math.abs(bg.lo - 384.3) < 0.01 && Math.abs(bg.hi - 722.8) < 0.01, JSON.stringify(bg));
  ok('냉장고를 놓으면 합계가 늘고 렌탈 월액이 잡힘', bg.grew && Math.abs(bg.rent2 - 6.65) < 0.001);
  await pb.evaluate(() => window.__app.setEdit(false, true)); await pb.click('#bMore'); await pb.click('#bBudget'); await pb.waitForTimeout(300);
  const bv = await pb.evaluate(() => { const r = document.querySelector('#budgetBox').getBoundingClientRect(); return { rows: document.querySelectorAll('#budgetList .brow').length, sum: document.querySelector('#budgetSum b').textContent, inView: r.bottom <= innerHeight && r.right <= innerWidth, sw: document.documentElement.scrollWidth }; });
  ok('예산 창: 품목 줄·합계·화면 안', bv.rows >= 10 && bv.sum.includes('만') && bv.inView && bv.sw <= 390, JSON.stringify(bv));
  await pb.screenshot({ path: '/tmp/claude-0/s/881853721817/scratchpad/cor/budget.jpg', quality: 85 }); await cb.close(); }
{ const cd = await browser.newContext({ viewport: { width: 390, height: 844 } }); const pd = await cd.newPage(); const de = []; pd.on('pageerror', e => de.push(e.message)); await pd.goto('http://127.0.0.1:4174/'); await pd.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
  const dm = await pd.evaluate(() => { const a = window.__app; a.setEdit(true, true); const bed = a.S.items.find(i => i.type === 'bedLK'); a.setSel(bed); const f = a.footprint(bed), c = Object.fromEntries(a.clearances(bed).map(r => [r[0], r[1]])); const shown = a.dimsRoot.children.length; a.setSel(a.S.items.find(i => i.type === 'rug')); const rug = a.dimsRoot.children.length; a.setSel(null); return { c, f, shown, rug, none: a.dimsRoot.children.length }; });
  ok('치수: 침대 네 면 거리 계산(북쪽 벽면 391까지)', Math.abs(dm.c.n - (391 - dm.f[3])) <= 1 && dm.c.s === Math.round(dm.f[1]) && dm.c.e >= 0 && dm.c.w >= 0 && dm.shown >= 2 && dm.rug === 0 && dm.none === 0, JSON.stringify(dm));
  await pd.evaluate(() => { const a = window.__app; a.setSel(a.S.items.find(i => i.type === 'sofa3')); a.setMode('plan', true); }); await pd.waitForTimeout(600); await pd.evaluate(() => window.__app.renderNow()); await pd.screenshot({ path: '/tmp/claude-0/s/881853721817/scratchpad/cor/dims.jpg', quality: 85 });
  await pd.evaluate(() => { window.__app.setSel(null); window.__app.setEdit(false, true); }); await pd.click('#bMore'); await pd.click('#bShare');
  await pd.click('#slots .slot:nth-child(2) button:nth-of-type(1)'); const s1 = await pd.evaluate(() => ({ saved: !!window.__app.readSlots()[1], empty0: !window.__app.readSlots()[0], txt: document.querySelector('#slots .slot:nth-child(2) small').textContent }));
  ok('배치 저장: 안 2에 저장되고 개수 표시', s1.saved && s1.empty0 && s1.txt.includes('가구 13개'), JSON.stringify(s1));
  await pd.screenshot({ path: '/tmp/claude-0/s/881853721817/scratchpad/cor/slots.jpg', quality: 85 });
  await pd.click('#shareX'); await pd.evaluate(() => { const a = window.__app; a.setEdit(true, true); a.addFromCatalog('armchair'); a.addFromCatalog('bookshelf'); a.setEdit(false, true); });
  await pd.reload(); await pd.waitForFunction(() => window.__ready === true, null, { timeout: 120000 }); const n15 = await pd.evaluate(() => window.__app.S.items.length);
  await pd.click('#bMore'); await pd.click('#bShare'); await pd.click('#slots .slot:nth-child(2) button:nth-of-type(2)');
  ok('새로 고침 뒤에도 안 2를 불러와 13개로 복원', n15 === 15 && await pd.evaluate(() => window.__app.S.items.length === 13 && document.querySelector('#share').hidden));
  await pd.click('#bMore'); await pd.click('#bShare'); await pd.click('#slots .slot:nth-child(2) button:nth-of-type(1)'); const armed = await pd.evaluate(() => document.querySelector('#slots .slot:nth-child(2) button').classList.contains('arm'));
  ok('덮어쓰기는 한 번 더 눌러야 실행', armed); ok('치수·저장 화면 오류 없음', de.length === 0, de.join(' | ')); await cd.close(); }
{ const cz = await browser.newContext({ viewport: { width: 390, height: 844 } }); const pz = await cz.newPage(); const ze = []; pz.on('pageerror', e => ze.push(e.message)); await pz.goto('http://127.0.0.1:4174/'); await pz.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
  const z = await pz.evaluate(() => { const a = window.__app, o = {}; a.setEdit(true, true);
    a.addFromCatalog('wallClock'); const ck = a.S.items.at(-1); o.ck0 = ck.h; a.liftSel(5); a.liftSel(5); o.ck1 = ck.h; o.ckY = +ck.obj.position.y.toFixed(2);
    for (let i = 0; i < 60; i++) a.liftSel(5); o.ckTop = ck.h + 34 <= 230; for (let i = 0; i < 80; i++) a.liftSel(-5); o.ckFloor = ck.h === 0; a.liftSel(0); o.ckBack = ck.h === 160 && !ck.z;
    const tv = a.S.items.find(i => a.CATALOG[i.type].mount); a.setSel(tv); a.liftSel(5); o.tv = tv.h === 50 && tv.z === 5;
    const chair = a.S.items.find(i => i.type === 'officeChair'); a.setSel(chair); a.liftSel(5); o.chair = chair.h === 5 && a.isFree(chair);
    const rug = a.S.items.find(i => i.type === 'rug'); a.setSel(rug); a.liftSel(5); o.rug = !rug.h && !rug.z;
    const code = a.shareCode(); a.applyShare(code); o.keep = a.S.items.find(i => i.type === 'officeChair').h === 5 && a.S.items.find(i => a.CATALOG[i.type].mount).h === 50;
    a.setSel(a.S.items.find(i => i.type === 'officeChair')); return o; });
  ok('벽시계를 위로 10cm 올림(160→170)', z.ck0 === 160 && z.ck1 === 170 && z.ckY === 1.7, JSON.stringify(z)); ok('천장·바닥에서 멈추고 기본 높이로 되돌림', z.ckTop && z.ckFloor && z.ckBack);
  ok('거실장 위 TV·바닥 의자도 올라가고 러그는 그대로', z.tv && z.chair && z.rug); ok('올린 높이가 공유 코드로 유지됨', z.keep);
  await pz.waitForTimeout(400); const zu = await pz.evaluate(() => { const r = document.querySelector('#selbar').getBoundingClientRect(), s = document.querySelector('#sheet').getBoundingClientRect(); return { txt: document.querySelector('#zval').textContent, fit: r.top > 60 && r.bottom <= s.top + 1, sw: document.documentElement.scrollWidth, ov: [...document.querySelectorAll('#selz button')].every(b => b.scrollWidth <= b.clientWidth) }; });
  await pz.click('#aUp'); ok('높이 줄 표시·단추 동작·화면 안', zu.txt.includes('바닥에서 5 cm') && zu.fit && zu.sw <= 390 && zu.ov && await pz.evaluate(() => window.__app.S.sel.h === 10), JSON.stringify(zu));
  await pz.screenshot({ path: '/tmp/claude-0/s/881853721817/scratchpad/cor/lift.jpg', quality: 85 }); ok('높이 조절 화면 오류 없음', ze.length === 0, ze.join(' | ')); await cz.close(); }
ok('화면 오류 없음(추가 기능)', errs.length === 0, errs.join(' | '));
await browser.close(); server.httpServer?.close();
console.log(`\n${results.filter(Boolean).length}/${results.length} 통과`); process.exit(results.every(Boolean) ? 0 : 1);
