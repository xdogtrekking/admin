import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { getFirebaseStorage } from "@/lib/firebase";

/** Upload a catalogue object and return its HTTPS download URL. */
export async function uploadCatalogFile(path: string, data: Blob, contentType: string): Promise<string> {
  const object = ref(getFirebaseStorage(), path);
  await uploadBytes(object, data, { contentType });
  return getDownloadURL(object);
}

export function catalogUploadError(error: unknown): string {
  const code = error && typeof error === "object" && "code" in error ? String((error as { code: unknown }).code) : "";
  if (code.includes("unauthorized") || code.includes("permission") || code.includes("unauthenticated")) {
    return "Staff cannot upload product images yet. Storage rules need a staff write path for products.";
  }
  if (error instanceof Error && error.message) return error.message;
  return "Could not upload that image.";
}
