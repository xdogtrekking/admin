export type AdminModule = {
  id: string;
  name: string;
  description: string;
  path: string;
};

/**
 * Right-hand rail on /dashboard. Customers is live.
 * Orders, Analytics, Roles, and Today are routes only until those desks exist.
 * The day board lives on /dashboard. Riders see deliveries and returns, not this rail.
 */
export const MODULES: readonly AdminModule[] = [
  {
    id: "customers",
    name: "Customers",
    description: "Walk-in customers. Role user is normal. ops, editor, admin, and rider are other roles.",
    path: "/customers/",
  },
  {
    id: "orders",
    name: "Orders",
    description: "Web, WhatsApp, and counter orders.",
    path: "/orders/",
  },
  {
    id: "analytics",
    name: "Analytics",
    description: "Rentals, payments, and shop activity.",
    path: "/analytics/",
  },
  {
    id: "roles",
    name: "Roles",
    description: "Who is user, ops, editor, admin, or rider.",
    path: "/roles/",
  },
  {
    id: "today",
    name: "Today",
    description: "Pickups, deliveries, and returns due.",
    path: "/today/",
  },
];
