/** Capitalise the first letter typed, so a prefix lines up with stored names. */
export function capitaliseFirstLetter(value: string): string {
  const index = value.search(/\p{L}/u);
  if (index < 0) return value;
  const first = value.charAt(index);
  const upper = first.toLocaleUpperCase("en-IN");
  if (first === upper) return value;
  return value.slice(0, index) + upper + value.slice(index + 1);
}

export type CustomerSearch =
  | { kind: "list" }
  | { kind: "phone"; phone: string }
  | { kind: "prefix"; prefix: string };

/**
 * Ten national digits, including a pasted leading 0 or 91, are an exact phone.
 * Anything else is a prefix of the stored full name.
 */
export function customerSearchQuery(value: string): CustomerSearch {
  const trimmed = value.trim();
  if (!trimmed) return { kind: "list" };
  const phone = exactPhone(trimmed);
  if (phone) return { kind: "phone", phone };
  return { kind: "prefix", prefix: trimmed };
}

function exactPhone(value: string): string | null {
  if (/\p{L}/u.test(value)) return null;
  const compact = value.replace(/[\s()-]/g, "");
  const match = compact.match(/^\+?(\d+)$/);
  if (!match) return null;
  const digits = match[1];
  if (digits.length === 10) return digits;
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  return null;
}
