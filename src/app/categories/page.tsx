"use client";

import { CatalogDesk } from "@/components/catalog";
import { StaffShell, UntilReady } from "@/components/StaffShell";

export default function CategoriesPage() {
  return (
    <StaffShell title="Categories" back staffOnly>
      <UntilReady>
        <CatalogDesk tab="categories" />
      </UntilReady>
    </StaffShell>
  );
}
