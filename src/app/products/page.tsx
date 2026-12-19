"use client";

import { CatalogDesk } from "@/components/catalog";
import { StaffShell, UntilReady } from "@/components/StaffShell";

export default function ProductsPage() {
  return (
    <StaffShell title="Products" back staffOnly>
      <UntilReady>
        <CatalogDesk tab="products" />
      </UntilReady>
    </StaffShell>
  );
}
