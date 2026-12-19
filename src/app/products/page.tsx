"use client";

import { CatalogDesk } from "@/components/catalog";
import { StaffShell } from "@/components/StaffShell";

export default function ProductsPage() {
  return (
    <StaffShell title="Products" back staffOnly>
      <CatalogDesk tab="products" />
    </StaffShell>
  );
}
