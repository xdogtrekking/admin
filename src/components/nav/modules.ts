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
    description: "online and walk-in customers list",
    path: "/customers/",
  },
  {
    id: "orders",
    name: "All Bookings",
    description: "online and offline bookings",
    path: "/bookings/",
  },
  {
    id: "products",
    name: "All Products",
    description: "manage products, categories, and combos",
    path: "/products/",
  },
  {
    id: "analytics",
    name: "View Analytics",
    description: "total products, total bookings, and revenue",
    path: "/analytics/",
  },
  {
    id: "roles",
    name: "Manage Roles",
    description: "view and update staff roles",
    path: "/roles/",
  },
];
