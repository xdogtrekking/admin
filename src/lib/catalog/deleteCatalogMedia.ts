import { doc, getDoc, updateDoc } from "firebase/firestore";
import { getFirebaseFirestore } from "@/lib/firebase";
import { shareUrlBesidePhoto, storageObjectPath } from "./images";
import { comboFromData, collectionFromData, productFromData } from "./parse";
import type { CatalogAsset } from "./types";
import { catalogDeleteError, deleteCatalogFile, deleteCatalogFolder } from "./upload";

export type CatalogAssetRef = {
  url: string;
  listingUrl?: string;
  shareUrl?: string;
};

function assetUrls(asset: CatalogAssetRef): string[] {
  return [asset.url, asset.listingUrl ?? "", asset.shareUrl ?? ""].map((url) => url.trim()).filter(Boolean);
}

function ownedPath(url: string, prefix: string): string {
  const path = storageObjectPath(url);
  return path.startsWith(prefix) ? path : "";
}

function assetFolder(path: string, prefix: string): string {
  const marker = `${prefix}assets/`;
  if (!path.startsWith(marker)) return "";
  const rest = path.slice(marker.length);
  const slash = rest.indexOf("/");
  if (slash <= 0) return "";
  return `${marker}${rest.slice(0, slash)}`;
}

function isDedicatedSharePath(path: string): boolean {
  return path.endsWith("/share.jpg") || /(?:^|\/)og\.[A-Za-z0-9]+$/.test(path);
}

function asPhoto(row: CatalogAssetRef): CatalogAsset {
  return {
    type: "photo",
    url: row.url,
    ...(row.listingUrl ? { listingUrl: row.listingUrl } : {}),
    ...(row.shareUrl ? { shareUrl: row.shareUrl } : {}),
  };
}

/** True when a form row is the stored asset, matched by its saved URLs. */
export function catalogAssetMatchesRow(asset: CatalogAsset, row: CatalogAssetRef): boolean {
  const stored = new Set(assetUrls(asset));
  return assetUrls(row).some((url) => stored.has(url));
}

function shareMatchesAsset(asset: CatalogAsset, ogImageUrl: string): boolean {
  const chosen = ogImageUrl.trim();
  if (!chosen) return false;
  if (asset.shareUrl === chosen || asset.url === chosen || asset.listingUrl === chosen) return true;
  return shareUrlBesidePhoto(asset.url, chosen);
}

function withoutShareUrl(asset: CatalogAsset): CatalogAsset {
  if (asset.type !== "photo" || !asset.shareUrl) return asset;
  return { type: "photo", url: asset.url, ...(asset.listingUrl ? { listingUrl: asset.listingUrl } : {}) };
}

function sharePathsForAsset(asset: CatalogAsset, prefix: string): string[] {
  const paths: string[] = [];
  const sharePath = ownedPath(asset.shareUrl ?? "", prefix);
  if (sharePath && isDedicatedSharePath(sharePath)) paths.push(sharePath);
  const photoPath = ownedPath(asset.url, prefix);
  const folder = photoPath ? assetFolder(photoPath, prefix) : "";
  if (folder) paths.push(`${folder}/share.jpg`);
  return paths;
}

async function deleteOwned(prefix: string, urls: string[], folders: boolean, extraPaths: string[] = []): Promise<void> {
  const paths = new Set<string>(extraPaths.filter((path) => path.startsWith(prefix)));
  const folderPaths = new Set<string>();
  for (const url of urls) {
    const path = ownedPath(url, prefix);
    if (!path) continue;
    paths.add(path);
    const folder = assetFolder(path, prefix);
    if (folder) folderPaths.add(folder);
  }
  try {
    if (folders) {
      for (const folder of folderPaths) {
        try {
          await deleteCatalogFolder(folder);
        } catch {
          // Known URLs are deleted below when the folder cannot be listed.
        }
      }
    }
    for (const path of paths) {
      await deleteCatalogFile(path);
    }
  } catch (error) {
    throw new Error(catalogDeleteError(error));
  }
}

export async function removeProductAsset(
  productId: string,
  row: CatalogAssetRef,
): Promise<{ assets: CatalogAsset[]; ogImageUrl: string }> {
  const snap = await getDoc(doc(getFirebaseFirestore(), "products", productId));
  if (!snap.exists()) throw new Error("This product is no longer in the catalogue.");
  const product = productFromData(snap.id, snap.data() as Record<string, unknown>);
  const removed = product.assets.filter((asset) => catalogAssetMatchesRow(asset, row));
  const assets = product.assets.filter((asset) => !catalogAssetMatchesRow(asset, row));
  const clearedShare = removed.some((asset) => shareMatchesAsset(asset, product.ogImageUrl));
  const ogImageUrl = clearedShare ? "" : product.ogImageUrl;
  await updateDoc(doc(getFirebaseFirestore(), "products", productId), {
    assets,
    ogImageUrl,
    updatedAt: new Date().toISOString(),
  });
  const prefix = `products/${productId}/`;
  const urls = [...removed.flatMap(assetUrls), ...assetUrls(row)];
  if (clearedShare && product.ogImageUrl) urls.push(product.ogImageUrl);
  await deleteOwned(prefix, urls, true);
  return { assets, ogImageUrl };
}

