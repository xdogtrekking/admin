"use client";

import { forwardRef, useEffect, useId, useImperativeHandle, useState } from "react";
import {
  HANDOVER_OPTIONS,
  bookingHandoverTime,
  bookingIsoToCalendarDate,
  bookingTimeOptions,
  calendarDateToBookingIso,
  isBookingTime,
  deliveryForHandover,
  handoverFromFees,
  isStorePickup,
  pickupForHandover,
  parseMoneyInput,
  rentalDays,
  rentalWithinLimit,
  savePreConfirmQuote,
  type BookingDoc,
  type HandoverChoice,
} from "@/lib/bookings";
import { OptionMenu } from "@/components/OptionMenu";
import catalog from "@/components/catalog/shared/catalog.module.css";
import { BookingDates } from "./BookingDates";
import styles from "./bookings.module.css";

export type BookingQuoteHandle = {
  save: () => Promise<BookingDoc | null>;
};

export const BookingQuote = forwardRef<BookingQuoteHandle, {
  booking: BookingDoc;
  disabled?: boolean;
  hideSave?: boolean;
  onSaved?: (booking: BookingDoc) => Promise<void> | void;
  onError: (message: string) => void;
}>(function BookingQuote({ booking, disabled, hideSave, onSaved, onError }, ref) {
  const deliveryTimeId = useId();
  const pickupTimeId = useId();
  const handoverId = useId();
  const [deliveryDate, setDeliveryDate] = useState(bookingIsoToCalendarDate(booking.deliveryDate));
  const [pickupDate, setPickupDate] = useState(bookingIsoToCalendarDate(booking.pickupDate));
  const [deliveryTime, setDeliveryTime] = useState(bookingHandoverTime(booking.deliveryDate));
  const [pickupTime, setPickupTime] = useState(bookingHandoverTime(booking.pickupDate));
  const [handover, setHandover] = useState<HandoverChoice>(
    handoverFromFees(booking.totalPrices.delivery, booking.totalPrices.pickup),
  );
  const [deliveryDraft, setDeliveryDraft] = useState(String(booking.totalPrices.delivery));
  const [pickupDraft, setPickupDraft] = useState(String(booking.totalPrices.pickup));
  const [busy, setBusy] = useState(false);
  const days = rentalDays(deliveryDate, pickupDate);
  const storePickup = isStorePickup(handover);

  useEffect(() => {
    setDeliveryDate(bookingIsoToCalendarDate(booking.deliveryDate));
    setPickupDate(bookingIsoToCalendarDate(booking.pickupDate));
    setDeliveryTime(bookingHandoverTime(booking.deliveryDate));
    setPickupTime(bookingHandoverTime(booking.pickupDate));
    setHandover(handoverFromFees(booking.totalPrices.delivery, booking.totalPrices.pickup));
    setDeliveryDraft(String(booking.totalPrices.delivery));
    setPickupDraft(String(booking.totalPrices.pickup));
  }, [booking]);

  async function save(): Promise<BookingDoc | null> {
    if (!deliveryDate || !pickupDate || days == null || !rentalWithinLimit(deliveryDate, pickupDate)) {
      onError("Choose delivery and pickup dates.");
      return null;
    }
    if (!isBookingTime(deliveryTime) || !isBookingTime(pickupTime)) {
      onError("Choose delivery and pickup times from 9:00 AM to 10:00 PM IST.");
      return null;
    }
    if (deliveryDate === pickupDate && pickupTime < deliveryTime) {
      onError("Pickup time must be on or after delivery time.");
      return null;
    }
    const delivery = storePickup ? { ok: true as const, value: 0 } : parseMoneyInput(deliveryDraft);
    const pickup = storePickup ? { ok: true as const, value: 0 } : parseMoneyInput(pickupDraft);
    if (!delivery.ok) {
      onError(delivery.error);
      return null;
    }
    if (!pickup.ok) {
      onError(pickup.error);
      return null;
    }
    setBusy(true);
    try {
      const next = await savePreConfirmQuote({
        booking,
        deliveryDate: calendarDateToBookingIso(deliveryDate, deliveryTime),
        pickupDate: calendarDateToBookingIso(pickupDate, pickupTime),
        days,
        delivery: deliveryForHandover(handover, delivery.value),
        pickup: pickupForHandover(handover, pickup.value),
      });
      await onSaved?.(next);
      return next;
    } catch (error) {
      onError(error instanceof Error ? error.message : "Could not save delivery and pickup.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  useImperativeHandle(ref, () => ({ save }));

  return (
    <div className={styles.picker}>
      <p className={catalog.note}>
        {storePickup
          ? "Store pickup has no delivery or pickup price. Set times before confirm. Rental and deposit stay locked."
          : "Set delivery price, pickup price, and times before confirm. Rental and deposit stay locked."}
      </p>
      <BookingDates
        start={deliveryDate}
        end={pickupDate}
        onChange={(next) => {
          setDeliveryDate(next.start);
          setPickupDate(next.end);
        }}
      />
      <div className={catalog.fields}>
        <label className={catalog.label}>
          <span id={deliveryTimeId}>Delivery time</span>
          <OptionMenu
            labelledBy={deliveryTimeId}
            value={deliveryTime}
            options={bookingTimeOptions(deliveryTime)}
            disabled={disabled || busy}
            onChange={setDeliveryTime}
          />
        </label>
        <label className={catalog.label}>
          <span id={pickupTimeId}>Pickup time</span>
          <OptionMenu
            labelledBy={pickupTimeId}
            value={pickupTime}
            options={bookingTimeOptions(pickupTime)}
            disabled={disabled || busy}
            onChange={setPickupTime}
          />
        </label>
        <label className={catalog.label}>
          <span id={handoverId}>Handover</span>
          <OptionMenu
            labelledBy={handoverId}
            value={handover}
            options={HANDOVER_OPTIONS}
            disabled={disabled || busy}
            onChange={(value) => {
              const next = value as HandoverChoice;
              setHandover(next);
              if (isStorePickup(next)) {
                setDeliveryDraft("0");
                setPickupDraft("0");
              }
            }}
          />
        </label>
        {storePickup ? null : (
          <label className={catalog.label}>
            Delivery
            <input
              className={catalog.input}
              inputMode="decimal"
              value={deliveryDraft}
              disabled={disabled || busy}
              onChange={(event) => setDeliveryDraft(event.target.value)}
            />
          </label>
        )}
        {storePickup ? null : (
          <label className={catalog.label}>
            Pickup
            <input
              className={catalog.input}
              inputMode="decimal"
              value={pickupDraft}
              disabled={disabled || busy}
              onChange={(event) => setPickupDraft(event.target.value)}
            />
          </label>
        )}
      </div>
      <p className={catalog.note}>{days ? `${days} days` : "Choose dates"}</p>
      {hideSave ? null : (
        <button type="button" className={catalog.ghost} disabled={disabled || busy} onClick={() => void save()}>
          {busy ? "Saving…" : "Save delivery"}
        </button>
      )}
    </div>
  );
});
