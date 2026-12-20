import {
  DEFAULT_CATEGORY_ICON,
  DEFAULT_TAG_BACKGROUND_COLOR,
  DEFAULT_TAG_TEXT_COLOR,
} from "@/lib/catalog";
import type { CatalogListKind } from "./CatalogListHold";

/** Static list chrome. The three lines are the page description above each catalogue list. */
export const catalogListIntro: Record<CatalogListKind, readonly string[]> = {
  products: [
    "This page is the gear list for the shop.",
    "Add a product, then fill in the name, photos, and day prices.",
    "For example, a GoPro.",
  ],
  categories: [
    "Categories group gear on the shop, like Camping.",
    "Add a category, then use Link products to put gear in it.",
    "For example, camping gear.",
  ],
  tags: ["Tags are short labels, like New.", "Add a tag here, then tick it on a product.", "For example, New."],
  combos: [
    "A combo is a pack of 2 or 3 products with one pack price.",
    "Add a combo, pick the products, and set the day prices.",
    "Checkout charges the pack price, not the sum of the items.",
  ],
  collections: [
    "A collection is a shop page for a theme or sale.",
    "Add a collection, then photos and a description.",
    "Tick that collection on each product that belongs on the page.",
  ],
};

export const catalogListAddLabel: Record<CatalogListKind, string> = {
  products: "Add product",
  categories: "Add category",
  tags: "Add tag",
  combos: "Add combo",
  collections: "Add Collections",
};

export function catalogListNote(kind: CatalogListKind): string {
  if (kind === "products") return "Draft and published products. Show deleted is off until you turn it on.";
  if (kind === "categories") return `Default icon in code: ${DEFAULT_CATEGORY_ICON}`;
  if (kind === "tags") return `Defaults in code: bg ${DEFAULT_TAG_BACKGROUND_COLOR}, text ${DEFAULT_TAG_TEXT_COLOR}`;
  if (kind === "combos") return "Packs of 2 or 3 products. Show deleted is off until you turn it on.";
  return "Theme and sale pages.";
}
