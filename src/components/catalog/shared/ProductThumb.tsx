"use client";

import { useEffect, useState } from "react";
import { catalogPhotoUrl, type ProductDoc } from "@/lib/catalog";
import { storageDownloadUrl } from "@/lib/firebase";
import { Shimmer } from "@/components/Shimmer";
import styles from "./catalog.module.css";

/** Square listing thumbnail. Empty frame when the item has no primary image. */
export function ProductThumb({ product }: { product: Pick<ProductDoc, "assets" | "ogImageUrl"> }) {
  const stored = catalogPhotoUrl(product.assets, product.ogImageUrl);
  const [src, setSrc] = useState("");
  const [status, setStatus] = useState<"loading" | "ready" | "empty">(stored ? "loading" : "empty");

  useEffect(() => {
    let alive = true;
    if (!stored) {
      setSrc("");
      setStatus("empty");
      return;
    }
    setStatus("loading");
    void storageDownloadUrl(stored)
      .then((url) => {
        if (!alive) return;
        setSrc(url);
      })
      .catch(() => {
        if (!alive) return;
        setSrc(/^https?:\/\//i.test(stored) ? stored : "");
        if (!/^https?:\/\//i.test(stored)) setStatus("empty");
      });
    return () => {
      alive = false;
    };
  }, [stored]);

  return (
    <span className={styles.productThumb}>
      {status === "loading" ? <Shimmer className={styles.productThumbShimmer} /> : null}
      {src ? (
        <img
          className={styles.productThumbImg}
          src={src}
          alt=""
          hidden={status !== "ready"}
          onLoad={() => setStatus("ready")}
          onError={() => setStatus("empty")}
        />
      ) : null}
    </span>
  );
}
