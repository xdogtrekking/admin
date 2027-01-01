/** Phone / OTP helpers — same national +91 pattern as the website walk-in form. */

export const otpLength = 6;

/** Keep a 10-digit national number. Drops a leading 91 or 0 when pasted with the country code. */
export function nationalNumber(value: string): string {
  let digits = value.replace(/\D/g, "");
  if (digits.startsWith("91") && digits.length > 10) digits = digits.slice(2);
  else if (digits.startsWith("0") && digits.length > 10) digits = digits.slice(1);
  return digits.slice(0, 10);
}

export function displayPhone(national: string): string {
  if (national.length !== 10) return `+91 ${national}`.trim();
  return `+91 ${national.slice(0, 5)} ${national.slice(5)}`;
}

/** Format a stored E.164 or national phone for display (`+91 98765 43210`). */
export function formatStoredPhone(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  const national = nationalNumber(trimmed);
  if (national.length === 10) return displayPhone(national);
  return trimmed;
}

/**
 * Build a `tel:` href for the device dialer from a stored phone.
 * Prefers `+91` + 10 national digits; otherwise a cleaned E.164-like value.
 */
export function telHref(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^\+91\d{10}$/.test(trimmed)) return `tel:${trimmed}`;
  const national = nationalNumber(trimmed);
  if (national.length === 10) return `tel:+91${national}`;
  const cleaned = trimmed.replace(/[^\d+]/g, "");
  if (/^\+\d{8,15}$/.test(cleaned)) return `tel:${cleaned}`;
  return null;
}

/** `https://wa.me/91` + 10 national digits. Null when the stored phone is not a 10-digit Indian mobile. */
export function whatsappHref(value: string, text?: string): string | null {
  const national = nationalNumber(value);
  if (national.length !== 10) return null;
  const base = `https://wa.me/91${national}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

export function phoneError(national: string): string | null {
  if (!/^\d{10}$/.test(national)) return "Enter the 10-digit mobile number.";
  return null;
}

export function otpError(code: string): string | null {
  if (!new RegExp(`^\\d{${otpLength}}$`).test(code)) return `Enter the ${otpLength}-digit code.`;
  return null;
}
