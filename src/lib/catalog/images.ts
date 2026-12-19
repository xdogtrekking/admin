/** Listing photos are stored at this square edge. Matches docs schema and profile photos. */
export const LISTING_PHOTO_SIZE = 400;

/** JPEG quality after the 400×400 listing resize. Same as website profile photos. */
export const LISTING_PHOTO_QUALITY = 0.85;

export const LISTING_PHOTO_MIME = "image/jpeg";

const imageMime = /^image\/(jpeg|png|webp|gif)$/i;

export function isHttpsUrl(value: string): boolean {
  return /^https:\/\//i.test(value.trim());
}

export function isCatalogImageFile(file: File): boolean {
  return imageMime.test(file.type) || /\.(jpe?g|png|webp|gif)$/i.test(file.name);
}

export function catalogImageExtension(file: File): string {
  const type = file.type.toLowerCase();
  if (type === "image/png" || file.name.toLowerCase().endsWith(".png")) return "png";
  if (type === "image/webp" || file.name.toLowerCase().endsWith(".webp")) return "webp";
  if (type === "image/gif" || file.name.toLowerCase().endsWith(".gif")) return "gif";
  return "jpg";
}

export function productListingPath(productId: string, assetKey: string): string {
  return `products/${productId}/assets/${assetKey}/listing.jpg`;
}

export function productPdpPath(productId: string, assetKey: string, ext: string): string {
  return `products/${productId}/assets/${assetKey}/pdp.${ext}`;
}

export function productOgPath(productId: string, ext: string): string {
  return `products/${productId}/og.${ext}`;
}

export function bundleListingPath(bundleId: string, assetKey: string): string {
  return `bundles/${bundleId}/assets/${assetKey}/listing.jpg`;
}

export function bundlePdpPath(bundleId: string, assetKey: string, ext: string): string {
  return `bundles/${bundleId}/assets/${assetKey}/pdp.${ext}`;
}

export function loadImageFile(file: File): Promise<{ image: HTMLImageElement; objectUrl: string }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => resolve({ image, objectUrl });
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not open that image."));
    };
    image.src = objectUrl;
  });
}

/**
 * Centre-crop to a square, then resize to 400×400 JPEG for listing cards.
 * Product cards are 1:1. PDP and OG files keep the uploaded pixels.
 */
export async function listingPhotoFromFile(file: File): Promise<Blob> {
  const { image, objectUrl } = await loadImageFile(file);
  try {
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    if (side <= 0) throw new Error("That image has no pixels.");
    const sx = Math.floor((image.naturalWidth - side) / 2);
    const sy = Math.floor((image.naturalHeight - side) / 2);
    const canvas = document.createElement("canvas");
    canvas.width = LISTING_PHOTO_SIZE;
    canvas.height = LISTING_PHOTO_SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not prepare the listing photo.");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, sx, sy, side, side, 0, 0, LISTING_PHOTO_SIZE, LISTING_PHOTO_SIZE);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (next) => {
          if (next) resolve(next);
          else reject(new Error("Could not save the listing photo."));
        },
        LISTING_PHOTO_MIME,
        LISTING_PHOTO_QUALITY,
      );
    });
    return blob;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
