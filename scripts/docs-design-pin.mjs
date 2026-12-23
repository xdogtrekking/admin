/**
 * Pinned docs commit for design/common.css.
 * Re-pin intentionally when adopting a newer docs design commit.
 * @see https://github.com/xdogtrekking/docs/blob/main/design/README.md
 */
export const DOCS_REPO = "xdogtrekking/docs";
export const DOCS_COMMIT = "695e7e8530f8964818bb25b8701122b489cdd87b";
export const DOCS_COMMON_CSS_PATH = "design/common.css";
export const LOCAL_COMMON_CSS = "src/styles/xdog-common.css";

/** Icon pack commit. Separate from the design CSS pin. */
export const DOCS_ICONS_COMMIT = "b6891d3dd1548418b7127b273ac3f1a895f1d112";
export const DOCS_ICONS_PATH = "icons";
export const LOCAL_CATEGORY_ICONS = "src/lib/catalog/categoryIcons.generated.ts";
export const CATEGORY_ICON_COUNT = 195;

/**
 * AI icons landed after the category pack pin. The generate control uses this
 * commit. Category picker ids stay on DOCS_ICONS_COMMIT.
 */
export const DOCS_AI_ICONS_COMMIT = "71f845d39fc748c044cfeab427efe24c3f30c496";
export const GENERATE_DESCRIPTION_ICON = "ai-generate-text";
