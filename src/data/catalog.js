import { items as living } from '../furniture/living.js';
import { items as office } from '../furniture/office.js';
import { items as bedroom } from '../furniture/bedroom.js';
import { items as home } from '../furniture/home.js';
export const CATALOG = { ...living, ...office, ...bedroom, ...home };
for (const [id, it] of Object.entries(CATALOG)) it.id = id;
export const CATEGORIES = ['거실', '침실', '서재', '주방', '가전', '수납', '소품'];
