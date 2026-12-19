import { categoryIconGlyphs } from "@/lib/catalog/categoryIcons.generated";
import { categoryIcon } from "@/lib/catalog/defaults";

/** Draws one docs category icon. The pack is stroke 1.6 on a 28 grid. */
export function CategoryIcon({ name, size = 16 }: { name: string; size?: number }) {
  const id = categoryIcon(name);
  const glyph = categoryIconGlyphs[id];
  return (
    <svg
      width={size}
      height={size}
      viewBox={glyph.viewBox}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      dangerouslySetInnerHTML={{ __html: glyph.body }}
    />
  );
}
