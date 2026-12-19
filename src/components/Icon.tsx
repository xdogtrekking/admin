import { categoryIconGlyphs } from "@/lib/catalog/categoryIcons.generated";
import { isLocalIconName, localGlyphs, type DocsIconName, type IconName } from "./icons";

export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  const glyph = isLocalIconName(name)
    ? { viewBox: "0 0 28 28", body: localGlyphs[name] }
    : categoryIconGlyphs[name as DocsIconName];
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
