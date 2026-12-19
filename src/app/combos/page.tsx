"use client";

import { CatalogDesk } from "@/components/catalog";
import { StaffShell, UntilReady } from "@/components/StaffShell";

export default function CombosPage() {
  return (
    <StaffShell title="Combos" back staffOnly>
      <UntilReady>
        <CatalogDesk tab="combos" />
      </UntilReady>
    </StaffShell>
  );
}
