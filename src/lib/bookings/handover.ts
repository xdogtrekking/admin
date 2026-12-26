export const HANDOVER_HOME = "Home delivery";
export const HANDOVER_STORE = "Store Pickup";
export const HANDOVER_OPTIONS = [HANDOVER_HOME, HANDOVER_STORE] as const;

export type HandoverChoice = (typeof HANDOVER_OPTIONS)[number];

/** Store pickup has no delivery fee. A positive stored fee is home delivery. */
export function handoverFromDelivery(delivery: number): HandoverChoice {
  return delivery > 0 ? HANDOVER_HOME : HANDOVER_STORE;
}

export function isStorePickup(handover: string): boolean {
  return handover === HANDOVER_STORE;
}

/** Store pickup always writes delivery 0. Home delivery keeps the staff amount. */
export function deliveryForHandover(handover: string, delivery: number): number {
  return isStorePickup(handover) ? 0 : delivery;
}
