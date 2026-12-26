export const HANDOVER_HOME = "Home delivery";
export const HANDOVER_STORE = "Store Pickup";
export const HANDOVER_OPTIONS = [HANDOVER_HOME, HANDOVER_STORE] as const;

export type HandoverChoice = (typeof HANDOVER_OPTIONS)[number];

/** Store pickup has no delivery or pickup fee. A positive stored fee is home delivery. */
export function handoverFromFees(delivery: number, pickup: number): HandoverChoice {
  return delivery > 0 || pickup > 0 ? HANDOVER_HOME : HANDOVER_STORE;
}

export function isStorePickup(handover: string): boolean {
  return handover === HANDOVER_STORE;
}

/** Store pickup always writes delivery 0. Home delivery keeps the staff amount. */
export function deliveryForHandover(handover: string, delivery: number): number {
  return isStorePickup(handover) ? 0 : delivery;
}

/** Store pickup always writes pickup 0. Home delivery keeps the staff amount. */
export function pickupForHandover(handover: string, pickup: number): number {
  return isStorePickup(handover) ? 0 : pickup;
}
