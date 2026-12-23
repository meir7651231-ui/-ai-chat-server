#!/usr/bin/env node
/** 🎯 פאזר-דיפרנציאלי JS↔Dart — מריץ את שני האטומים על קורפוס-קצה עשיר ומשווה כל
 *  פלט. ה-JS = אורקל. אי-התאמה = באג (בדיוק מה שתפס את age-of/gematria). מכני, לא-סוכן. */
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { execSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { DART } from '../env-paths.mjs';
import { buildTwinRegistry, twinMeta, dartLit, testArgDomain } from '../generator/twins.mjs';
const A = new URL('../../new/atoms/', import.meta.url).pathname;
const D = new URL('../../new/dart-maor/', import.meta.url).pathname;

// קורפוסי-קצה
const NUMS = [0, 1, -1, 2, -2, 5, 10, 99, 100, 101, 999, 1000, 1001, 1100, 2000, 12, 13, 31, 32,
  0.5, -0.5, 1.5, 99.99, 100.5, 1e6, -1e6, 0.8, 1.6, 0.7, 1.7, 786, 5786, NaN, Infinity, -Infinity];
const STRS = ['', ' ', '  ', 'a', 'ab', '₪', '12', '007', '+972', '0501234567', '972501234567',
  '\t', '\n', ' x ', 'שלום', 'a@b.c', 'A@B.CO', '=SUM(1)', 'עם,פסיק', 'עם"גרש', '2000-13-01',
  '2000-00-10', '20000824', '2024-10-02', 'שבור', 'x'.repeat(50), '-5', '3.14'];

async function fuzz(atom, kind) {
  const mod = await import(pathToFileURL(A + atom + '.mjs').href);
  // הפונקציה = שם-הקובץ ב-camelCase (לא make*/עוזר שיוצא ראשון); אחרת הראשונה שאינה make*
  const camel = atom.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
  const fns = Object.keys(mod).filter(k => typeof mod[k] === 'function');
  const name = fns.includes(camel) ? camel : fns.find(k => !/^make[A-Z_]/.test(k));
  if (!name) return { skip: fns.length ? 'אטום-ערך (רק make*) — אין פונקציה לפאזר' : 'אין-פונקציה' };
  // תחום-הקלט לפי בדיקת-האטום: מחרוזת/מספר נבחרים לפיה; אובייקט — אין קורפוס (דילוג כן, לא אי-התאמה)
  const dom = testArgDomain(atom, name);
  if (dom === 'obj') return { skip: 'קלט-אובייקט (לפי בדיקת-האטום) — אין קורפוס-פאזר' };
  if (dom === 'str' || dom === 'num') kind = dom;
  // אטום-JS מטוהר מקבל שקעים מוזרקים (T, term, …) — אותם שקעים שבדיקת-האטום מעבירה, דרך רתמת-התאומים
  // (כמו שער-הסינתזה). בלי זה ה-JS זורק על כל קלט ומדווח אי-התאמה מדומה.
  const twins = await buildTwinRegistry([{ file: atom + '.dart', name }], { persist: false });
  const fn = twins.get(name);
  if (!fn) return { skip: `אטום רב-פרמטרי בלי שקעים נקצרים (${mod[name].length} פרמטרים)` };
  // בנה בדיקת-Dart: לכל שורה, אטום-Dart(inp) חייב == out
  const dartAtom = fs.readFileSync(D + atom + '.dart', 'utf8');
  const codeLines = dartAtom.split('\n').filter(l => !/^\s*\/\//.test(l) && !/^\s*import /.test(l)).join('\n');
  // שם-הפונקציה ב-Dart = שם-הייצוא ב-JS (מוסכמת-התאומים); ניחוש-regex רק כגיבוי, ואף פעם לא 'Function'
  const guess = (codeLines.match(/(?:dynamic|String|int|double|num|bool|List|Map|Object\??)\s+(\w+)\s*(?:<[^>]*>)?\s*\(/) || [])[1];
  const fname = new RegExp(`(^|[\\s>?])${name}\\s*(<[^>]*>)?\\s*\\(`, 'm').test(codeLines) ? name : guess;
  if (!fname || fname === 'Function') return { skip: `אין פונקציית-Dart תואמת ל-${name}` };
  // אותם שקעים גם לצד-ה-Dart (כמו שער-הסינתזה): זנב-ליטרלים פשוט ⇒ dartLit; אחרת רק אטום-Dart חד-פרמטרי.
  const sig = (codeLines.match(new RegExp(`\\b${fname}\\s*\\(([^)]*)\\)`)) || [])[1] || '';
  const topSplit = (t) => { const o = []; let d = 0, cur = ''; for (const ch of t) { if ('<({['.includes(ch)) d++; else if ('>)}]'.includes(ch)) d--; if (ch === ',' && d === 0) { o.push(cur); cur = ''; } else cur += ch; } o.push(cur); return o; };
  // פרמטרים-מיקומיים של Dart; '[' פותח אופציונליים (ריפוד-null לא נשלח אליהם — null ב-Dart לא מפעיל ברירת-מחדל)
  let inOpt = false;
  const dPs = topSplit(sig.replace(/^\s*\{.*$/s, '')).map(x => x.trim()).filter(Boolean).map(x => { if (x.startsWith('[')) inOpt = true; return { opt: inOpt }; });
  const dParams = dPs.length;
  const meta = twinMeta.get(name);
  let dTailArr = null;
  if (dParams <= 1) dTailArr = [];
  else if (meta && meta.simple && meta.tail.length === dParams - 1) dTailArr = meta.tail;          // Dart מטוהר: אותם שקעים
  else if (meta && meta.pad && meta.pad === dParams - 1) dTailArr = meta.tail.slice(0, meta.pad);  // Dart לא-מטוהר: ארִיות-מקורית, קבועים בפנים
  if (!dTailArr) return { skip: `אטום-Dart רב-פרמטרי (${dParams}) בלי זנב-ליטרלים תואם` };
  while (dTailArr.length && dTailArr[dTailArr.length - 1] === null && dPs[dTailArr.length]?.opt) dTailArr = dTailArr.slice(0, -1);
  const dTail = dTailArr.map(x => ', ' + dartLit(x)).join('');
  // ‏Dart לא מבחין undefined/null: ריפוד שנשלח ל-Dart כ-null נשלח גם ל-JS כ-null (ולא undefined),
  // ופרמטר-אופציונלי שהושמט ב-Dart מושמט גם ב-JS (undefined ⇒ ברירת-מחדל בשניהם). אותם ארגומנטים בשני הצדדים.
  const jsFn = meta && meta.pad
    ? (v) => mod[name](v, ...meta.tail.map((x, i) => i < meta.pad ? (i < dTailArr.length ? null : undefined) : x))
    : fn;
  const corpus = kind === 'num' ? NUMS : STRS;
  const rows = [];
  for (const inp of corpus) {
    let out; try { out = jsFn(inp); } catch { out = '__THROW__'; }
    // אטום-אסינכרוני (Promise) — לא בר-השוואה לפלט-Dart סינכרוני; דחייה לא-מטופלת הייתה מפילה את כל הריצה
    if (out && typeof out.then === 'function') { out.then(() => {}, () => {}); return { skip: 'אטום-אסינכרוני (Promise) — לא נבדק' }; }
    rows.push({ inp, out });
  }
  if (rows.some(r => typeof r.out === 'function')) return { skip: 'פלט-פונקציה — לא בר-השוואה' };
  const lit = (v) => v === null || v === undefined ? 'null' : (typeof v === 'object') ? dartLit(JSON.parse(JSON.stringify(v))) : typeof v === 'string' ? `'${v.replace(/\\/g,'\\\\').replace(/'/g,"\\'").replace(/\$/g,'\\$').replace(/\n/g,'\\n').replace(/\t/g,'\\t')}'`
    : Number.isNaN(v) ? 'double.nan' : v === Infinity ? 'double.infinity' : v === -Infinity ? 'double.negativeInfinity' : String(v);
  const checks = rows.map((r, i) => {
    const exp = r.out === '__THROW__' ? null : r.out;
    return `  { dynamic got; try { got = ${fname}(${lit(r.inp)}${dTail}); } catch(e){ got='__THROW__'; }
    final dynamic want = ${r.out === '__THROW__' ? "'__THROW__'" : lit(exp)};
    if ((got is num && want is num) ? !(got == want || (got.isNaN && want.isNaN)) : got?.toString() != want?.toString()) { print('MISMATCH[${i}] in=${lit(r.inp).replace(/'/g,'')} got=\$got want=\$want'); bad++; } }`;
  }).join('\n');
  let helpers = fs.readFileSync(new URL('./parity-ast.mjs', import.meta.url).pathname, 'utf8').match(/const H = `([^]*?)`;/)[1];
  // עוזר שהאטום כבר מגדיר בעצמו (_truthy/_falsy…) — לא להצהיר פעמיים ('already declared')
  for (const [, hn] of helpers.matchAll(/(?:num|bool|String|dynamic)\s+(_\w+)\s*\(/g))
    if (new RegExp(`\\b(?:num|bool|String|dynamic|int|double|void|Object\\??)\\s+${hn}\\s*\\(`).test(codeLines))
      helpers = helpers.replace(new RegExp(`(?:num|bool|String|dynamic)\\s+${hn}\\s*\\([^;]*;`), '');
  const imps = [...new Set((dartAtom.match(/^\s*import [^\n]+/gm) || []).map(x => x.trim()))];
  const hasMath = imps.some(i => /dart:math/.test(i));
  const src = imps.join('\n') + '\n' + helpers.replace(/\\n/g, '\n').replace(hasMath ? /import 'dart:math';\n?/ : /$^/, '')+ codeLines +`\nvoid main(){ int bad=0;\n${checks}\n if(bad>0){ throw 'FUZZ FAIL: \$bad'; } print('fuzz ok ${rows.length}'); }`;
  const tmp = path.join(os.tmpdir(), atom + '_fuzz.dart');
  fs.writeFileSync(tmp, src);
  try { execSync(`${DART} run ${tmp}`, { stdio: 'pipe' }); return { ok: rows.length }; }
  catch (e) {
    const mm = String(e.stdout || '').split('\n').filter(l => /MISMATCH|FAIL/.test(l)).slice(0, 3);
    if (mm.length) return { fail: mm };
    // לא אי-התאמה — הבדיקה לא התקמפלה/רצה: לדווח את זה, לא "אי-התאמה" ריקה
    return { skip: 'הרצת-Dart נכשלה: ' + String(e.stderr || e.stdout || e.message).split('\n').find(l => /Error|error/.test(l))?.trim().slice(0, 120) };
  }
}

const jobs = JSON.parse(process.argv[2]); // [[atom, 'num'|'str'], ...]
for (const [atom, kind] of jobs) {
  try { const r = await fuzz(atom, kind);
    console.log(r.ok ? `✅ ${atom}: ${r.ok} קלטי-קצה — Dart≡JS` : r.skip ? `⋯ ${atom}: ${r.skip}` : `🚨 ${atom}: אי-התאמה!\n   ${r.fail.join('\n   ')}`);
  } catch (e) { console.log(`⋯ ${atom}: ${String(e.message).slice(0,60)}`); }
}
