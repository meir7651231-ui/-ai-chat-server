// 🧭 נתיבי-סביבה משותפים לכלי-המפעל — מקור-אמת אחד במקום נתיבי-סקרצ'פד קשיחים מסשן ישן
// (‏/tmp/claude-0/-home-user/2d086046…/scratchpad — מת עם כל סשן; ראו STATUS.md בעיה 6).
// חיווט-הצבה בלבד (חוק-6): שום אטום לא מייבא את זה — רק כלי machtzev/.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const HERE = path.dirname(new URL(import.meta.url).pathname);

/** בינארי-Dart: DART_BIN → ~/dart-sdk → /root/dart-sdk → flutter → dart ב-PATH. null אם אין. */
export function resolveDart() {
  const cands = [process.env.DART_BIN, process.env.HOME && path.join(process.env.HOME, 'dart-sdk/bin/dart'),
    '/root/dart-sdk/bin/dart', '/home/user/flutter/bin/dart'];
  for (const c of cands) { try { if (c && fs.existsSync(c)) return c; } catch { } }
  try { return execFileSync('bash', ['-lc', 'command -v dart'], { encoding: 'utf8' }).trim() || null; } catch { return null; }
}

const _dart = resolveDart();
/** ‏DART לשימוש ב-execFileSync — 'dart' כשאין פתרון (ייכשל בקול, לא בשקט). */
export const DART = _dart || 'dart';
/** תיקיית-ה-bin של Dart (לכלים שמוסיפים אותה ל-PATH); ריק כשאין Dart. */
export const DART_DIR = _dart ? path.dirname(_dart) : '';

/** שורש-עבודה זמני: GENESIS_SCRATCH, אחרת <tmp>/genesis-scratch. */
export const SCRATCH_ROOT = process.env.GENESIS_SCRATCH || path.join(os.tmpdir(), 'genesis-scratch');
/** תת-תיקיית-עבודה בשורש-הזמני (לא נוצרת כאן — הכלי יוצר כשצריך). */
export const scratch = (name) => path.join(SCRATCH_ROOT, name);

// ── רתמת-ה-AST: חבילת-Dart עם analyzer שמריצה את machtzev/carve/*.dart ──
// בעבר חיה רק ב-scratchpad/asttest של סשן אחד. עכשיו נבנית מחדש לפי דרישה (אידמפוטנטי).
const ANALYZER_VER = '14.8.0';   // נבדק 22.12.2026 עם Dart 3.13.2
export function astHarness() {
  const dir = process.env.GENESIS_AST_DIR || scratch('asttest');
  fs.mkdirSync(dir, { recursive: true });
  const carve = path.join(HERE, 'carve');
  for (const f of fs.readdirSync(carve).filter(f => f.endsWith('.dart'))) fs.copyFileSync(path.join(carve, f), path.join(dir, f));
  const pub = path.join(dir, 'pubspec.yaml');
  const want = `name: asttest\nenvironment:\n  sdk: ">=3.0.0 <4.0.0"\ndependencies:\n  analyzer: ${ANALYZER_VER}\n`;
  if (!fs.existsSync(pub) || fs.readFileSync(pub, 'utf8') !== want || !fs.existsSync(path.join(dir, '.dart_tool/package_config.json'))) {
    fs.writeFileSync(pub, want);
    execFileSync(DART, ['pub', 'get'], { cwd: dir, stdio: 'pipe', timeout: 300000 });
  }
  return dir;
}
