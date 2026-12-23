// בדיקת-זהב · normName — אותן 5 דוגמאות + דוגמת-טוהר-השקע של new/atoms/norm-name.test.mjs.
import 'norm-name.dart';

void _eq(Object? got, Object? want, String l) { if (got != want) throw StateError('FAIL [$l]: $got != $want'); }

const _finals = {'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ'};
String _ns(dynamic t) => ((t == null || t == '') ? '' : t.toString())
    .toLowerCase()
    .replaceAll(RegExp('[֑-ׇ]'), '')
    .replaceAllMapped(RegExp('[ךםןףץ]'), (m) => _finals[m[0]]!)
    .replaceAll(RegExp('[\'"׳״\\-–._]'), '')
    .trim();

void main() {
  const cases = <List<String>>[
    ['בן דוד', 'בנדוד'], ['בֵּן דָּוִד', 'בנדוד'], ['כהן', 'כהנ'], ["ד'ר כהן", 'דרכהנ'], ['', ''],
  ];
  var n = 0;
  for (final c in cases) { _eq(normName(c[0], _ns), c[1], c[0]); n++; }
  _eq(normName(' א ב ', (t) => t.toString()), 'אב', 'טוהר-השקע'); n++;
  print('✓ normName: $n דוגמאות-חוזה');
}
