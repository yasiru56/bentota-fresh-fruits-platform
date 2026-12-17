/** WhatsApp click-to-chat links (plan v3 §12.2). null when no number is set. */
export function whatsappLink(number: string, text?: string): string | null {
  const digits = number.replace(/\D/g, "");
  if (!/^94\d{9}$/.test(digits)) return null;
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

/** "077 123 4567" or "+94 77 123 4567" → "tel:+94771234567". */
export function telLink(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  const intl = digits.startsWith("94")
    ? digits
    : digits.startsWith("0")
      ? `94${digits.slice(1)}`
      : digits;
  return `tel:+${intl}`;
}
