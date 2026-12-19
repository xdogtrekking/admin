const ALLOWED_TAGS = new Set(["h1", "h2", "h3", "p", "ul", "ol", "li", "strong", "em", "br"]);
const DROP_TAGS = new Set(["script", "style", "noscript", "iframe", "object", "embed", "link", "meta", "svg"]);
const TAG_RENAME: Record<string, string> = { b: "strong", i: "em", div: "p" };

function looksLikeHtml(value: string): boolean {
  return /<\/?[a-zA-Z][^>]*>/.test(value);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Plain stored descriptions become paragraphs so the editor can show them. */
export function plainTextToDescriptionHtml(value: string): string {
  const blocks = value.replace(/\r\n/g, "\n").split(/\n{2,}/);
  return blocks
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

function clean(node: ParentNode) {
  for (const child of [...node.childNodes]) {
    if (child.nodeType === Node.COMMENT_NODE) {
      child.remove();
      continue;
    }
    if (child.nodeType !== Node.ELEMENT_NODE) continue;
    const element = child as HTMLElement;
    const original = element.tagName.toLowerCase();
    if (DROP_TAGS.has(original)) {
      element.remove();
      continue;
    }
    clean(element);
    const tag = TAG_RENAME[original] ?? original;
    if (!ALLOWED_TAGS.has(tag)) {
      while (element.firstChild) node.insertBefore(element.firstChild, element);
      element.remove();
      continue;
    }
    if (tag !== original) {
      const replacement = element.ownerDocument.createElement(tag);
      while (element.firstChild) replacement.appendChild(element.firstChild);
      element.replaceWith(replacement);
      continue;
    }
    for (const attribute of [...element.attributes]) element.removeAttribute(attribute.name);
  }
}

/** Keep only the allowed description tags. Attributes and other markup are removed. */
export function sanitizeDescriptionHtml(html: string): string {
  const doc = new DOMParser().parseFromString(`<div id="root">${html}</div>`, "text/html");
  const root = doc.getElementById("root");
  if (!root) return "";
  clean(root);
  const cleaned = root.innerHTML.trim();
  if (!cleaned || cleaned === "<br>" || cleaned === "<p></p>" || cleaned === "<p><br></p>") return "";
  return cleaned;
}

/** Stored seo.description, plain or HTML, ready for the editor or for save. */
export function descriptionHtmlFromStored(raw: string): string {
  const value = raw.trim();
  if (!value) return "";
  if (!looksLikeHtml(value)) return sanitizeDescriptionHtml(plainTextToDescriptionHtml(value));
  return sanitizeDescriptionHtml(value);
}
