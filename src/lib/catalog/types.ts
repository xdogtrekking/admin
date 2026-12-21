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

/** PDP copy stored on products, combos, and collections. */
export type CatalogSeo = {
  description: string;
  features: string[];
  whyRent: string;
  howToRent: string;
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
  /** Empty when the product has no tag. Firestore omits the field when empty. */
  tagId: string;
  attributes: { name: string; values: string[] }[];
  assets: CatalogAsset[];
  /** Staff-chosen share image. Empty when none is selected. */
  ogImageUrl: string;
  dayPrices: DayPrice[];
  /** Null when create/edit left buy price empty, or the record has not stored one. */
  buyPrice: BuyPrice | null;
  sortPrice: number;
  /** INR integer stored beside the price rows. Null on a record that has not stored an amount yet. */
  securityDeposit: number | null;
  /** GST percent 0–100. Null when create/edit left GST empty. */
  gst: number | null;
  seo: CatalogSeo;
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
  /** Optional landing-section heading. Omitted when empty. */
  sectionTitle?: string;
  backgroundColor?: string;
  textColor?: string;
  /** Integer display order. Lower first. Omitted on older documents; those sort last. */
  sortOrder?: number;
  updatedAt: string;
};

export type CollectionDoc = {
  id: string;
  name: string;
  pageSlug: string;
  status: PublishStatus;
  assets: CatalogAsset[];
  /** Share preview image chosen by staff. Same field name as products. */
  ogImageUrl: string;
  seo: CatalogSeo;
  updatedAt: string;
};

export type ComboDoc = {
  id: string;
  name: string;
  pageSlug: string;
  status: ProductStatus;
  buy: boolean;
  rent: boolean;
  brand: string;
  categoryIds: string[];
  collectionIds: string[];
  productIds: string[];
  /** Empty when the combo has no tag. Firestore omits the field when empty. */
  tagId: string;
  attributes: { name: string; values: string[] }[];
  assets: CatalogAsset[];
  /** Share preview image chosen by staff. Same field name as products. */
  ogImageUrl: string;
  seo: CatalogSeo;
  dayPrices: DayPrice[];
  /** Null when create/edit left buy price empty, or the record has not stored one. */
  buyPrice: BuyPrice | null;
  sortPrice: number;
  /** INR integer stored beside the price rows. Null on a record that has not stored an amount yet. Not derived from members. */
  securityDeposit: number | null;
  /** GST percent 0–100. Null when create/edit left GST empty. Not derived from members. */
  gst: number | null;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
};
