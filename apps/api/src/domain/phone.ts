/**
 * Sri Lankan mobile numbers (plan v3 §12.6). Accepts 07X XXX XXXX, 7XXXXXXXX,
 * +94 7X…, 0094 7X… with spaces or dashes; returns "+947XXXXXXXX" or null.
 */
export function normalizeLkMobile(input: string): string | null {
  let digits = input.replace(/[\s\-()]/g, "");
  if (digits.startsWith("+")) digits = digits.slice(1);
  if (digits.startsWith("0094")) digits = digits.slice(2);
  if (digits.startsWith("94")) digits = digits.slice(2);
  else if (digits.startsWith("0")) digits = digits.slice(1);
  return /^7\d{8}$/.test(digits) ? `+94${digits}` : null;
}

/** "+94771234567" → "077 123 4567" for display. */
export function formatLkMobile(e164: string): string {
  const m = /^\+94(7\d)(\d{3})(\d{4})$/.exec(e164);
  return m ? `0${m[1]} ${m[2]} ${m[3]}` : e164;
}
