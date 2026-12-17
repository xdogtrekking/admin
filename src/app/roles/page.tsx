"use client";

import { CustomerDetail, CustomerList } from "@/components/CustomerRecords";
import { StaffShell } from "@/components/StaffShell";
import { openCustomerList, useCustomerRoute } from "@/lib/customerRoute";

export default function RolesPage() {
  const route = useCustomerRoute("roles");
  return (
    <StaffShell
      title={route.id ? "Role" : "Roles"}
      back={route.ready && !route.id}
      onBack={route.ready && route.id ? () => openCustomerList("roles") : undefined}
      backLabel="Roles"
      staffOnly
    >
      {!route.ready ? null : route.id ? <CustomerDetail id={route.id} /> : <CustomerList section="roles" rolesOnly />}
    </StaffShell>
  );
}
