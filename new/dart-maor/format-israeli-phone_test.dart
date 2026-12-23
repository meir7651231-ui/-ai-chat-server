// בדיקת-זהב · formatIsraeliPhone — אותן 12 הקלטות-Golden של new/atoms/format-israeli-phone.test.mjs (שקילות-ביט ל-JS).
import 'format-israeli-phone.dart';

void _eq(Object? got, Object? want, String l) { if (got != want) throw StateError('FAIL [$l]: $got != $want'); }

void main() {
  const cases = <List<String>>[
    ['', ''], ['אבג', 'אבג'], ['כהן לוי', 'כהן לוי'], ['abc', 'abc'], ['a@b.com', 'a@b.com'],
    ['2026-08-24', '02-0260824'], ['2026-08-24T12:00:00', '2026-08-24T12:00:00'],
    ['0501234567', '050-1234567'], ['03-1234567', '03-1234567'], ['https://x.co', 'https://x.co'],
    ['שלום עולם', 'שלום עולם'], ['12', '12'],
  ];
  var n = 0;
  for (final c in cases) { _eq(formatIsraeliPhone(c[0]), c[1], c[0]); n++; }
  _eq(formatIsraeliPhone(null), '', 'null');
  n++;
  print('✓ formatIsraeliPhone: $n Golden');
}
