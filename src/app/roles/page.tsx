"use client";

import { CustomerDetail, CustomerList } from "@/components/CustomerRecords";
import { useCustomerRoute } from "@/lib/customerRoute";

export default function RolesPage() {
  const route = useCustomerRoute("roles");
  if (!route.ready) return <CustomerList section="roles" rolesOnly />;
  return route.id ? <CustomerDetail id={route.id} /> : <CustomerList section="roles" rolesOnly />;
}
