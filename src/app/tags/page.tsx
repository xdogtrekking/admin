"use client";

import { CatalogDesk } from "@/components/catalog";
import { StaffShell } from "@/components/StaffShell";

export default function TagsPage() {
  return (
    <StaffShell title="Tags" back staffOnly>
      <CatalogDesk tab="tags" />
    </StaffShell>
  );
}
