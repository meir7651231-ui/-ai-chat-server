/** 🧱 קורפוס-אובייקטים לפאזר-הדיפרנציאלי (fuzz-parity).
 *  זרעים = קלטי-האובייקט שבדיקת-האטום עצמה מזינה (תחום-חוזה ⇒ אי-התאמה = באג).
 *  מוטציות = קצוות שיטתיים סביב כל זרע (מפתח חסר/null/החלפת-טיפוס, מערך ריק/בודד) ⇒ ממצא-קצה.
 *  + טיפוס-Dart: ליטרל מוקלד לפי הפרמטר, וקלט שהטיפוס של Dart לא מסוגל לייצג — לא נשלח (אינו פער-שקילות). */

// undefined מותר כעלה (שדה אופציונלי) — JSON משמיט אותו, ובצד-ה-Dart חסר≡null (_fzEq)
const plain = (v) => v === null || v === undefined || ['string', 'number', 'boolean'].includes(typeof v)
  || (Array.isArray(v) && v.every(plain))
  || (typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype && Object.values(v).every(plain));
export const isPlain = (v) => { try { return plain(v); } catch { return false; } };
// עותק-JSON לאובייקטים בלבד — פרימיטיב חוזר כמו-שהוא (NaN/Infinity/undefined לא הופכים ל-null/שגיאה)
//   (לא JSON: JSON הופך NaN/Infinity שבתוך אובייקט ל-null ⇒ אי-התאמה מדומה; שדה undefined נשמט כמו ב-JSON)
export const clone = (v) => Array.isArray(v) ? v.map(clone)
  : (v !== null && typeof v === 'object') ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, clone(x)]))
  : v;
const key = (v) => JSON.stringify(v);

const swap = (x) => x === null ? 0 : typeof x === 'string' ? 0 : typeof x === 'number' ? String(x) : typeof x === 'boolean' ? String(x)
  : Array.isArray(x) ? {} : [];

/** מוטציות סביב זרע אחד (דטרמיניסטי, מוגבל), מתויגות: swap=true ⇔ החלפת-טיפוס של שדה (מערך↔אובייקט,
 *  מחרוזת↔מספר) — מחוץ-לחוזה (L43): מפתח חסר/null/ריק הם נתון-אמיתי, טיפוס-הפוך הוא לא. */
export function mutateTagged(seed, { maxKeys = 6 } = {}) {
  const out = [];
  const p = (v, sw = false) => out.push({ v, swap: sw });
  if (Array.isArray(seed)) {
    p([]);
    if (seed.length) { p([clone(seed[0])]); p([...clone(seed), clone(seed[0])]); }
    if (seed.length && seed[0] && typeof seed[0] === 'object' && !Array.isArray(seed[0]))
      for (const el of mutateTagged(seed[0], { maxKeys: 3 }).slice(1)) p([el.v, ...clone(seed.slice(1))], el.swap);
    return out;
  }
  if (seed && typeof seed === 'object') {
    p({});
    for (const k of Object.keys(seed).slice(0, maxKeys)) {
      const del = clone(seed); delete del[k]; p(del);
      p({ ...clone(seed), [k]: null });
      p({ ...clone(seed), [k]: swap(seed[k]) }, seed[k] !== null);
      if (typeof seed[k] === 'string' && seed[k] !== '') p({ ...clone(seed), [k]: '' });
      if (typeof seed[k] === 'number' && seed[k] !== 0) p({ ...clone(seed), [k]: 0 });
      if (Array.isArray(seed[k]) && seed[k].length) p({ ...clone(seed), [k]: [] });
    }
  }
  return out;
}
export const mutate = (seed, opts) => mutateTagged(seed, opts).map(x => x.v);

/** קריאות-בדיקה (מערכי-ארגומנטים) ⇒ שורות {inp, rest, tag}. זרע = קריאה אמיתית מהבדיקה (כל הארגומנטים);
 *  קצה = מוטציה בארגומנט-הראשון בלבד, שאר הארגומנטים של הזרע נשמרים (כדי שהפער ייוחס לקלט ולא לריפוד). */
