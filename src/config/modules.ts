export type AdminModule = {
  id: string;
  name: string;
  description: string;
  path: string;
};

/**
 * Right-hand rail on /dashboard. Customers is live.
 * Orders, Reports, and Today are routes only until those desks exist.
 * The day board (deliveries and pickups) lives on /dashboard itself.
 */
export const MODULES: readonly AdminModule[] = [
  {
    id: "customers",
    name: "Customers",
    description: "Walk-in customers. Role user is normal. ops, editor, and admin are higher roles.",
    path: "/customers/",
  },
  {
    id: "orders",
    name: "Orders",
    description: "Web, WhatsApp, and counter orders.",
    path: "/orders/",
  },
  {
    id: "reports",
    name: "Reports",
    description: "Rental and payment summaries.",
    path: "/reports/",
  },
  {
    id: "today",
    name: "Today",
    description: "Pickups, deliveries, and returns due.",
    path: "/today/",
  },
];