export async function removeProductShareImage(
  productId: string,
  row: CatalogAssetRef | null,
): Promise<{ assets: CatalogAsset[]; ogImageUrl: string }> {
  const snap = await getDoc(doc(getFirebaseFirestore(), "products", productId));
  if (!snap.exists()) throw new Error("This product is no longer in the catalogue.");
  const product = productFromData(snap.id, snap.data() as Record<string, unknown>);
  const prefix = `products/${productId}/`;
  const matched = product.assets.filter((asset) => {
    if (row && catalogAssetMatchesRow(asset, row)) return true;
    if (row && shareMatchesAsset(asset, row.shareUrl || row.url)) return true;
    return !row && shareMatchesAsset(asset, product.ogImageUrl);
  });
  const assets = product.assets.map((asset) => (matched.includes(asset) ? withoutShareUrl(asset) : asset));
  const ogImageUrl =
    !product.ogImageUrl || matched.some((asset) => shareMatchesAsset(asset, product.ogImageUrl)) || (!row && product.ogImageUrl)
      ? ""
      : product.ogImageUrl;
  await updateDoc(doc(getFirebaseFirestore(), "products", productId), {
    assets,
    ogImageUrl,
    updatedAt: new Date().toISOString(),
  });
  const urls = [product.ogImageUrl, row?.shareUrl ?? "", ...matched.flatMap((asset) => [asset.shareUrl ?? ""])];
  const extraPaths = matched.flatMap((asset) => sharePathsForAsset(asset, prefix));
  if (row) extraPaths.push(...sharePathsForAsset(asPhoto(row), prefix));
  const ogPath = ownedPath(product.ogImageUrl, prefix);
  if (ogPath && isDedicatedSharePath(ogPath)) extraPaths.push(ogPath);
  await deleteOwned(
    prefix,
    urls.filter((url) => {
      const path = ownedPath(url, prefix);
      return Boolean(path && isDedicatedSharePath(path));
    }),
    false,
    extraPaths,
  );
  return { assets, ogImageUrl };
}

export async function removeComboAsset(
  comboId: string,
  row: CatalogAssetRef,
): Promise<{ assets: CatalogAsset[]; ogImageUrl: string }> {
  const snap = await getDoc(doc(getFirebaseFirestore(), "combos", comboId));
  if (!snap.exists()) throw new Error("This combo is no longer in the catalogue.");
  const combo = comboFromData(snap.id, snap.data() as Record<string, unknown>);
  const removed = combo.assets.filter((asset) => catalogAssetMatchesRow(asset, row));
  const assets = combo.assets.filter((asset) => !catalogAssetMatchesRow(asset, row));
  const clearedShare = removed.some((asset) => shareMatchesAsset(asset, combo.ogImageUrl));
  const ogImageUrl = clearedShare ? "" : combo.ogImageUrl;
  await updateDoc(doc(getFirebaseFirestore(), "combos", comboId), {
    assets,
    ogImageUrl,
    updatedAt: new Date().toISOString(),
  });
  await deleteOwned(`combos/${comboId}/`, [...removed.flatMap(assetUrls), ...assetUrls(row)], true);
  return { assets, ogImageUrl };
}

export async function removeComboShareImage(comboId: string): Promise<{ ogImageUrl: string }> {
  const snap = await getDoc(doc(getFirebaseFirestore(), "combos", comboId));
  if (!snap.exists()) throw new Error("This combo is no longer in the catalogue.");
  const combo = comboFromData(snap.id, snap.data() as Record<string, unknown>);
  await updateDoc(doc(getFirebaseFirestore(), "combos", comboId), {
    ogImageUrl: "",
    updatedAt: new Date().toISOString(),
  });
  const prefix = `combos/${comboId}/`;
  const path = ownedPath(combo.ogImageUrl, prefix);
  if (path && isDedicatedSharePath(path)) {
    await deleteOwned(prefix, [combo.ogImageUrl], false);
  }
  return { ogImageUrl: "" };
}

export async function removeCollectionAsset(
  collectionId: string,
  row: CatalogAssetRef,
): Promise<{ assets: CatalogAsset[]; ogImageUrl: string }> {
  const snap = await getDoc(doc(getFirebaseFirestore(), "collections", collectionId));
  if (!snap.exists()) throw new Error("This collection is no longer in the catalogue.");
  const collection = collectionFromData(snap.id, snap.data() as Record<string, unknown>);
  const removed = collection.assets.filter((asset) => catalogAssetMatchesRow(asset, row));
  const assets = collection.assets.filter((asset) => !catalogAssetMatchesRow(asset, row));
  const clearedShare = removed.some((asset) => shareMatchesAsset(asset, collection.ogImageUrl));
  const ogImageUrl = clearedShare ? "" : collection.ogImageUrl;
  await updateDoc(doc(getFirebaseFirestore(), "collections", collectionId), {
    assets,
    ogImageUrl,
    updatedAt: new Date().toISOString(),
  });
  await deleteOwned(`collections/${collectionId}/`, [...removed.flatMap(assetUrls), ...assetUrls(row)], true);
  return { assets, ogImageUrl };
}

export async function removeCollectionShareImage(collectionId: string): Promise<{ ogImageUrl: string }> {
  const snap = await getDoc(doc(getFirebaseFirestore(), "collections", collectionId));
  if (!snap.exists()) throw new Error("This collection is no longer in the catalogue.");
  const collection = collectionFromData(snap.id, snap.data() as Record<string, unknown>);
  await updateDoc(doc(getFirebaseFirestore(), "collections", collectionId), {
    ogImageUrl: "",
    updatedAt: new Date().toISOString(),
  });
  const prefix = `collections/${collectionId}/`;
  const path = ownedPath(collection.ogImageUrl, prefix);
  if (path && isDedicatedSharePath(path)) {
    await deleteOwned(prefix, [collection.ogImageUrl], false);
  }
  return { ogImageUrl: "" };
}
