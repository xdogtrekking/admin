"use client";

import { CatalogDesk } from "@/components/catalog";
import { StaffShell, UntilReady } from "@/components/StaffShell";

export default function CollectionsPage() {
  return (
    <StaffShell title="Collections" back staffOnly>
      <UntilReady>
        <CatalogDesk tab="collections" />
      </UntilReady>
    </StaffShell>
  );
}
