// בדיקת-זהב · nameSortKey — אותן 6 בדיקות של new/atoms/name-sort-key.test.mjs, עם אותו שקע-normSearch.
import 'name-sort-key.dart';

void _eq(Object? got, Object? want, String l) { if (got != want) throw StateError('FAIL [$l]: $got != $want'); }

// שקע כרוח-המקור (maor/src/lib/validate.ts) — העתק-ביט של השקע בבדיקת-ה-JS.
const _finals = {'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ'};
String _normSearch(dynamic t) => ((t == null || t == '') ? '' : t.toString())
    .toLowerCase()
    .replaceAll(RegExp('[֑-ׇ]'), '')
    .replaceAllMapped(RegExp('[ךםןףץ]'), (m) => _finals[m[0]]!)
    .replaceAll(RegExp('[\'"׳״\\-–._]'), '')
    .trim();
const _titles = {'הרב', 'מר', 'משפחת'};
String _k(String t) => nameSortKey(t, _normSearch, _titles);

void main() {
  var n = 0;
  _eq(_k('רחל בן צבי'), 'בנ צבי רחל', '1 מיון-קנוני'); n++;
  _eq(_k('בן צבי רחל'), _k('רחל בן צבי'), '2 חסין-סדר'); n++;
  _eq(_k('הרב משה כהן'), 'כהנ משה', '3 הסרת-תואר'); n++;
  _eq(_k('מרים לוי'), 'לוי מרימ', '4 תואר-כטוקן-שלם'); n++;
  _eq(_k(''), '', '5 ריק'); n++;
  _eq(_k('משפחת'), '', '5ב תואר-בלבד'); n++;
  print('✓ nameSortKey: $n דוגמאות-חוזה');
}
