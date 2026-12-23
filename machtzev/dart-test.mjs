#!/usr/bin/env node
/** מריץ כל בדיקות-ה-Dart בדרגת-חוזה (new/dart/*_test.dart) דרך dart --enable-asserts. */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
// פתרון-Dart (כמו verify-dart-tests): DART_BIN → ~/dart-sdk → /root/dart-sdk → flutter → dart ב-PATH.
// לא נתיב-סקרצ'פד קשיח — זה מת עם כל סשן ו"הכשיל" את כל הבדיקות בלי שאף אחת נכשלה באמת.
const DART = (() => {
  for (const c of [process.env.DART_BIN, process.env.HOME && path.join(process.env.HOME, 'dart-sdk/bin/dart'), '/root/dart-sdk/bin/dart', '/home/user/flutter/bin/dart'].filter(Boolean))
    { try { if (fs.existsSync(c)) return c; } catch { } }
  return 'dart';
})();
const dir = new URL('../new/dart/', import.meta.url).pathname;
const tests = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('_test.dart')) : [];
let ok = 0, fail = 0;
for (const t of tests) {
  try { execFileSync(DART, ['run', '--enable-asserts', dir + t], { stdio: 'pipe' }); ok++; }
  catch (e) { console.log('✗ ' + t + ' — ' + String(e.stderr || e).slice(0, 200)); fail++; }
}
console.log(`Dart: ${ok}/${tests.length} בדיקות-חוזה ירוקות` + (fail ? ` · ${fail} נכשלו` : ''));
process.exit(fail ? 1 : 0);
