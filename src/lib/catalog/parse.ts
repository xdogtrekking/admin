import type {
  CatalogAsset,
  CategoryDoc,
  DayPrice,
  EditorialSlugDoc,
  ProductDoc,
  PublishStatus,
  TagDoc,
} from "./types";

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function statusOf(value: unknown): PublishStatus {
  return value === "published" ? "published" : "draft";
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
    parentId: typeof data.parentId === "string" ? data.parentId : null,
    path: stringList(data.path),
    sortOrder: numberOr(data.sortOrder, 0),
    status: statusOf(data.status),
    ...(icon ? { icon } : {}),
    searchExportPath: text(data.searchExportPath),
    searchExportUpdatedAt: typeof data.searchExportUpdatedAt === "string" ? data.searchExportUpdatedAt : null,
    updatedAt: text(data.updatedAt),
  };
}

export function tagFromData(id: string, data: Record<string, unknown>): TagDoc {
  const backgroundColor = text(data.backgroundColor);
  const textColor = text(data.textColor);
  return {
    id: text(data.id) || id,
    name: text(data.name),
    pageSlug: text(data.pageSlug),
    status: statusOf(data.status),
    ...(backgroundColor ? { backgroundColor } : {}),
    ...(textColor ? { textColor } : {}),
    updatedAt: text(data.updatedAt),
  };
}

export function slugFromData(id: string, data: Record<string, unknown>): EditorialSlugDoc {
  const discountRaw = data.discount && typeof data.discount === "object" ? (data.discount as Record<string, unknown>) : {};
  const discountType = discountRaw.type === "fixed" ? "fixed" : "percent";
  return {
    id: text(data.id) || id,
    name: text(data.name),
    pageSlug: text(data.pageSlug),
    status: statusOf(data.status),
    discount: {
      type: discountType,
      value: numberOr(discountRaw.value, 0),
    },
    description: text(data.description),
    updatedAt: text(data.updatedAt),
  };
}

function assetsFrom(value: unknown): CatalogAsset[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item, index) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Record<string, unknown>;
    const type = row.type;
    if (type !== "photo" && type !== "videoShort" && type !== "videoLong" && type !== "youtube") return [];
    const url = text(row.url);
    if (!url) return [];
    const alt = text(row.alt);
    return [
      {
        type,
        url,
        ...(alt ? { alt } : {}),
        sortOrder: numberOr(row.sortOrder, index),
      },
    ];
  });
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
  const seoRaw = data.seo && typeof data.seo === "object" ? (data.seo as Record<string, unknown>) : {};
  return {
    id: text(data.id) || id,
    name: text(data.name),
    pageSlug: text(data.pageSlug),
    status: statusOf(data.status),
    buy: typeof data.buy === "boolean" ? data.buy : data.mode === "buy",
    sell: typeof data.sell === "boolean" ? data.sell : data.mode !== "buy",
    brand: text(data.brand),
    categoryIds: stringList(data.categoryIds),
    slugIds: stringList(data.slugIds),
    tagIds: stringList(data.tagIds),
    attributes: [],
    assets: assetsFrom(data.assets),
    daysOverride: Array.isArray(data.daysOverride) ? data.daysOverride.filter((d): d is number => typeof d === "number") : null,
    dayPrices: dayPricesFrom(data.dayPrices),
    sortPrice: numberOr(data.sortPrice, 0),
    seo: {
      description: text(seoRaw.description),
      features: stringList(seoRaw.features),
      whyRent: text(seoRaw.whyRent),
      howToRent: text(seoRaw.howToRent),
      extra: seoRaw.extra && typeof seoRaw.extra === "object" ? (seoRaw.extra as Record<string, unknown>) : {},
    },
    cardImageUrl: text(data.cardImageUrl),
    createdAt: text(data.createdAt),
    updatedAt: text(data.updatedAt),
    publishedAt: typeof data.publishedAt === "string" ? data.publishedAt : null,
  };
}
