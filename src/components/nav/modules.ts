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
    description: "Walk-in customer list",
    path: "/customers/",
  },
  {
    id: "orders",
    name: "All Bookings",
    description: "Bookings on every desk",
    path: "/bookings/",
  },
  {
    id: "products",
    name: "All Products",
    description: "Gear in the catalogue",
    path: "/products/",
  },
  {
    id: "analytics",
    name: "View Analytics",
    description: "Rentals and payments",
    path: "/analytics/",
  },
  {
    id: "roles",
    name: "Manage Roles",
    description: "Who holds which role",
    path: "/roles/",
  },
];
