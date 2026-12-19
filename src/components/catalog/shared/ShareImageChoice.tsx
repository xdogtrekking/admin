"use client";

import { useId } from "react";
import { shareUrlBesidePhoto } from "@/lib/catalog";
import { Icon } from "@/components/Icon";
import styles from "./catalog.module.css";

export type ShareImageOption = {
  key: string;
  preview: string;
  label: string;
  sizeLabel?: string;
};

/** Staff pick which existing image is the share preview. The stored value stays ogImageUrl. */
export function ShareImageChoice({
  options,
  value,
  onChange,
  emptyHint,
  sizeLabel,
  onUpdate,
  updateDisabled = false,
  onDelete,
  canDelete,
  deleteDisabled = false,
}: {
  options: ShareImageOption[];
  value: string;
  onChange: (key: string) => void;
  emptyHint: string;
  sizeLabel?: string;
  onUpdate?: () => void;
  updateDisabled?: boolean;
  onDelete?: (key: string) => void;
  canDelete?: (key: string) => boolean;
  deleteDisabled?: boolean;
}) {
  const labelId = useId();
  return (
    <div className={styles.label}>
      <span id={labelId}>Share preview</span>
      <span className={styles.hint}>Choose the image used when this page is shared. The share JPEG stays at most 500 KB.</span>
      {options.length === 0 ? <span className={styles.hint}>{emptyHint}</span> : null}
      <div className={styles.shareChoices} role="radiogroup" aria-labelledby={labelId}>
        {options.map((option) => {
          const selected = option.key === value;
          return (
            <div key={option.key} className={styles.shareChoiceWrap}>
              <button
                type="button"
                role="radio"
                aria-checked={selected}
                className={selected ? `${styles.shareChoice} ${styles.shareChoiceSelected}` : styles.shareChoice}
                onClick={() => onChange(option.key)}
              >
                <img src={option.preview} alt="" />
                <span>{option.label}</span>
                {option.sizeLabel ? <span className={styles.hint}>{option.sizeLabel}</span> : null}
              </button>
              {onDelete && (!canDelete || canDelete(option.key)) ? (
                <button
                  type="button"
                  className={styles.ghost}
                  aria-label={`Delete ${option.label}`}
                  disabled={deleteDisabled}
                  onClick={() => onDelete(option.key)}
                >
                  <Icon name="close" size={14} />
                </button>
              ) : null}
            </div>
          );
        })}
      </div>
      {sizeLabel ? <span className={styles.hint}>{sizeLabel}</span> : null}
      {onUpdate ? (
        <button type="button" className={styles.ghost} onClick={onUpdate} disabled={updateDisabled}>
          Update share preview
        </button>
      ) : null}
    </div>
  );
}

export function shareUrlForAsset(asset: { url: string; listingUrl?: string; shareUrl?: string }): string {
  return asset.shareUrl || asset.url || asset.listingUrl || "";
}

export function assetMatchesShareUrl(
  asset: { url: string; listingUrl?: string; shareUrl?: string },
  ogImageUrl: string,
): boolean {
  const chosen = ogImageUrl.trim();
  if (!chosen) return false;
  if (asset.shareUrl === chosen || asset.url === chosen || asset.listingUrl === chosen) return true;
  return shareUrlBesidePhoto(asset.url, chosen);
}

/** True when staff already chose a photo, or the stored share image is still selected. */
export function shareChoiceReady(shareKey: string, photoKeys: string[], storedUrl: string): boolean {
  if (shareKey === "stored" && storedUrl.trim()) return true;
  if (photoKeys.includes(shareKey)) return true;
  return photoKeys.length === 0 && !storedUrl.trim();
}
