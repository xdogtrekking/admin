/** Shop day is the browser's local calendar day. */

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function todayIso(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function parseIso(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, (month ?? 1) - 1, day ?? 1);
}

export function isIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  return todayIso(parseIso(value)) === value;
}

export function shiftIso(iso: string, days: number): string {
  const date = parseIso(iso);
  date.setDate(date.getDate() + days);
  return todayIso(date);
}

export function shortDate(iso: string): string {
  return parseIso(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function longDate(iso: string): string {
  return parseIso(iso).toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function relativeDay(iso: string, today = todayIso()): "Today" | "Yesterday" | "Tomorrow" | null {
  if (iso === today) return "Today";
  if (iso === shiftIso(today, -1)) return "Yesterday";
  if (iso === shiftIso(today, 1)) return "Tomorrow";
  return null;
}

export function dayHeading(iso: string, today = todayIso()): string {
  const relative = relativeDay(iso, today);
  const long = longDate(iso);
  return relative ? `${relative}, ${long}` : long;
}

/** Local clock stamp `YYYY-MM-DDTHH:mm`, same clock booking times are stored with. */
export function localStamp(now = new Date()): string {
  const hour = String(now.getHours()).padStart(2, "0");
  const minute = String(now.getMinutes()).padStart(2, "0");
  return `${todayIso(now)}T${hour}:${minute}`;
}
