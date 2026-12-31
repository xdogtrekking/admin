"use client";

import { CustomerDetail, CustomerList } from "@/components/CustomerRecords";
import { useCustomerRoute } from "@/lib/customerRoute";

export default function CustomersPage() {
  const route = useCustomerRoute();
  if (!route.ready) return <CustomerList />;
  return route.id ? <CustomerDetail id={route.id} /> : <CustomerList />;
}
