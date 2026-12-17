import { items as living } from '../furniture/living.js';
import { items as office } from '../furniture/office.js';
import { items as bedroom } from '../furniture/bedroom.js';
import { items as home } from '../furniture/home.js';
export const CATALOG = { ...living, ...office, ...bedroom, ...home };
for (const [id, it] of Object.entries(CATALOG)) it.id = id;
// 물건을 올려 둘 수 있는 윗면 높이(m)
const TOPS = { sideTable: 0.52, coffeeTable: 0.36, tvConsole: 0.45, tvConsole200: 0.45, tvConsole240: 0.45, diningTable: 0.74, diningTable4: 0.74, diningTable6: 0.74, desk: 0.73, deskSet: 0.73, deskSet140: 0.73, deskSet160: 0.73, nightstand: 0.5, dresser: 0.85, washerSingle: 0.85, shoeRack: 1.0 };
for (const [id, t] of Object.entries(TOPS)) if (CATALOG[id]) CATALOG[id].top = t;
export const CATEGORIES = ['거실', '침실', '서재', '주방', '가전', '수납', '소품'];
