import type {
  ComboDoc,
  CatalogAsset,
  CatalogSeo,
  CategoryDoc,
  BuyPrice,
  DayPrice,
  CollectionDoc,
  ProductDoc,
  ProductStatus,
  PublishStatus,
  TagDoc,
} from "./types";

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function statusOf(value: unknown): PublishStatus {
  if (value === "published" || value === "deleted") return value;
  return "draft";
}

function productStatusOf(value: unknown): ProductStatus {
  return statusOf(value);
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.length > 0);
}

function numberOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function categoryFromData(id: string, data: Record<string, unknown>): CategoryDoc {
  const icon = text(data.icon);
  return {
    id: text(data.id) || id,
    name: text(data.name),
    pageSlug: text(data.pageSlug),
    status: statusOf(data.status),
    ...(icon ? { icon } : {}),
    searchExportUpdatedAt: typeof data.searchExportUpdatedAt === "string" ? data.searchExportUpdatedAt : null,
    updatedAt: text(data.updatedAt),
  };
}

export function tagFromData(id: string, data: Record<string, unknown>): TagDoc {
  const backgroundColor = text(data.backgroundColor);
  const textColor = text(data.textColor);
  const sectionTitle = text(data.sectionTitle);
  const sortOrder = data.sortOrder;
  return {
    id: text(data.id) || id,
    name: text(data.name),
    pageSlug: text(data.pageSlug),
    status: statusOf(data.status),
    ...(sectionTitle ? { sectionTitle } : {}),
    ...(backgroundColor ? { backgroundColor } : {}),
    ...(textColor ? { textColor } : {}),
    ...(typeof sortOrder === "number" && Number.isInteger(sortOrder) ? { sortOrder } : {}),
    updatedAt: text(data.updatedAt),
  };
}

function seoFrom(data: Record<string, unknown>): CatalogSeo {
  const seoRaw = data.seo && typeof data.seo === "object" ? (data.seo as Record<string, unknown>) : {};
  return {
    description: text(seoRaw.description),
    features: stringList(seoRaw.features),
    whyRent: text(seoRaw.whyRent),
    howToRent: text(seoRaw.howToRent),
  };
}

export function collectionFromData(id: string, data: Record<string, unknown>): CollectionDoc {
  return {
    id: text(data.id) || id,
    name: text(data.name),
    pageSlug: text(data.pageSlug),
    status: statusOf(data.status),
    assets: assetsFrom(data.assets),
    ogImageUrl: text(data.ogImageUrl),
    seo: seoFrom(data),
    updatedAt: text(data.updatedAt),
  };
}

function assetsFrom(value: unknown): CatalogAsset[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): CatalogAsset[] => {
    if (!item || typeof item !== "object") return [];
    const row = item as Record<string, unknown>;
    const type = row.type;
    if (type !== "photo" && type !== "videoShort" && type !== "videoLong" && type !== "youtube") return [];
    const url = text(row.url);
    if (!url) return [];
    if (type === "photo") {
      const listingUrl = text(row.listingUrl);
      const shareUrl = text(row.shareUrl);
      return [{ type, url, ...(listingUrl ? { listingUrl } : {}), ...(shareUrl ? { shareUrl } : {}) }];
    }
    return [{ type, url }];
  });
}

function securityDepositFrom(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) return value;
  return null;
}

function gstFrom(value: unknown): number | null {
  if (typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 100) return value;
  return null;
}

function buyPriceFrom(value: unknown): BuyPrice | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const price = row.price;
  if (typeof price !== "number" || !Number.isFinite(price) || price < 0) return null;
  const buyPrice: BuyPrice = { price };
  const discounted = row.discountedPrice;
  if (typeof discounted === "number" && Number.isFinite(discounted)) {
    buyPrice.discountedPrice = discounted;
  }
  return buyPrice;
}

function dayPricesFrom(value: unknown): DayPrice[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Record<string, unknown>;
    const days = numberOr(row.days, 0);
    const price = numberOr(row.price, 0);
    if (days <= 0 || price < 0) return [];
    const discounted = row.discountedPrice;
    if (typeof discounted === "number" && Number.isFinite(discounted)) {
      return [{ days, price, discountedPrice: discounted }];
    }
    return [{ days, price }];
  });
}

export function productFromData(id: string, data: Record<string, unknown>): ProductDoc {
  return {
    id: text(data.id) || id,
    name: text(data.name),
    pageSlug: text(data.pageSlug),
    status: productStatusOf(data.status),
    buy: typeof data.buy === "boolean" ? data.buy : data.mode === "buy",
    rent:
      typeof data.rent === "boolean"
        ? data.rent
        : typeof data.sell === "boolean"
          ? data.sell
          : data.mode !== "buy",
    brand: text(data.brand),
    categoryIds: stringList(data.categoryIds),
    collectionIds: stringList(data.collectionIds),
    tagId: text(data.tagId),
    attributes: [],
    assets: assetsFrom(data.assets),
    ogImageUrl: text(data.ogImageUrl),
    dayPrices: dayPricesFrom(data.dayPrices),
    buyPrice: buyPriceFrom(data.buyPrice),
    sortPrice: numberOr(data.sortPrice, 0),
    securityDeposit: securityDepositFrom(data.securityDeposit),
    gst: gstFrom(data.gst),
    seo: seoFrom(data),
    createdAt: text(data.createdAt),
    updatedAt: text(data.updatedAt),
    publishedAt: typeof data.publishedAt === "string" ? data.publishedAt : null,
  };
}

export function comboFromData(id: string, data: Record<string, unknown>): ComboDoc {
  return {
    id: text(data.id) || id,
    name: text(data.name),
    pageSlug: text(data.pageSlug),
    status: productStatusOf(data.status),
    buy: typeof data.buy === "boolean" ? data.buy : data.mode === "buy",
    rent:
      typeof data.rent === "boolean"
        ? data.rent
        : typeof data.sell === "boolean"
          ? data.sell
          : data.mode !== "buy",
    brand: text(data.brand),
    categoryIds: stringList(data.categoryIds),
    collectionIds: stringList(data.collectionIds),
    productIds: stringList(data.productIds),
    tagId: text(data.tagId),
    attributes: [],
    assets: assetsFrom(data.assets),
    ogImageUrl: text(data.ogImageUrl),
    seo: seoFrom(data),
    dayPrices: dayPricesFrom(data.dayPrices),
    buyPrice: buyPriceFrom(data.buyPrice),
    sortPrice: numberOr(data.sortPrice, 0),
    securityDeposit: securityDepositFrom(data.securityDeposit),
    gst: gstFrom(data.gst),
    createdAt: text(data.createdAt),
    updatedAt: text(data.updatedAt),
    publishedAt: typeof data.publishedAt === "string" ? data.publishedAt : null,
  };
}
