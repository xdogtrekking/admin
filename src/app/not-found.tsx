"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { customerIdInPath } from "@/lib/customerRoute";

export default function NotFound() {
  const [openingCustomer, setOpeningCustomer] = useState(false);

  useEffect(() => {
    const id = customerIdInPath(window.location.pathname);
    if (!id) return;
    const path = window.location.pathname;
    const at = path.indexOf("/customers");
    const base = at === -1 ? "" : path.slice(0, at);
    setOpeningCustomer(true);
    window.location.replace(`${base}/customers/?id=${encodeURIComponent(id)}`);
  }, []);

  if (openingCustomer) return <p>Loading customer…</p>;

  return (
    <p>
      Page not found. <Link href="/">Home</Link>
    </p>
  );
}
