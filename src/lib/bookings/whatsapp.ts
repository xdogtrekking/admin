import { STOREFRONT_ORIGIN } from "@/lib/catalog/urls";
import { bookingDeskDate } from "./dates";
import { handoverLabel } from "./handover";
import { rupees } from "./parse";
import { isBuyBooking, type BookingDoc } from "./types";

function firstName(billingName: string): string {
  const token = billingName.trim().split(/\s+/)[0];
  return token || "there";
}

function kind(booking: BookingDoc): "rental" | "buy" {
  return isBuyBooking(booking) ? "buy" : "rental";
}

function customerBookingUrl(id: string): string {
  return `${STOREFRONT_ORIGIN}/bookings/detail/?id=${encodeURIComponent(id)}`;
}

function withCustomerLink(body: string, id: string): string {
  return `${body}\n\n${customerBookingUrl(id)}`;
}

/** Prefill for the booking-desk WhatsApp control. Staff still taps send. */
export function bookingWhatsAppText(booking: BookingDoc, billingName: string): string {
  const name = firstName(billingName);
  const id = booking.id;
  const offer = kind(booking);
  const handover = handoverLabel(booking.handover);
  const delivery = bookingDeskDate(booking.deliveryDate);
  const pickup = isBuyBooking(booking) ? "" : bookingDeskDate(booking.pickupDate);

  switch (booking.status) {
    case "requested":
      return withCustomerLink(
        `Hi ${name}, we received your ${offer} request *${id}*. We’ll confirm after checking product details and dates.`,
        id,
      );
    case "pending":
      return withCustomerLink(
        `Hi ${name}, we’ve attached actual photos of the products you requested for ${offer} *${id}*. Please review them, make the payment, and send the screenshot back so we can confirm your booking.`,
        id,
      );
    case "confirmed":
      return withCustomerLink(
        isBuyBooking(booking)
          ? `Hi ${name}, your buy *${id}* is confirmed. ${handover}. ${delivery}.`
          : `Hi ${name}, your rental *${id}* is confirmed. ${handover}. Out ${delivery}. Back ${pickup}.`,
        id,
      );
    case "delivered":
      return withCustomerLink(
        isBuyBooking(booking)
          ? `Hi ${name}, your buy *${id}* has been delivered.`
          : `Hi ${name}, your rental *${id}* has been delivered. Return on ${pickup}.`,
        id,
      );
    case "returned":
      return withCustomerLink(`Hi ${name}, we collected the gear for rental *${id}*. Thank you.`, id);
    case "completed":
      return withCustomerLink(`Hi ${name}, your ${offer} *${id}* is complete. Thank you.`, id);
    case "cancelled": {
      const base = `Hi ${name}, your ${offer} *${id}* is cancelled.`;
      const refund = booking.refund?.amount;
      const line = refund != null && refund > 0 ? `${base} Refund: ${rupees(refund)}.` : base;
      return withCustomerLink(line, id);
    }
  }
}
