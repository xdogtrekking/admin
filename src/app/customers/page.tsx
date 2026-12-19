"use client";

import { CustomerDetail, CustomerList } from "@/components/CustomerRecords";
import { ShimmerBlock } from "@/components/Shimmer";
import { useCustomerRoute } from "@/lib/customerRoute";

export default function CustomersPage() {
  const route = useCustomerRoute();
  if (!route.ready) return <ShimmerBlock />;
  return route.id ? <CustomerDetail id={route.id} /> : <CustomerList />;
}
