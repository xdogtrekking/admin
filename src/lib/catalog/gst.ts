const GST_ERROR = "GST must be an integer percent from 0 to 100.";
const GST_DRAFT = /^(0|[1-9]\d{0,2})$/;

/** Keep a GST field keystroke only when it is empty or an integer 0–100. */
export function gstDraftFromInput(raw: string): string | null {
  if (raw === "") return "";
  if (!GST_DRAFT.test(raw)) return null;
  if (Number(raw) > 100) return null;
  return raw;
}

/** GST on a rental amount. Stored `gst` is an integer percent 0–100. Missing or 0 adds nothing. */
export function gstOnAmount(amount: number, gstPercent: number | null | undefined): number {
  if (typeof gstPercent !== "number" || gstPercent <= 0) return 0;
  return Math.round(((amount * gstPercent) / 100) * 100) / 100;
}

/** Empty is unset. Otherwise an integer percent from 0 to 100. */
export function parseGstPercent(raw: string): { ok: true; value: number | null } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: null };
  if (!GST_DRAFT.test(trimmed)) return { ok: false, error: GST_ERROR };
  const value = Number(trimmed);
  if (!Number.isInteger(value) || value < 0 || value > 100) return { ok: false, error: GST_ERROR };
  return { ok: true, value };
}
