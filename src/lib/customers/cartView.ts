import { doc, getDoc } from "firebase/firestore";
import { comboFromData, productFromData, storefrontComboUrl, storefrontProductUrl, type CatalogAsset } from "@/lib/catalog";
import { getFirebaseFirestore, storageDownloadUrl } from "@/lib/firebase";

/** Live storefront. Custom domain still serves the previous site, so product pages are on Pages. */
const STOREFRONT_ORIGIN = "https://xdogtrekking.github.io/website";

export type CartLineView = {
  docId: string;
  id: string;
  customerId: string;
  productId: string;
  comboId: string;
  quantity: number | null;
  size: string;
  collectionId: string;
  updatedAt: string;
  name: string;
  image: string;
  collectionName: string;
  pageUrl: string;
};

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function uniqueIds(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))];
}

/** Listing photo first, then the PDP photo, then the stored share image. */
export function catalogPhotoUrl(assets: CatalogAsset[], ogImageUrl: string): string {
  const photo = assets.find((asset) => asset.type === "photo");
  return photo?.listingUrl || photo?.url || ogImageUrl || "";
}

async function readRecord(collectionName: string, id: string): Promise<Record<string, unknown> | null> {
  try {
    const snap = await getDoc(doc(getFirebaseFirestore(), collectionName, id));
    return snap.exists() ? (snap.data() as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function storefrontPageUrl(productSlug: string, comboSlug: string): string {
  const path = productSlug ? storefrontProductUrl(productSlug) : comboSlug ? storefrontComboUrl(comboSlug) : "";
  if (!path) return "";
  return `${STOREFRONT_ORIGIN}${path.endsWith("/") ? path : `${path}/`}`;
}

async function displayImage(stored: string): Promise<string> {
  if (!stored) return "";
  try {
    return await storageDownloadUrl(stored);
  } catch {
    return /^https?:\/\//i.test(stored) ? stored : "";
  }
}

/** Catalogue names and photos for lines already read from the cart. Does not write. */
export async function presentCartLines(
  lines: Omit<CartLineView, "name" | "image" | "collectionName" | "pageUrl">[],
): Promise<CartLineView[]> {
  const productIds = uniqueIds(lines.map((line) => line.productId));
  const comboIds = uniqueIds(lines.map((line) => line.comboId));
  const collectionIds = uniqueIds(lines.map((line) => line.collectionId));

  const [products, combos, collections] = await Promise.all([
    Promise.all(productIds.map(async (id) => [id, await readRecord("products", id)] as const)),
    Promise.all(comboIds.map(async (id) => [id, await readRecord("combos", id)] as const)),
    Promise.all(collectionIds.map(async (id) => [id, await readRecord("collections", id)] as const)),
  ]);

  const productById = new Map(products);
  const comboById = new Map(combos);
  const collectionById = new Map(collections);

  return Promise.all(
    lines.map(async (line) => {
      const productData = line.productId ? productById.get(line.productId) : null;
      const comboData = line.comboId ? comboById.get(line.comboId) : null;
      const product = productData ? productFromData(line.productId, productData) : null;
      const combo = comboData ? comboFromData(line.comboId, comboData) : null;
      const name = product?.name || combo?.name || line.productId || line.comboId || line.id;
      const stored = product
        ? catalogPhotoUrl(product.assets, product.ogImageUrl)
        : combo
          ? catalogPhotoUrl(combo.assets, combo.ogImageUrl)
          : "";
      const collectionData = line.collectionId ? collectionById.get(line.collectionId) : null;
      const collectionName = collectionData ? text(collectionData.name) || line.collectionId : line.collectionId;
      return {
        ...line,
        name,
        image: await displayImage(stored),
        collectionName,
        pageUrl: storefrontPageUrl(product?.pageSlug ?? "", combo?.pageSlug ?? ""),
      };
    }),
  );
}
