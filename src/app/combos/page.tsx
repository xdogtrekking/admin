"use client";

import { CatalogDesk } from "@/components/catalog";
import { StaffShell } from "@/components/StaffShell";

export default function CombosPage() {
  return (
    <StaffShell title="Combos" back staffOnly>
      <CatalogDesk tab="combos" />
    </StaffShell>
  );
}
