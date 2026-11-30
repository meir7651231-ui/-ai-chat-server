import { dartStr } from './dart-str.mjs';
const C = [
  [['א', 'ח', 'ת'], '[א, ח, ת]'],
  [[], '[]'],
  [[1, null, [2, 3]], '[1, null, [2, 3]]'],
  [{ a: 1, b: 'x' }, '{a: 1, b: x}'],
  [new Map([['k', [1]]]), '{k: [1]}'],
  [new Set(['a', 'b']), '{a, b}'],
  ['שלום', 'שלום'],
  [42, '42'],
  [true, 'true'],
  [null, 'null'],
];
let f = 0;
for (const [i, want] of C) { const got = dartStr(i); if (got !== want) { f = 1; console.error(`✗ dartStr(${JSON.stringify(i)}) ⇒ ${got} ≠ ${want}`); } }
if (f) process.exit(1);
console.log(`✓ dart-str: ${C.length} דוגמאות — ירוק`);
