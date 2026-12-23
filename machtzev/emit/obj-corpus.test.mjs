// בדיקות לקורפוס-האובייקטים של fuzz-parity — node --test machtzev/emit/obj-corpus.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mutate, mutateTagged, buildObjCorpus, parseDartType, paramType, conforms, dartTyped, isPlain, clone, projectToDart } from './obj-corpus.mjs';

test('mutate: אובייקט ⇒ {} + מחיקה/null/החלפת-טיפוס לכל מפתח, בלי לשנות את הזרע', () => {
  const seed = { a: 'x', n: 5, l: [1] };
  const snap = JSON.stringify(seed);
  const ms = mutate(seed);
  assert.equal(JSON.stringify(seed), snap);
  assert.deepEqual(ms[0], {});
  assert.ok(ms.some(m => !('a' in m) && m.n === 5));
  assert.ok(ms.some(m => m.a === null));
  assert.ok(ms.some(m => m.a === 0));          // string ⇒ 0
  assert.ok(ms.some(m => m.n === '5'));        // number ⇒ string
  assert.ok(ms.some(m => m.n === 0));
  assert.ok(ms.some(m => Array.isArray(m.l) && m.l.length === 0));
  assert.ok(ms.some(m => m.l && !Array.isArray(m.l) && typeof m.l === 'object')); // array ⇒ {}
});

test('mutate: מערך ⇒ ריק, בודד, כפול, ומוטציה באיבר-הראשון', () => {
  const ms = mutate([{ k: 1 }, { k: 2 }]);
  assert.deepEqual(ms[0], []);
  assert.deepEqual(ms[1], [{ k: 1 }]);
  assert.equal(ms[2].length, 3);
  assert.ok(ms.some(m => m.length === 2 && m[0].k === null));
});

test('buildObjCorpus: זרעים תחילה, בלי כפילויות, מוגבל, ו-null כקצה', () => {
  const rows = buildObjCorpus([[{ a: 1 }, 'f1'], [{ a: 1 }, 'f1'], ['str'], [{ b: 2 }, 'f2', 'extra']], { max: 60, restLen: 1 });
  assert.deepEqual(rows.filter(r => r.tag === 'seed').map(r => [r.inp, r.rest]), [[{ a: 1 }, ['f1']], [{ b: 2 }, ['f2']]]);
  assert.equal(new Set(rows.map(r => JSON.stringify([r.inp, r.rest]))).size, rows.length);
  assert.ok(rows.some(r => r.inp === null && r.tag === 'edge' && r.rest[0] === 'f1'));
  assert.ok(rows.filter(r => r.tag === 'edge').every(r => ['f1', 'f2'].includes(r.rest[0])));  // קצה שומר את שאר-הארגומנטים של הזרע
  assert.ok(buildObjCorpus(Array.from({ length: 20 }, (_, i) => [{ i, x: 'a', y: [i] }]), { max: 10 }).length <= 10);
  assert.equal(buildObjCorpus([[new Date(0)]]).filter(r => r.tag === 'seed').length, 0); // לא-JSON — לא זרע
  assert.equal(buildObjCorpus([[{ a: 1 }, () => 1]], { restLen: 1 }).filter(r => r.tag === 'seed').length, 0); // ארגומנט-פונקציה — לא זרע
});

test('parseDartType / paramType', () => {
  const t = parseDartType('List<Map<String, dynamic>>?');
  assert.equal(t.base, 'List'); assert.equal(t.nullable, true);
  assert.equal(t.args[0].base, 'Map'); assert.equal(t.args[0].args[1].base, 'dynamic');
  assert.equal(paramType('Map<String, String> T').text, 'Map<String, String>');
  assert.equal(paramType('[dynamic max = 40]').base, 'dynamic');
  assert.equal(paramType('required final int n').base, 'int');
  assert.equal(paramType('sp').base, 'dynamic');
});

test('conforms: null רק ל-nullable/dynamic; טיפוסים מקוננים', () => {
  assert.equal(conforms(null, parseDartType('Map<String, dynamic>')), false);
  assert.equal(conforms(null, parseDartType('Map<String, dynamic>?')), true);
  assert.equal(conforms({ a: 'x' }, parseDartType('Map<String, String>')), true);
  assert.equal(conforms({ a: null }, parseDartType('Map<String, String>')), false);
  assert.equal(conforms([{ a: 1 }], parseDartType('List<Map<String, dynamic>>')), true);
  assert.equal(conforms([1.5], parseDartType('List<int>')), false);
  assert.equal(conforms({}, parseDartType('Supporter')), false);
});

