"use client";

import { CatalogDesk } from "@/components/catalog";
import { StaffShell } from "@/components/StaffShell";

export default function CollectionsPage() {
  return (
    <StaffShell title="Collections" back staffOnly>
      <CatalogDesk tab="collections" />
    </StaffShell>
  );
}
