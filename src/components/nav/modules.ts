export type AdminModule = {
  id: string;
  name: string;
  description: string;
  path: string;
};

/**
 * Right-hand rail on /dashboard. Customers, Roles, and Products are live.
 * Bookings and Analytics are routes only until those desks exist.
 * The day board lives on /dashboard, so Today is not a module.
 * Riders see deliveries and returns, not this rail.
 */
export const MODULES: readonly AdminModule[] = [
  {
    id: "customers",
    name: "All Customers",
    description: "Online and Walk-in Customers List",
    path: "/customers/",
  },
  {
    id: "orders",
    name: "All Bookings",
    description: "Online and Offline Bookings",
    path: "/bookings/",
  },
  {
    id: "products",
    name: "All Products",
    description: "Manage Products, Categories, and Combos",
    path: "/products/",
  },
  {
    id: "analytics",
    name: "View Analytics",
    description: "Total Products, Total Bookings, and Revenue",
    path: "/analytics/",
  },
  {
    id: "roles",
    name: "Manage Roles",
    description: "View and Update Staff Roles",
    path: "/roles/",
  },
];
