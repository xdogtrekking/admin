"use client";

import { CustomerRecords } from "@/components/CustomerRecords";
import { StaffShell } from "@/components/StaffShell";

export default function CustomersPage() {
  return (
    <StaffShell title="Customers" back>
      <CustomerRecords />
    </StaffShell>
  );
}
