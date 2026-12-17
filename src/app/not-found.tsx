"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { recordIdInPath, type RecordSection } from "@/lib/customerRoute";
import { Shimmer, shimmerClass } from "@/components/Shimmer";

const sections: RecordSection[] = ["customers", "roles"];

export default function NotFound() {
  const [opening, setOpening] = useState<RecordSection | null>(null);

  useEffect(() => {
    const path = window.location.pathname;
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
  }, []);

  if (opening) {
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