export function buildObjCorpus(calls, { maxSeeds = 8, max = 60, restLen = 0 } = {}) {
  const seen = new Set(), rows = [];
  const add = (inp, rest, tag) => {
    if (rows.length >= max || !isPlain(inp) || !rest.every(isPlain)) return;
    const k = key([inp, rest]); if (seen.has(k)) return; seen.add(k);
    rows.push({ inp: clone(inp), rest: rest.map(clone), tag });
  };
  const ok0 = (c) => Array.isArray(c) && c[0] && typeof c[0] === 'object' && isPlain(c[0]);
  const seeds = calls.filter(c => ok0(c) && c.slice(1, 1 + restLen).every(isPlain))
    .map(c => ({ inp: c[0], rest: c.slice(1, 1 + restLen) }));
  for (const s of seeds.slice(0, maxSeeds)) add(s.inp, s.rest, 'seed');
  for (const s of seeds.slice(0, maxSeeds)) for (const m of mutateTagged(s.inp)) add(m.v, s.rest, m.swap ? 'swap' : 'edge');
  if (seeds.length) add(null, seeds[0].rest, 'edge');
  // נסיגה: שאר-הארגומנטים לא-JSON (callback…) ⇒ הקלט-הראשון אמיתי, הזנב סינתטי (rest=null ⇒ זנב-הרתמה) — תגית 'pad',
  //   פער בה נספר כקצה ולא כבאג-חוזה (הזנב אינו של הבדיקה)
  if (!seeds.length) {
    const pads = calls.filter(ok0).map(c => c[0]);
    const addP = (inp, tag = 'pad') => { if (rows.length >= max || !isPlain(inp)) return; const k = key([inp, null]); if (seen.has(k)) return; seen.add(k); rows.push({ inp: clone(inp), rest: null, tag }); };
    for (const p of pads.slice(0, maxSeeds)) addP(p);
    for (const p of pads.slice(0, maxSeeds)) for (const m of mutateTagged(p)) addP(m.v, m.swap ? 'swap' : 'pad');
    if (pads.length) addP(null);
  }
  return rows;
}

// ── טיפוסי-Dart ────────────────────────────────────────────────────────────
const splitArgs = (t) => { const o = []; let d = 0, cur = ''; for (const ch of t) { if (ch === '<') d++; else if (ch === '>') d--; if (ch === ',' && d === 0) { o.push(cur.trim()); cur = ''; } else cur += ch; } if (cur.trim()) o.push(cur.trim()); return o; };
/** "List<Map<String, dynamic>>?" ⇒ {base:'List', args:[…], nullable:true, text} */
export function parseDartType(text) {
  let t = (text || 'dynamic').trim();
  const nullable = t.endsWith('?'); if (nullable) t = t.slice(0, -1).trim();
  const lt = t.indexOf('<');
  if (lt < 0) return { base: t || 'dynamic', args: [], nullable, text: text.trim() };
  return { base: t.slice(0, lt).trim(), args: splitArgs(t.slice(lt + 1, t.lastIndexOf('>'))).map(parseDartType), nullable, text: text.trim() };
}
/** סוג-הפרמטר מתוך טקסט-פרמטר ("final List<X> items" / "[dynamic max = 40]" / "Map<String, dynamic> c") */
export function paramType(paramText) {
  let p = paramText.replace(/^[\[{]/, '').replace(/[\]}]$/, '').replace(/=.*$/s, '').replace(/\b(required|final|covariant)\b/g, '').trim();
  const m = p.match(/^(.*?)([A-Za-z_$][\w$]*)$/s);
  const ty = m ? m[1].trim() : '';
  return parseDartType(ty || 'dynamic');
}
const ANY = new Set(['dynamic', 'Object', 'var']);
/** האם ערך-JS ניתן לייצוג בטיפוס-Dart? (null רק לטיפוס nullable/dynamic) */
export function conforms(v, T) {
  if (v === null || v === undefined) return T.nullable || T.base === 'dynamic';
  switch (T.base) {
    case 'dynamic': case 'Object': return true;
    case 'String': return typeof v === 'string';
    case 'bool': return typeof v === 'boolean';
    case 'int': return Number.isInteger(v);
    case 'double': case 'num': return typeof v === 'number';
    case 'List': case 'Iterable': return Array.isArray(v) && v.every(x => conforms(x, T.args[0] || parseDartType('dynamic')));
    case 'Map': return v && typeof v === 'object' && !Array.isArray(v) && (!T.args[1] || Object.values(v).every(x => conforms(x, T.args[1])));
    default: return false; // מחלקה/typedef — לא ניתן לבנות מ-JSON
  }
}
const str = (v) => `'${v.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\$/g, '\\$').replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\t/g, '\\t')}'`;
const numLit = (v, T) => Number.isNaN(v) ? 'double.nan' : v === Infinity ? 'double.infinity' : v === -Infinity ? 'double.negativeInfinity'
  : (T && T.base === 'double' && Number.isInteger(v)) ? v.toFixed(1) : String(v);
