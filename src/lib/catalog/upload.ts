import { deleteObject, getDownloadURL, listAll, ref, uploadBytes } from "firebase/storage";
import { getFirebaseStorage } from "@/lib/firebase";

/** Listing, share, and PDP files are content-addressed by asset key. Cache them for a year. */
const CATALOG_CACHE_CONTROL = "public, max-age=31536000, immutable";

/** Upload a catalogue object and return its HTTPS download URL. */
export async function uploadCatalogFile(path: string, data: Blob, contentType: string): Promise<string> {
  const object = ref(getFirebaseStorage(), path);
  await uploadBytes(object, data, { contentType, cacheControl: CATALOG_CACHE_CONTROL });
  return getDownloadURL(object);
}

function storageErrorCode(error: unknown): string {
  return error && typeof error === "object" && "code" in error ? String((error as { code: unknown }).code) : "";
}

/** Delete one catalogue object. A file that is already gone is treated as deleted. */
export async function deleteCatalogFile(path: string): Promise<void> {
  try {
    await deleteObject(ref(getFirebaseStorage(), path));
  } catch (error) {
    if (storageErrorCode(error).includes("object-not-found")) return;
    throw error;
  }
}

/** Delete every object in a catalogue folder, including nested folders. */
export async function deleteCatalogFolder(path: string): Promise<void> {
  const listed = await listAll(ref(getFirebaseStorage(), path));
  for (const item of listed.items) {
    await deleteCatalogFile(item.fullPath);
  }
  for (const prefix of listed.prefixes) {
    await deleteCatalogFolder(prefix.fullPath);
  }
}

export function catalogUploadError(error: unknown): string {
  const code = storageErrorCode(error);
  if (code.includes("unauthorized") || code.includes("permission") || code.includes("unauthenticated")) {
    return "Staff cannot upload product images yet. Storage rules need a staff write path for products.";
  }
  if (error instanceof Error && error.message) return error.message;
  return "Could not upload that image.";
}

export function catalogDeleteError(error: unknown): string {
  const code = storageErrorCode(error);
  if (code.includes("unauthorized") || code.includes("permission") || code.includes("unauthenticated") || code.includes("permission-denied")) {
    return "Staff cannot delete catalogue files yet. Storage rules need a staff delete path.";
  }
  if (error instanceof Error && error.message) return error.message;
  return "Could not delete that file.";
}