test('dartTyped: ליטרל מוקלד, לא-const, עם escape', () => {
  assert.equal(dartTyped({ a: [1, 'x$'] }), `<String, dynamic>{'a': <dynamic>[1, 'x\\$']}`);
  assert.equal(dartTyped([{ k: 2 }], parseDartType('List<Map<String, int>>')), `<Map<String, int>>[<String, int>{'k': 2}]`);
  assert.equal(dartTyped({ v: 3 }, parseDartType('Map<String, double>')), `<String, double>{'v': 3.0}`);
  assert.equal(dartTyped(null), 'null');
  assert.ok(!dartTyped({ a: 1 }).startsWith('const'));
});

test('isPlain: undefined כעלה מותר, Date/מחלקה לא', () => {
  assert.equal(isPlain({ a: undefined, b: [1, null] }), true);
  assert.equal(isPlain({ d: new Date(0) }), false);
  assert.equal(isPlain(new Map()), false);
});

test('clone: אובייקט מועתק עמוק; פרימיטיב (NaN/Infinity/undefined) חוזר כמו-שהוא', () => {
  const o = { a: [1] }; const c = clone(o); c.a.push(2); assert.deepEqual(o, { a: [1] });
  assert.ok(Number.isNaN(clone(NaN))); assert.equal(clone(Infinity), Infinity); assert.equal(clone(undefined), undefined);
  assert.equal(clone('x'), 'x');
});

test('dartTyped: Map עם מפתח לא-String ⇒ מפתח-ספרות חוזר ל-int', () => {
  assert.equal(dartTyped({ 1: 'x', a: 2 }, parseDartType('Map')), `<dynamic, dynamic>{1: 'x', 'a': 2}`);
  assert.equal(dartTyped({ 1: 'x' }, parseDartType('Map<String, dynamic>')), `<String, dynamic>{'1': 'x'}`);
  assert.equal(dartTyped({ 1: 'x' }), `<String, dynamic>{'1': 'x'}`);
});

test('buildObjCorpus: זנב לא-JSON ⇒ נסיגה לתגית pad (קלט אמיתי, rest=null)', () => {
  const rows = buildObjCorpus([[{ a: 1 }, () => 1]], { restLen: 1 });
  assert.ok(rows.length > 1 && rows.every(r => ['pad', 'swap'].includes(r.tag) && r.rest === null));
  assert.ok(rows.some(r => r.tag === 'pad') && rows.some(r => r.tag === 'swap'));
  assert.deepEqual(rows[0].inp, { a: 1 });
});

test('clone: NaN/Infinity בתוך אובייקט נשמרים; שדה undefined נשמט', () => {
  const c = clone({ a: NaN, b: [Infinity, -Infinity], u: undefined });
  assert.ok(Number.isNaN(c.a)); assert.deepEqual(c.b, [Infinity, -Infinity]); assert.ok(!('u' in c));
});

test('mutateTagged: רק החלפת-טיפוס מסומנת swap; מחיקה/null/ריק — לא', () => {
  const ms = mutateTagged({ a: 'x', l: [1], z: null });
  assert.deepEqual(ms.filter(m => m.swap).map(m => m.v), [{ a: 0, l: [1], z: null }, { a: 'x', l: {}, z: null }]);
  assert.ok(ms.filter(m => !m.swap).some(m => m.v.a === null));
  assert.ok(ms.filter(m => !m.swap).some(m => !('l' in m.v)));
  const arr = mutateTagged([{ a: 'x' }]);
  assert.ok(arr.some(m => m.swap && m.v[0].a === 0));                       // swap מתפשט לאיבר-מערך
});

test('projectToDart: null/undefined בעמדת String לא-nullable ⇒ \'\', ונספר; nullable/dynamic — לא נוגע', () => {
  assert.deepEqual(projectToDart({ a: undefined, b: 'x' }, parseDartType('Map<String, String>')), { v: { a: '', b: 'x' }, n: 1 });
  assert.deepEqual(projectToDart([[null, 'a']], parseDartType('List<List<String>>')), { v: [['', 'a']], n: 1 });
  assert.deepEqual(projectToDart({ a: null }, parseDartType('Map<String, String?>')), { v: { a: null }, n: 0 });
  assert.deepEqual(projectToDart({ a: null }, parseDartType('dynamic')), { v: { a: null }, n: 0 });
  assert.deepEqual(projectToDart(null, parseDartType('String')), { v: '', n: 1 });
});
