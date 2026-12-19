import type { CatalogAsset } from "./types";
import {
  comboListingPath,
  comboPdpPath,
  catalogImageExtension,
  isHttpsUrl,
  LISTING_PHOTO_MIME,
  listingPhotoFromFile,
} from "./images";
import type { ProductAssetDraft } from "./prepareProductMedia";
import { catalogUploadError, uploadCatalogFile } from "./upload";

/** Combo photos use the same two-tier listing + PDP files as products. Share preview is chosen separately and stored as ogImageUrl. */
export async function prepareComboMedia(input: {
  comboId: string;
  assets: ProductAssetDraft[];
}): Promise<CatalogAsset[]> {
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
            comboListingPath(input.comboId, asset.key),
            listingBlob,
            LISTING_PHOTO_MIME,
          );
          url = await uploadCatalogFile(comboPdpPath(input.comboId, asset.key, ext), asset.photoFile, contentType);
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

  return assets;
}
