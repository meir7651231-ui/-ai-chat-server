#!/usr/bin/env node
/** 🎯 פאזר-דיפרנציאלי JS↔Dart — מריץ את שני האטומים על קורפוס-קצה עשיר ומשווה כל
 *  פלט. ה-JS = אורקל. אי-התאמה = באג (בדיוק מה שתפס את age-of/gematria). מכני, לא-סוכן. */
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { execSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { DART } from '../env-paths.mjs';
import { buildTwinRegistry, twinMeta, twinWrap, dartLit, testArgDomain, testArgCalls } from '../generator/twins.mjs';
import { parseDartType } from './obj-corpus.mjs';
import { buildObjCorpus, paramType, conforms, dartTyped, isPlain, clone, DART_EQ, projectToDart } from './obj-corpus.mjs';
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
  if (dom === 'str' || dom === 'num' || dom === 'obj') kind = dom;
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
  const dPs = topSplit(sig.replace(/^\s*\{.*$/s, '')).map(x => x.trim()).filter(Boolean).map(x => { if (x.startsWith('[')) inOpt = true; return { opt: inOpt, text: x }; });
  const T0 = paramType(dPs[0]?.text || 'dynamic x');
  // ‏Dart שמחזיר מחלקה (RelabelResult…) — אין ייצוג-JSON להשוואה מול אובייקט-ה-JS
  const retTxt = ((codeLines.match(new RegExp(`^\\s*([^\\n=;(){}]*?)\\b${fname}\\s*(?:<[^>]*>)?\\s*\\(`, 'm')) || [])[1] || '').trim();
  const RET = parseDartType(retTxt || 'dynamic');
  if (retTxt && !['dynamic', 'Object', 'String', 'int', 'double', 'num', 'bool', 'List', 'Map', 'Iterable', 'Set'].includes(RET.base))
    return { skip: `‏Dart מחזיר מחלקה (${RET.base}) — לא בר-השוואה` };
  const dParams = dPs.length;
  const meta = twinMeta.get(name);
  let dTailArr = null;
  if (dParams <= 1) dTailArr = [];
  else if (meta && meta.simple && meta.tail.length === dParams - 1) dTailArr = meta.tail;          // Dart מטוהר: אותם שקעים
  else if (meta && meta.pad && meta.pad === dParams - 1) dTailArr = meta.tail.slice(0, meta.pad);  // Dart לא-מטוהר: ארִיות-מקורית, קבועים בפנים
  if (!dTailArr && kind !== 'obj') return { skip: `אטום-Dart רב-פרמטרי (${dParams}) בלי זנב-ליטרלים תואם` };
  const harnessTail = !!dTailArr;                                     // יש זנב-רתמה (לשורות pad בקורפוס-אובייקטים)
  dTailArr = dTailArr || [];
  while (dTailArr.length && dTailArr[dTailArr.length - 1] === null && dPs[dTailArr.length]?.opt) dTailArr = dTailArr.slice(0, -1);
  const dTail = dTailArr.map(x => ', ' + dartLit(x)).join('');
  // ‏Dart לא מבחין undefined/null: ריפוד שנשלח ל-Dart כ-null נשלח גם ל-JS כ-null (ולא undefined),
  // ופרמטר-אופציונלי שהושמט ב-Dart מושמט גם ב-JS (undefined ⇒ ברירת-מחדל בשניהם). אותם ארגומנטים בשני הצדדים.
  const jsFn = meta && meta.pad
    ? (v) => mod[name](v, ...meta.tail.map((x, i) => i < meta.pad ? (i < dTailArr.length ? null : undefined) : x))
    : fn;
  // קורפוס: מחרוזות/מספרים קבועים, או (קלט-אובייקט) זרעים מבדיקת-האטום + מוטציות-קצה
  let corpus, dropped = 0, projected = 0;
  if (kind === 'obj') {
    // זרע = קריאת-בדיקה מלאה (כל הארגומנטים האמיתיים). עטיפת-שקעים: rest מקוריים + השקעים אחריהם;
    // בלי עטיפה: כל ארגומנטי-הקריאה. ל-Dart הולכים dParams-1 הראשונים (Dart לא-מטוהר = בלי השקעים בסוף).
    const wrap = twinWrap.get(name);
    const restLen = wrap ? wrap.rest : Math.max(mod[name].length - 1, dParams - 1, 0);
    const socks = wrap ? wrap.socks : [];
    const all = buildObjCorpus(testArgCalls(atom, name), { restLen });
    if (!all.some(r => r.tag === 'seed' || (r.tag === 'pad' && harnessTail))) return { skip: 'קלט-אובייקט בלי זרע-JSON בבדיקת-האטום' };
    corpus = [];
    for (const r of all) {
      if (r.rest === null) {                                          // pad: זנב-הרתמה (כמו בקורפוס-מחרוזות)
        if (!harnessTail || !conforms(r.inp, T0) || !dTailArr.every((x, i) => dPs[i + 1] && conforms(x, paramType(dPs[i + 1].text)))) { dropped++; continue; }
        corpus.push({ inp: r.inp, tag: r.tag }); continue;
      }
      const rest = [...r.rest]; while (rest.length < restLen) rest.push(undefined);
      const full = [...rest, ...socks];                               // זנב-ה-JS
      // צד-Dart: עמדה חסרה (undefined) ⇒ null, אלא אם הפרמטר אופציונלי וכל מה שאחריו חסר ⇒ מושמט (ברירת-מחדל בשניהם)
      let dArgs = full.slice(0, Math.max(0, dParams - 1));
      while (dArgs.length < dParams - 1) dArgs.push(undefined);
      while (dArgs.length && dArgs[dArgs.length - 1] === undefined && dPs[dArgs.length]?.opt) dArgs.pop();
      const jsTail = full.map((x, i) => i < dArgs.length && x === undefined ? null : x);
      const okT = conforms(r.inp, T0) && dArgs.every((x, i) => conforms(x === undefined ? null : x, paramType(dPs[i + 1].text)));
      if (!okT) { dropped++; continue; }                             // מה שטיפוס-Dart לא מייצג — לא פער-שקילות
      corpus.push({ inp: r.inp, tag: r.tag, js: jsTail, dLit: dArgs.map((x, i) => ', ' + dartTyped(x === undefined ? null : x, paramType(dPs[i + 1].text))).join('') });
    }
    if (/\{[^}]*\brequired\b/.test(sig)) return { skip: 'פרמטר-שם חובה ב-Dart ({required …}) — הפאזר לא מעביר' };
    if (!corpus.some(r => r.tag === 'seed' || r.tag === 'pad')) return { skip: `זרעי-הבדיקה לא תואמים את טיפוסי-Dart (${dPs.map(p => paramType(p.text).text || 'dynamic').join(', ')})` };
  } else corpus = (kind === 'num' ? NUMS : STRS).map(inp => ({ inp, tag: 'seed' }));
  const rows = [];
  for (const { inp: inp0, tag, js, dLit } of corpus) {
    const inp = kind === 'obj' ? clone(inp0) : inp0;                 // אטום רשאי לשנות קלט — ה-JS מקבל עותק
    let out; try { out = js ? mod[name](inp, ...js.map(clone)) : jsFn(inp); } catch { out = '__THROW__'; }
    // אטום-אסינכרוני (Promise) — לא בר-השוואה לפלט-Dart סינכרוני; דחייה לא-מטופלת הייתה מפילה את כל הריצה
    if (out && typeof out.then === 'function') { out.then(() => {}, () => {}); return { skip: 'אטום-אסינכרוני (Promise) — לא נבדק' }; }
    // פלט לא-בר-ייצוג ב-Dart (פונקציה/Date/מחלקה — למשל 'ab'.at) — השורה נשמטת ונספרת, לא האטום כולו
    if (out !== '__THROW__' && out !== undefined && (typeof out === 'function' || !isPlain(out))) { dropped++; continue; }
    if (out !== '__THROW__') { const pj = projectToDart(out, RET); out = pj.v; projected += pj.n; }   // גבול-טיפוס-ההחזרה של Dart
    rows.push({ inp: inp0, out: out === undefined || out === '__THROW__' ? out : clone(out), tag, dLit });
  }
  if (!rows.length) return { skip: 'כל הפלטים לא-בני-ייצוג ב-Dart (פונקציה/Date/מחלקה)' };
  const lit = (v) => v === null || v === undefined ? 'null' : (typeof v === 'object') ? dartLit(JSON.parse(JSON.stringify(v))) : typeof v === 'string' ? `'${v.replace(/\\/g,'\\\\').replace(/'/g,"\\'").replace(/\$/g,'\\$').replace(/\n/g,'\\n').replace(/\t/g,'\\t')}'`
    : Number.isNaN(v) ? 'double.nan' : v === Infinity ? 'double.infinity' : v === -Infinity ? 'double.negativeInfinity' : String(v);
  const inLit = (v) => kind === 'obj' ? dartTyped(v, T0) : lit(v);
  const show = (v) => (kind === 'obj' ? JSON.stringify(v) : lit(v)).replace(/[\\'$]/g, '').slice(0, 80);
  // קצה שבו ה-JS (האורקל) עצמו קורס = מחוץ-לחוזה: אין ערך-צפוי, ואין לדרוש מ-Dart לקרוס. לא נבדק — נספר (L43).
  //   בזרעי-החוזה כן נבדק: שם קריסת-JS היא ההתנהגות המתועדת.
  const isCrash = (r) => r.tag !== 'seed' && r.out === '__THROW__';
  const isSoft = (r) => isCrash(r) || r.tag === 'swap';            // רץ ונספר, לא מפיל
  const jsCrash = rows.filter(isCrash).length;
  const checks = rows.map((r, i) => {
    const exp = r.out === '__THROW__' ? null : r.out;
    return `  { dynamic got; try { got = ${fname}(${inLit(r.inp)}${r.dLit ?? dTail}); } catch(e){ got='__THROW__'; }
    final dynamic want = ${r.out === '__THROW__' ? "'__THROW__'" : (exp !== null && typeof exp === 'object') ? dartTyped(exp) : lit(exp)};
    if (!_fzEq(got, want)) { ${isCrash(r) ? `print('CRASHGAP[${i}]');` : r.tag === 'swap' ? `print('SWAPGAP[${i}] in=${show(r.inp)} got=\$got want=\$want');` : `print('MISMATCH[${i}:${r.tag}] in=${show(r.inp)} got=\$got want=\$want'); bad++;`} } }`;
  }).join('\n');
  let helpers = fs.readFileSync(new URL('./parity-ast.mjs', import.meta.url).pathname, 'utf8').match(/const H = `([^]*?)`;/)[1];
  // עוזר שהאטום כבר מגדיר בעצמו (_truthy/_falsy…) — לא להצהיר פעמיים ('already declared')
  for (const [, hn] of helpers.matchAll(/(?:num|bool|String|dynamic)\s+(_\w+)\s*\(/g))
    if (new RegExp(`\\b(?:num|bool|String|dynamic|int|double|void|Object\\??)\\s+${hn}\\s*\\(`).test(codeLines))
      helpers = helpers.replace(new RegExp(`(?:num|bool|String|dynamic)\\s+${hn}\\s*\\([^;]*;`), '');
  const imps = [...new Set((dartAtom.match(/^\s*import [^\n]+/gm) || []).map(x => x.trim()))];
  const hasMath = imps.some(i => /dart:math/.test(i));
  const src = imps.join('\n') + '\n' + helpers.replace(/\\n/g, '\n').replace(hasMath ? /import 'dart:math';\n?/ : /$^/, '')+ codeLines + DART_EQ +`\nvoid main(){ int bad=0;\n${checks}\n if(bad>0){ throw 'FUZZ FAIL: \$bad'; } print('fuzz ok ${rows.length}'); }`;
  const tmp = path.join(os.tmpdir(), atom + '_fuzz.dart');
  fs.writeFileSync(tmp, src);
  const nPad = rows.filter(r => r.tag === 'pad').length;
  const extra = kind === 'obj' ? ` (${rows.filter(r => r.tag === 'seed').length} זרעים + ${rows.filter(r => r.tag === 'edge').length} קצוות + ${rows.filter(r => r.tag === 'swap').length} החלפות-טיפוס${nPad ? ` + ${nPad} בזנב-רתמה` : ''}${dropped ? `, ${dropped} נשמטו — מחוץ-לטיפוס/פלט-לא-JSON` : ''})`
    : dropped ? ` (${dropped} נשמטו — פלט-לא-JSON)` : '';
  const crashTxt = '';
  const projTxt = projected ? ` · ${projected} ערכי-null הוטלו ל-'' (String לא-nullable ב-Dart)` : '';
  // החלפת-טיפוס (swap) — מחוץ-לחוזה: רץ ומדווח כספירה, לא מפיל (L43)
  const cnt = (out, re) => String(out || '').split('\n').filter(l => re.test(l)).length;
  const nSwap = rows.filter(r => r.tag === 'swap' && r.out !== '__THROW__').length;
  const soft = (so) => {
    const g = cnt(so, /SWAPGAP/), c = cnt(so, /CRASHGAP/);
    return (jsCrash ? ` · JS-קורס (מחוץ-לחוזה): Dart קורס גם ב-${jsCrash - c}/${jsCrash}` : '')
      + (nSwap ? ` · החלפת-טיפוס: ${nSwap - g}/${nSwap} תואמים` : '');
  };
  const hard = rows.filter(r => !isSoft(r)).length;                 // שורות שחייבות שקילות
  try { const so = execSync(`${DART} run ${tmp}`, { stdio: 'pipe' });
    if (!hard) return { skip: `אין שורה בת-חובה (כולן JS-קורס/החלפת-טיפוס)${soft(so)}` };
    return { ok: hard, extra: extra + projTxt + soft(so) }; }
  catch (e) {
    const all = String(e.stdout || '').split('\n').filter(l => /MISMATCH/.test(l));
    const seedBad = all.filter(l => /:seed\]/.test(l)).length;   // pad/edge ⇒ קצוות
    if (all.length) return { fail: all.slice(0, 3), seedBad, edgeBad: all.length - seedBad, n: hard };
    // לא אי-התאמה — הבדיקה לא התקמפלה/רצה: לדווח את זה, לא "אי-התאמה" ריקה
    return { skip: 'הרצת-Dart נכשלה: ' + String(e.stderr || e.stdout || e.message).split('\n').find(l => /Error|error/.test(l))?.trim().slice(0, 120) };
  }
}

const jobs = JSON.parse(process.argv[2]); // [[atom, 'num'|'str'], ...]
for (const [atom, kind] of jobs) {
  try { const r = await fuzz(atom, kind);
    console.log(r.ok ? `✅ ${atom}: ${r.ok} קלטי-קצה${r.extra || ''} — Dart≡JS` : r.skip ? `⋯ ${atom}: ${r.skip}`
      : `🚨 ${atom}: אי-התאמה! ${r.seedBad ? `${r.seedBad} בזרעי-החוזה (באג)` : 'רק בקצוות'} · ${r.edgeBad} בקצוות · מתוך ${r.n}\n   ${r.fail.join('\n   ')}`);
  } catch (e) { console.log(`⋯ ${atom}: ${String(e.message).slice(0,60)}`); }
}