/** ליטרל-Dart מוקלד (לא const — אטום רשאי לשנות קלט). */
export function dartTyped(v, T = parseDartType('dynamic')) {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'string') return str(v);
  if (typeof v === 'number') return numLit(v, T);
  if (typeof v === 'boolean') return String(v);
  if (Array.isArray(v)) {
    const E = (T.base === 'List' || T.base === 'Iterable') && T.args[0] ? T.args[0] : parseDartType('dynamic');
    return `<${E.text || 'dynamic'}>[${v.map(x => dartTyped(x, E)).join(', ')}]`;
  }
  const V = T.base === 'Map' && T.args[1] ? T.args[1] : parseDartType('dynamic');
  // ‏Map מפורש עם מפתח לא-String (Map / Map<int|dynamic|Object, …>): מפתח-ספרות של JSON חוזר להיות int
  //   (מפתחות-אובייקט ב-JS הם תמיד מחרוזות; ב-Dart הקורא האמיתי מעביר {1: …})
  const K = T.base === 'Map' ? (T.args[0] || parseDartType('dynamic')) : parseDartType('String');
  const intKeys = K.base !== 'String';
  const kLit = (k) => intKeys && /^-?\d+$/.test(k) ? k : str(k);
  return `<${intKeys ? K.text || 'dynamic' : 'String'}, ${V.text || 'dynamic'}>{${Object.entries(v).map(([k, x]) => `${kLit(k)}: ${dartTyped(x, V)}`).join(', ')}}`;
}

/** עוזר-Dart לשוויון עמוק: מספר לפי ערך (NaN≡NaN), מפה לפי מפתחות (חסר≡null, כמו JSON של undefined), רשימה איבר-איבר;
 *  אחרת — toString (כמו קודם). */
export const DART_EQ = `
bool _fzEq(dynamic a, dynamic b) {
  if (a is num && b is num) return a == b || (a.isNaN && b.isNaN);
  if (a is Map && b is Map) {
    // מפתחות לפי toString (ב-JS מפתח-אובייקט הוא תמיד מחרוזת)
    final x = {for (final e in a.entries) e.key.toString(): e.value};
    final y = {for (final e in b.entries) e.key.toString(): e.value};
    for (final k in {...x.keys, ...y.keys}) { if (!_fzEq(x[k], y[k])) return false; }
    return true;
  }
  if (a is Iterable && b is Iterable) {
    final x = a.toList(), y = b.toList();
    if (x.length != y.length) return false;
    for (var i = 0; i < x.length; i++) { if (!_fzEq(x[i], y[i])) return false; }
    return true;
  }
  return a?.toString() == b?.toString();
}
`;

/** הטלת הפלט-הצפוי לטיפוס-ההחזרה המוצהר של Dart: undefined/null בעמדת String לא-nullable ⇒ '' (Dart לא מסוגל
 *  להחזיר שם null — זה גבול-טיפוס, לא פער-לוגיקה). מחזיר {v, n} — n = מספר ההטלות, מדווח (לא מוסתר). */
export function projectToDart(v, T) {
  let n = 0;
  const go = (x, t) => {
    if (!t) return x;
    if ((x === null || x === undefined) && t.base === 'String' && !t.nullable) { n++; return ''; }
    if (Array.isArray(x) && (t.base === 'List' || t.base === 'Iterable') && t.args[0]) return x.map(e => go(e, t.args[0]));
    if (x && typeof x === 'object' && !Array.isArray(x) && t.base === 'Map' && t.args[1])
      return Object.fromEntries(Object.entries(x).map(([k, e]) => [k, go(e, t.args[1])]));
    return x;
  };
  const out = go(v, T);
  return { v: out, n };
}
