"use client";

import { CustomerDetail, CustomerList } from "@/components/CustomerRecords";
import { ShimmerBlock } from "@/components/Shimmer";
import { useCustomerRoute } from "@/lib/customerRoute";

export default function RolesPage() {
  const route = useCustomerRoute("roles");
  if (!route.ready) return <ShimmerBlock />;
  return route.id ? <CustomerDetail id={route.id} /> : <CustomerList section="roles" rolesOnly />;
}
