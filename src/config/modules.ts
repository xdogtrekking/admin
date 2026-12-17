export type AdminModule = {
  id: string;
  name: string;
  description: string;
  path: string;
};

/**
 * Right-hand rail on /dashboard. Customers is live.
 * Orders, Analytics, and Roles are routes only until those desks exist.
 * The day board lives on /dashboard, so Today is not a module.
 * Riders see deliveries and returns, not this rail.
 */
export const MODULES: readonly AdminModule[] = [
  {
    id: "customers",
    name: "All Customers",
    description: "Walk-in customers. Role user is normal. ops, editor, admin, and rider are other roles.",
    path: "/customers/",
  },
  {
    id: "orders",
    name: "All Orders",
    description: "Web, WhatsApp, and counter orders.",
    path: "/orders/",
  },
  {
    id: "analytics",
    name: "View Analytics",
    description: "Rentals, payments, and shop activity.",
    path: "/analytics/",
  },
  {
    id: "roles",
    name: "Manage Roles",
    description: "Who is user, ops, editor, admin, or rider.",
    path: "/roles/",
  },
];
