export const SIGN_OUT_REASON_KEY = "xdog-admin-sign-out";

export type SignOutReason = "blacklisted" | "removed";

export function isStaffRole(role: unknown): boolean {
  return role === "ops" || role === "editor" || role === "admin";
}

export function isRiderRole(role: unknown): boolean {
  return role === "rider";
}

export function isPortalRole(role: unknown): boolean {
  return isStaffRole(role) || isRiderRole(role);
}

/**
 * Live customer-doc watch. A missing document does not sign anyone out
 * until this session has already seen that customer's document.
 * `enabled: false` blacklists them and signs them out immediately.
 * A missing `enabled` field stays signed in.
 */
export function sessionEndReason(
  hadCustomer: boolean,
  empty: boolean,
  blacklisted: boolean,
): SignOutReason | null {
  if (!empty && blacklisted) return "blacklisted";
  if (empty && hadCustomer) return "removed";
  return null;
}

export function signOutMessage(reason: string): string {
  if (reason === "blacklisted") return "This account is blacklisted.";
  if (reason === "removed") return "This account is no longer available.";
  return "";
}
