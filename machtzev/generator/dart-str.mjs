/** dartStr — toString בסמנטיקת Dart, להשחלת-המסך במנוע-הסינתזה.
 *  ‏JS String([a,b]) ⇒ "a,b" אבל Dart List.toString ⇒ "[a, b]"; בלי זה החלום מייצר
 *  דוגמאות ששער-שקילות-Dart פוסל (לילה 30.11: auto-dream · sortSupportThreads∘normEmail).
 *  List ⇒ "[a, b]" · Map/אובייקט-פשוט ⇒ "{k: v}" · Set ⇒ "{a, b}" · null ⇒ "null". */
export const dartStr = (v) => {
  if (v === undefined || v === null) return 'null';
  if (Array.isArray(v)) return '[' + v.map(dartStr).join(', ') + ']';
  if (v instanceof Map) return '{' + [...v].map(([k, x]) => `${dartStr(k)}: ${dartStr(x)}`).join(', ') + '}';
  if (v instanceof Set) return '{' + [...v].map(dartStr).join(', ') + '}';
  if (typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype)
    return '{' + Object.entries(v).map(([k, x]) => `${k}: ${dartStr(x)}`).join(', ') + '}';
  return String(v);
};
