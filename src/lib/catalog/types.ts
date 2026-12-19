export type PublishStatus = "draft" | "published";

export type AssetType = "photo" | "videoShort" | "videoLong" | "youtube";

export type CatalogAsset = {
  type: AssetType;
  url: string;
  alt?: string;
  sortOrder: number;
};

export type DayPrice = {
  days: number;
  price: number;
  discountedPrice?: number;
};

export type ProductDoc = {
  id: string;
  name: string;
  pageSlug: string;
  status: PublishStatus;
  sku: string;
  mode: "rent" | "buy";
  brand: string;
  categoryIds: string[];
  slugIds: string[];
  tagIds: string[];
  attributes: { name: string; values: string[] }[];
  assets: CatalogAsset[];
  daysOverride: number[] | null;
  dayPrices: DayPrice[];
  sortPrice: number;
  seo: {
    description: string;
    features: string[];
    whyRent: string;
    howToRent: string;
    extra: Record<string, unknown>;
  };
  aliases: string[];
  cardImageUrl: string;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
};

export type CategoryDoc = {
  id: string;
  name: string;
  pageSlug: string;
  parentId: string | null;
  path: string[];
  sortOrder: number;
  status: PublishStatus;
  icon?: string;
  searchExportPath: string;
  searchExportUpdatedAt: string | null;
  updatedAt: string;
};

export type TagDoc = {
  id: string;
  name: string;
  pageSlug: string;
  status: PublishStatus;
  backgroundColor?: string;
  textColor?: string;
  updatedAt: string;
};

export type SlugDiscount = {
  type: "percent" | "fixed";
  value: number;
};

export type EditorialSlugDoc = {
  id: string;
  name: string;
  pageSlug: string;
  status: PublishStatus;
  discount: SlugDiscount;
  description: string;
  updatedAt: string;
};
