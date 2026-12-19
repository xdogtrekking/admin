"use client";

import { CatalogDesk } from "@/components/catalog";
import { StaffShell } from "@/components/StaffShell";

export default function CategoriesPage() {
  return (
    <StaffShell title="Categories" back staffOnly>
      <CatalogDesk tab="categories" />
    </StaffShell>
  );
}
