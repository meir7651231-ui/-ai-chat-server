// בדיקת-זהב · validIsraeliId — אותן 12 הקלטות-Golden של new/atoms/valid-israeli-id.test.mjs.
import 'valid-israeli-id.dart';

void _eq(Object? got, Object? want, String l) { if (got != want) throw StateError('FAIL [$l]: $got != $want'); }

void main() {
  final cases = <List<Object>>[
    ['123456782', true], ['039217369', true],
    [{'amount': 100}, false],
    [{'payments': [{'amount': 100}, {'amount': 50}]}, false],
    [{'name': 'כהן', 'phone': '0501234567'}, false],
    [[{'amount': 100}], false], [['2026-08-24'], false],
    [3.14, false], [1000, false], [2026, false], ['', false], ['אבג', false],
  ];
  var n = 0;
  for (final c in cases) { _eq(validIsraeliId(c[0]), c[1], '${c[0]}'); n++; }
  print('✓ validIsraeliId: $n Golden');
}
