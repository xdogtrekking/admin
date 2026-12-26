export const HANDOVER_HOME = "Home delivery";
export const HANDOVER_STORE = "Store Pickup";
export const HANDOVER_OPTIONS = [HANDOVER_HOME, HANDOVER_STORE] as const;

export const HANDOVER_HOME_VALUE = "home_delivery";
export const HANDOVER_STORE_VALUE = "store_pickup";
export const BOOKING_HANDOVERS = [HANDOVER_HOME_VALUE, HANDOVER_STORE_VALUE] as const;

export type HandoverChoice = (typeof HANDOVER_OPTIONS)[number];
export type BookingHandover = (typeof BOOKING_HANDOVERS)[number];

export function isBookingHandover(value: unknown): value is BookingHandover {
  return value === HANDOVER_HOME_VALUE || value === HANDOVER_STORE_VALUE;
}

export function handoverValue(choice: string): BookingHandover {
  return choice === HANDOVER_STORE || choice === HANDOVER_STORE_VALUE ? HANDOVER_STORE_VALUE : HANDOVER_HOME_VALUE;
}

export function handoverLabel(handover: string): HandoverChoice {
  return isStorePickup(handover) ? HANDOVER_STORE : HANDOVER_HOME;
}

/** Older bookings without handover: a positive stored fee is home delivery. */
export function handoverFromFees(delivery: number, pickup: number): BookingHandover {
  return delivery > 0 || pickup > 0 ? HANDOVER_HOME_VALUE : HANDOVER_STORE_VALUE;
}

export function isStorePickup(handover: string): boolean {
  return handover === HANDOVER_STORE || handover === HANDOVER_STORE_VALUE;
}

/** Staff-facing start of the rental window. Store pickup uses Pickup; home delivery uses Delivery. */
export function handoverStartName(handover: string): "Delivery" | "Pickup" {
  return isStorePickup(handover) ? "Pickup" : "Delivery";
}

/** Staff-facing end of the rental window. Store pickup uses Dropoff; home delivery uses Pickup. */
export function handoverEndName(handover: string): "Pickup" | "Dropoff" {
  return isStorePickup(handover) ? "Dropoff" : "Pickup";
}

/** Desk section title for the handover window. Query id stays delivery_pickup. */
export function handoverPairTitle(handover: string): string {
  return isStorePickup(handover) ? "Pickup & Dropoff" : "Delivery & pickup";
}

/** Chevron copy only. Stored status stays delivered or returned. */
export function handoverStatusLabel(handover: string, status: string): string {
  if (!isStorePickup(handover)) return status;
  if (status === "delivered") return "Pickup";
  if (status === "returned") return "Dropoff";
  return status;
}

/** Store pickup always writes delivery 0. Home delivery keeps the staff amount. */
export function deliveryForHandover(handover: string, delivery: number): number {
  return isStorePickup(handover) ? 0 : delivery;
}

/** Store pickup always writes pickup 0. Home delivery keeps the staff amount. */
export function pickupForHandover(handover: string, pickup: number): number {
  return isStorePickup(handover) ? 0 : pickup;
}
