import type { CatalogAsset } from "./types";

/** Listing photo first, then the PDP photo, then the stored share image. */
export function catalogPhotoUrl(assets: CatalogAsset[], ogImageUrl: string): string {
  const photo = assets.find((asset) => asset.type === "photo");
  return photo?.listingUrl || photo?.url || ogImageUrl || "";
}
