import type { AssetType, CatalogAsset } from "./types";
import {
  catalogImageExtension,
  isHttpsUrl,
  LISTING_PHOTO_MIME,
  listingPhotoFromFile,
  productListingPath,
  productOgPath,
  productPdpPath,
} from "./images";
import { catalogUploadError, uploadCatalogFile } from "./upload";

export type ProductAssetDraft = {
  key: string;
  type: AssetType;
  url: string;
  listingUrl: string;
  photoFile: File | null;
  listingBlob: Blob | null;
};

export async function prepareProductMedia(input: {
  productId: string;
  assets: ProductAssetDraft[];
  ogImageUrl: string;
  ogFile: File | null;
}): Promise<{ assets: CatalogAsset[]; ogImageUrl: string }> {
  const assets: CatalogAsset[] = [];

  for (const asset of input.assets) {
    if (asset.type === "photo") {
      let url = asset.url.trim();
      let listingUrl = asset.listingUrl.trim();
      if (asset.photoFile) {
        try {
          const listingBlob = asset.listingBlob ?? (await listingPhotoFromFile(asset.photoFile));
          const ext = catalogImageExtension(asset.photoFile);
          const contentType = asset.photoFile.type || "image/jpeg";
          listingUrl = await uploadCatalogFile(
            productListingPath(input.productId, asset.key),
            listingBlob,
            LISTING_PHOTO_MIME,
          );
          url = await uploadCatalogFile(productPdpPath(input.productId, asset.key, ext), asset.photoFile, contentType);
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
      assets.push({ type: "photo", url, listingUrl });
      continue;
    }

    const url = asset.url.trim();
    if (!url) continue;
    if (!isHttpsUrl(url)) {
      throw new Error("Each video or YouTube row needs an HTTPS URL.");
    }
    assets.push({ type: asset.type, url });
  }

  let ogImageUrl = input.ogImageUrl.trim();
  if (input.ogFile) {
    try {
      const ext = catalogImageExtension(input.ogFile);
      const contentType = input.ogFile.type || "image/jpeg";
      ogImageUrl = await uploadCatalogFile(productOgPath(input.productId, ext), input.ogFile, contentType);
    } catch (error) {
      throw new Error(catalogUploadError(error));
    }
  }
  if (!isHttpsUrl(ogImageUrl)) {
    throw new Error("Open Graph preview image is required. Use an HTTPS URL or upload a file.");
  }

  return { assets, ogImageUrl };
}
