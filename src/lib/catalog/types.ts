export type PublishStatus = "draft" | "published" | "deleted";

/** Same three values on products, combos, categories, tags, and collections. */
export type ProductStatus = PublishStatus;

export type AssetType = "photo" | "videoShort" | "videoLong" | "youtube";

export type CatalogAsset = {
  type: AssetType;
  /** Full-size PDP photo, or the single URL for video and YouTube rows. */
  url: string;
  /** 400×400 listing photo. Required on `photo` rows; omitted on video and YouTube. */
  listingUrl?: string;
  /** Compressed share JPEG beside the PDP file. Used for ogImageUrl when this photo is the share image. */
  shareUrl?: string;
};

export type DayPrice = {
  days: number;
  price: number;
  discountedPrice?: number;
};

/** Buy price, same conventions as a dayPrices row without days. */
export type BuyPrice = {
  price: number;
  discountedPrice?: number;
};

export type ProductDoc = {
  id: string;
  name: string;
  pageSlug: string;
  status: ProductStatus;
  buy: boolean;
  rent: boolean;
  brand: string;
  categoryIds: string[];
  collectionIds: string[];
  tagIds: string[];
  attributes: { name: string; values: string[] }[];
  assets: CatalogAsset[];
  /** Staff-chosen share image. Empty when none is selected. */
  ogImageUrl: string;
  dayPrices: DayPrice[];
  /** Null on a record that has not stored a buy price yet. Create and edit require buyPrice.price. */
  buyPrice: BuyPrice | null;
  sortPrice: number;
  /** INR integer stored beside the price rows. Null on a record that has not stored an amount yet. */
  securityDeposit: number | null;
  seo: {
    description: string;
    features: string[];
    whyRent: string;
    howToRent: string;
  };
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
};

export type CategoryDoc = {
  id: string;
  name: string;
  pageSlug: string;
  status: PublishStatus;
  icon?: string;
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

export type CollectionDiscount = {
  type: "percent" | "fixed";
  value: number;
};

export type CollectionDoc = {
  id: string;
  name: string;
  pageSlug: string;
  status: PublishStatus;
  discount: CollectionDiscount;
  /** Share preview image chosen by staff. Same field name as products. */
  ogImageUrl: string;
  updatedAt: string;
};

export type ComboDoc = {
  id: string;
  name: string;
  pageSlug: string;
  status: ProductStatus;
  productIds: string[];
  tagIds: string[];
  assets: CatalogAsset[];
  /** Share preview image chosen by staff. Same field name as products. */
  ogImageUrl: string;
  dayPrices: DayPrice[];
  sortPrice: number;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
};
