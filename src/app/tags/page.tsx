"use client";

import { CatalogDesk } from "@/components/catalog";
import { StaffShell, UntilReady } from "@/components/StaffShell";

export default function TagsPage() {
  return (
    <StaffShell title="Tags" back staffOnly>
      <UntilReady>
        <CatalogDesk tab="tags" />
      </UntilReady>
    </StaffShell>
  );
}
