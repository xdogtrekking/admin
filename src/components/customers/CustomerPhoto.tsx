"use client";

import { useEffect, useState } from "react";
import { storageDownloadUrl } from "@/lib/firebase";
import { Icon } from "@/components/Icon";
import { Shimmer, shimmerClass } from "@/components/Shimmer";
import styles from "./CustomerPhoto.module.css";

/** 36px list avatar, or 48px on a customer detail. Empty frame uses the user glyph. */
export function CustomerPhoto({ stored, detail = false }: { stored: string; detail?: boolean }) {
  const [phase, setPhase] = useState<"empty" | "loading" | "ready" | "error">(stored.trim() ? "loading" : "empty");
  const [src, setSrc] = useState("");
  const frame = detail ? styles.photoDetail : styles.photo;

  useEffect(() => {
    const value = stored.trim();
    if (!value) {
      setPhase("empty");
      setSrc("");
      return;
    }
    let alive = true;
    setPhase("loading");
    void storageDownloadUrl(value)
      .then((href) => {
        if (!alive) return;
        setSrc(href);
        setPhase("ready");
      })
      .catch(() => {
        if (alive) setPhase("error");
      });
    return () => {
      alive = false;
    };
  }, [stored]);

  if (phase === "loading") {
    return <Shimmer className={detail ? shimmerClass.photoDetail : shimmerClass.photo} />;
  }
  if (phase === "ready" && src) {
    return <img className={frame} src={src} alt="" onError={() => setPhase("error")} />;
  }
  return (
    <span className={`${frame} ${styles.photoEmpty}`} aria-hidden>
      <Icon name="user" size={detail ? 22 : 16} />
    </span>
  );
}
