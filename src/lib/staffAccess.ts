export const SIGN_OUT_REASON_KEY = "xdog-admin-sign-out";

export type SignOutReason = "disabled" | "removed";

export function isStaffRole(role: unknown): boolean {
  return role === "ops" || role === "editor" || role === "admin";
}

/**
 * Live customer-doc watch. A missing document does not sign anyone out
 * until this session has already seen that customer's document.
 * `disabled: true` signs them out immediately.
 */
export function sessionEndReason(
  hadCustomer: boolean,
  empty: boolean,
  disabled: boolean,
): SignOutReason | null {
  if (!empty && disabled) return "disabled";
  if (empty && hadCustomer) return "removed";
  return null;
}

export function signOutMessage(reason: string): string {
  if (reason === "disabled") return "This account is disabled.";
  if (reason === "removed") return "This account is no longer available.";
  return "";
}
