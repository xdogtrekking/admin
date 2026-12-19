import type { AssetType, CatalogAsset } from "./types";
import {
  catalogImageExtension,
  isHttpsUrl,
  LISTING_PHOTO_MIME,
  listingPhotoFromFile,
  productListingPath,
  productPdpPath,
  productSharePath,
  sharePhotoFromBlob,
  shareUrlBesidePhoto,
} from "./images";
import { catalogUploadError, uploadCatalogFile } from "./upload";

export type ProductAssetDraft = {
  key: string;
  type: AssetType;
  url: string;
  listingUrl: string;
  shareUrl?: string;
  photoFile: File | null;
  listingBlob: Blob | null;
  shareBlob?: Blob | null;
};

export async function prepareProductMedia(input: {
  productId: string;
  assets: ProductAssetDraft[];
}): Promise<CatalogAsset[]> {
  const assets: CatalogAsset[] = [];

  for (const asset of input.assets) {
    if (asset.type === "photo") {
      let url = asset.url.trim();
      let listingUrl = asset.listingUrl.trim();
      let shareUrl = (asset.shareUrl ?? "").trim();
      if (asset.photoFile) {
        try {
          const listingBlob = asset.listingBlob ?? (await listingPhotoFromFile(asset.photoFile));
          const shareBlob = asset.shareBlob ?? (await sharePhotoFromBlob(asset.photoFile));
          const ext = catalogImageExtension(asset.photoFile);
          const contentType = asset.photoFile.type || "image/jpeg";
          listingUrl = await uploadCatalogFile(
            productListingPath(input.productId, asset.key),
            listingBlob,
            LISTING_PHOTO_MIME,
          );
          url = await uploadCatalogFile(productPdpPath(input.productId, asset.key, ext), asset.photoFile, contentType);
          shareUrl = await uploadCatalogFile(productSharePath(input.productId, asset.key), shareBlob, LISTING_PHOTO_MIME);
        } catch (error) {
          throw new Error(catalogUploadError(error));
        }
      } else if (isHttpsUrl(url) && !shareUrlBesidePhoto(url, shareUrl)) {
        try {
          const response = await fetch(url);
          if (!response.ok) throw new Error("Could not read the product photo.");
          const shareBlob = asset.shareBlob ?? (await sharePhotoFromBlob(await response.blob()));
          shareUrl = await uploadCatalogFile(productSharePath(input.productId, asset.key), shareBlob, LISTING_PHOTO_MIME);
        } catch (error) {
          throw new Error(catalogUploadError(error));
        }
      }
      if (!url && !listingUrl && !asset.photoFile) continue;
      if (!isHttpsUrl(url)) {
        throw new Error("Each photo needs an HTTPS full-size PDP URL.");
      }
      if (!isHttpsUrl(listingUrl)) {
        throw new Error("Each photo needs an HTTPS 400×400 listing URL.");
      }
      if (!isHttpsUrl(shareUrl)) {
        throw new Error("Each photo needs an HTTPS share URL.");
      }
      assets.push({ type: "photo", url, listingUrl, shareUrl });
      continue;
    }

    const url = asset.url.trim();
    if (!url) continue;
    if (!isHttpsUrl(url)) {
      throw new Error("Each video or YouTube row needs an HTTPS URL.");
    }
    assets.push({ type: asset.type, url });
  }

  return assets;
}

/** Draft rows that prepare keeps, in the same order as the returned assets. */
export function keptAssetDrafts(assets: ProductAssetDraft[]): ProductAssetDraft[] {
  return assets.filter((asset) => {
    if (asset.type === "photo") return Boolean(asset.url.trim() || asset.listingUrl.trim() || asset.photoFile);
    return Boolean(asset.url.trim());
  });
}
