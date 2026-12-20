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

/** Compressed share JPEG, stored beside the full-size PDP file. */
export function productSharePath(productId: string, assetKey: string): string {
  return `products/${productId}/assets/${assetKey}/share.jpg`;
}

/** Share JPEG stays at most this many bytes. */
export const SHARE_PHOTO_MAX_BYTES = 500 * 1024;

/** Long edge of the share JPEG. Aspect ratio stays, and the photo is not cropped. */
export const SHARE_PHOTO_MAX_EDGE = 1200;

/** Share JPEG stays at least this wide when the source is at least this wide. */
export const SHARE_PHOTO_MIN_WIDTH = 300;

/** First JPEG quality for the share copy. Quality steps down until the file is under the size cap. */
export const SHARE_PHOTO_QUALITY_START = 0.82;

const SHARE_PHOTO_QUALITY_STEP = 0.05;
const SHARE_PHOTO_QUALITY_FLOOR = 0.4;

export function comboListingPath(comboId: string, assetKey: string): string {
  return `combos/${comboId}/assets/${assetKey}/listing.jpg`;
}

export function comboPdpPath(comboId: string, assetKey: string, ext: string): string {
  return `combos/${comboId}/assets/${assetKey}/pdp.${ext}`;
}

export function collectionListingPath(collectionId: string, assetKey: string): string {
  return `collections/${collectionId}/assets/${assetKey}/listing.jpg`;
}

export function collectionPdpPath(collectionId: string, assetKey: string, ext: string): string {
  return `collections/${collectionId}/assets/${assetKey}/pdp.${ext}`;
}

export function loadImageFile(file: Blob): Promise<{ image: HTMLImageElement; objectUrl: string }> {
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

function sharePhotoSize(width: number, height: number): { width: number; height: number } {
  let nextWidth = width;
  let nextHeight = height;
  const longEdge = Math.max(nextWidth, nextHeight);
  if (longEdge > SHARE_PHOTO_MAX_EDGE) {
    const scale = SHARE_PHOTO_MAX_EDGE / longEdge;
    nextWidth = Math.max(1, Math.round(nextWidth * scale));
    nextHeight = Math.max(1, Math.round(nextHeight * scale));
  }
  if (nextWidth < SHARE_PHOTO_MIN_WIDTH && width >= SHARE_PHOTO_MIN_WIDTH) {
    const scale = SHARE_PHOTO_MIN_WIDTH / nextWidth;
    nextWidth = SHARE_PHOTO_MIN_WIDTH;
    nextHeight = Math.max(1, Math.round(nextHeight * scale));
  }
  return { width: nextWidth, height: nextHeight };
}

function encodeJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (next) => {
        if (next) resolve(next);
        else reject(new Error("Could not save the share photo."));
      },
      LISTING_PHOTO_MIME,
      quality,
    );
  });
}

/**
 * Share copy of a product photo. JPEG, long edge at most 1200 px, at least 300 px wide
 * when the source allows it, aspect ratio kept, no crop. Quality starts at 0.82 and
 * steps down until the file is at most 500 KB.
 */
export async function sharePhotoFromBlob(file: Blob): Promise<Blob> {
  const { image, objectUrl } = await loadImageFile(file);
  try {
    if (image.naturalWidth <= 0 || image.naturalHeight <= 0) throw new Error("That image has no pixels.");
    let size = sharePhotoSize(image.naturalWidth, image.naturalHeight);
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not prepare the share photo.");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    for (let attempt = 0; attempt < 12; attempt += 1) {
      canvas.width = size.width;
      canvas.height = size.height;
      ctx.drawImage(image, 0, 0, size.width, size.height);
      let quality = SHARE_PHOTO_QUALITY_START;
      while (quality >= SHARE_PHOTO_QUALITY_FLOOR - 0.001) {
        const blob = await encodeJpeg(canvas, quality);
        if (blob.size <= SHARE_PHOTO_MAX_BYTES) return blob;
        quality = Math.round((quality - SHARE_PHOTO_QUALITY_STEP) * 100) / 100;
      }
      const nextLong = Math.max(1, Math.round(Math.max(size.width, size.height) * 0.9));
      if (nextLong >= Math.max(size.width, size.height)) break;
      const scale = nextLong / Math.max(size.width, size.height);
      const shrunk = {
        width: Math.max(1, Math.round(size.width * scale)),
        height: Math.max(1, Math.round(size.height * scale)),
      };
      if (shrunk.width < SHARE_PHOTO_MIN_WIDTH && image.naturalWidth >= SHARE_PHOTO_MIN_WIDTH) break;
      size = shrunk;
    }
    throw new Error("Could not make a share photo under 500 KB.");
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/** Object path inside a Firebase Storage download URL, or empty when the URL is not one. */
export function storageObjectPath(url: string): string {
  const marker = "/o/";
  const at = url.indexOf(marker);
  if (at < 0) return "";
  const encoded = url.slice(at + marker.length).split("?")[0] ?? "";
  try {
    return decodeURIComponent(encoded);
  } catch {
    return "";
  }
}

/** True when this URL is the share.jpg stored beside that photo's PDP file. */
export function shareUrlBesidePhoto(photoUrl: string, candidate: string): boolean {
  const photoPath = storageObjectPath(photoUrl);
  const sharePath = storageObjectPath(candidate);
  if (!photoPath || !sharePath.endsWith("/share.jpg")) return false;
  const folder = photoPath.slice(0, photoPath.lastIndexOf("/"));
  return folder.length > 0 && sharePath === `${folder}/share.jpg`;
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
