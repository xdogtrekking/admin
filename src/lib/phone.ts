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

export function phoneError(national: string): string | null {
  if (!/^\d{10}$/.test(national)) return "Enter the 10-digit mobile number.";
  return null;
}

export function otpError(code: string): string | null {
  if (!new RegExp(`^\\d{${otpLength}}$`).test(code)) return `Enter the ${otpLength}-digit code.`;
  return null;
}
