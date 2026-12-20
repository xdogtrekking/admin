/**
 * Admin chrome icons that are not in the docs pack at b6891d3.
 * Icons that exist in docs/icons are drawn from the generated docs module.
 * Stroke is 1.6 on a 28 grid.
 */
export const localGlyphs = {
  "dl": "<rect x=\"4\" y=\"6.5\" width=\"20\" height=\"15\" rx=\"2.5\" /><circle cx=\"10\" cy=\"13.2\" r=\"2.3\" /><path d=\"M15 11.5h6M15 14.5h6M15 17.5h4\" />",
  "bar-chart": "<path d=\"M5.5 22.5h17\" /><path d=\"M8.5 22.5V15\" /><path d=\"M14 22.5V8.5\" /><path d=\"M19.5 22.5V12\" />",
  /* Not in the docs pack. Same 28 grid and 1.6 stroke as the docs glyphs. */
  "grid": "<rect x=\"4.5\" y=\"4.5\" width=\"8\" height=\"8\" rx=\"1.5\" /><rect x=\"15.5\" y=\"4.5\" width=\"8\" height=\"8\" rx=\"1.5\" /><rect x=\"4.5\" y=\"15.5\" width=\"8\" height=\"8\" rx=\"1.5\" /><rect x=\"15.5\" y=\"15.5\" width=\"8\" height=\"8\" rx=\"1.5\" />",
  "open": "<path d=\"M12.5 7.5H8a2 2 0 0 0-2 2v10.5a2 2 0 0 0 2 2h10.5a2 2 0 0 0 2-2V15.5\" /><path d=\"M15.5 6.5H21.5V12.5\" /><path d=\"M13 15 21.5 6.5\" />",
  /* Docs pack has no bullet-list glyph. Same 28 grid and 1.6 stroke. UNVERIFIED, proposed, pending Avinash's confirmation. */
  "bullet-list": "<path d=\"M6 8h.01M11 8h11\" /><path d=\"M6 14h.01M11 14h11\" /><path d=\"M6 20h.01M11 20h11\" />",
} as const;

/** Docs icon ids used by admin chrome and the committed category picker. */
export const docsIconNames = [
  "aadhaar",
  "voter-id",
  "college-id",
  "user",
  "receipt",
  "document",
  "shield",
  "calendar",
  "chevron-down",
  "chevron-left",
  "chevron-right",
  "check",
  "truck",
  "package",
  "combo",
  "shop",
  "tag",
  "log-out",
  "tent",
  "search",
  "close",
  "ai-generate-text",
] as const;

export type LocalIconName = keyof typeof localGlyphs;
export type DocsIconName = (typeof docsIconNames)[number];
export type IconName = LocalIconName | DocsIconName;

export function isLocalIconName(name: IconName): name is LocalIconName {
  return name in localGlyphs;
}
