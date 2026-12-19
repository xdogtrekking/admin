"use client";

import { CatalogDesk } from "@/components/CatalogDesk";
import { StaffShell, UntilReady } from "@/components/StaffShell";

export default function ProductsPage() {
  return (
    <StaffShell title="Products" back staffOnly>
      <UntilReady>
        <CatalogDesk />
      </UntilReady>
    </StaffShell>
  );
}
