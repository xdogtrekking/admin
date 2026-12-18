"use client";

import { CustomerDetail, CustomerList } from "@/components/CustomerRecords";
import { StaffShell } from "@/components/StaffShell";
import { openCustomerList, useCustomerRoute } from "@/lib/customerRoute";

export default function CustomersPage() {
  const route = useCustomerRoute();
  return (
    <StaffShell
      title={route.id ? "Customer" : "Customers"}
      back={route.ready && !route.id}
      onBack={route.ready && route.id ? () => openCustomerList("customers") : undefined}
      backLabel="Customers"
      staffOnly
    >
      {!route.ready ? null : route.id ? <CustomerDetail id={route.id} /> : <CustomerList />}
    </StaffShell>
  );
}
