"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookingsHost } from "@/components/bookings/BookingsHost";
import { CatalogueHost } from "@/components/catalog/CatalogueHost";
import { recordIdInPath, type RecordSection } from "@/lib/customerRoute";
import { readCatalogRoute } from "@/lib/catalog/routes";
import { Shimmer, shimmerClass } from "@/components/Shimmer";

const sections: RecordSection[] = ["customers", "roles"];

export default function NotFound() {
  const [opening, setOpening] = useState<RecordSection | null>(null);
  const [catalog, setCatalog] = useState(false);
  const [bookings, setBookings] = useState(false);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const path = window.location.pathname;
    if (readCatalogRoute(path)) {
      setCatalog(true);
      setChecked(true);
      return;
    }
    let bare = path.replace(/\/+$/, "") || "/";
    if (bare === "/admin" || bare.startsWith("/admin/")) bare = bare.slice("/admin".length) || "/";
    if (bare === "/bookings" || bare.startsWith("/bookings/")) {
      setBookings(true);
      setChecked(true);
      return;
    }
    for (const section of sections) {
      const id = recordIdInPath(path, section);
      if (!id) continue;
      const marker = `/${section}`;
      const at = path.indexOf(marker);
      const base = at === -1 ? "" : path.slice(0, at);
      setOpening(section);
      window.location.replace(`${base}${marker}/?id=${encodeURIComponent(id)}`);
      return;
    }
    setChecked(true);
  }, []);

  if (catalog) return <CatalogueHost />;
  if (bookings) return <BookingsHost />;

  if (opening || !checked) {
    return (
      <div className={shimmerClass.stack} aria-busy="true">
        <Shimmer width="42%" />
        <Shimmer width="68%" />
        <Shimmer width="54%" />
      </div>
    );
  }

  return (
    <p>
      Page not found. <Link href="/">Home</Link>
    </p>
  );
}
