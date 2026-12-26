"use client";

import {
  createContext,
  forwardRef,
  useContext,
  useEffect,
  useId,
  useImperativeHandle,
  useState,
  type ForwardedRef,
  type ReactNode,
} from "react";
import {
  bookingHandoverTime,
  bookingIsoToCalendarDate,
  calendarDateToBookingIso,
  bookingHoursRangeLabel,
  isBookingTime,
  deliveryForHandover,
  handoverEndName,
  handoverLabel,
  handoverStartName,
  isStorePickup,
  pickupForHandover,
  parseMoneyInput,
  rentalDays,
  rentalWithinLimit,
  savePreConfirmQuote,
  type BookingDoc,
} from "@/lib/bookings";
import catalog from "@/components/catalog/shared/catalog.module.css";
import { BookingDates } from "./BookingDates";
import { BookingTimePicker } from "./BookingTimePicker";
import styles from "./bookings.module.css";

export type BookingQuoteHandle = {
  save: () => Promise<BookingDoc | null>;
};

type QuoteState = {
  booking: BookingDoc;
  disabled: boolean;
  busy: boolean;
  hideSave: boolean;
  deliveryDate: string;
  pickupDate: string;
  deliveryTime: string;
  pickupTime: string;
  deliveryDraft: string;
  pickupDraft: string;
  days: number | null;
  storePickup: boolean;
  deliveryTimeId: string;
  pickupTimeId: string;
  setDeliveryDate: (value: string) => void;
  setPickupDate: (value: string) => void;
  setDeliveryTime: (value: string) => void;
  setPickupTime: (value: string) => void;
  setDeliveryDraft: (value: string) => void;
  setPickupDraft: (value: string) => void;
  save: () => Promise<BookingDoc | null>;
};

const QuoteContext = createContext<QuoteState | null>(null);

function useQuote(): QuoteState {
  const quote = useContext(QuoteContext);
  if (!quote) throw new Error("Booking quote is missing.");
  return quote;
}

export function BookingQuoteProvider({
  booking,
  disabled = false,
  hideSave = false,
  onSaved,
  onError,
  children,
}: {
  booking: BookingDoc;
  disabled?: boolean;
  hideSave?: boolean;
  onSaved?: (booking: BookingDoc) => Promise<void> | void;
  onError: (message: string) => void;
  children: ReactNode;
}) {
  const deliveryTimeId = useId();
  const pickupTimeId = useId();
  const [deliveryDate, setDeliveryDate] = useState(bookingIsoToCalendarDate(booking.deliveryDate));
  const [pickupDate, setPickupDate] = useState(bookingIsoToCalendarDate(booking.pickupDate));
  const [deliveryTime, setDeliveryTime] = useState(bookingHandoverTime(booking.deliveryDate));
  const [pickupTime, setPickupTime] = useState(bookingHandoverTime(booking.pickupDate));
  const [deliveryDraft, setDeliveryDraft] = useState(String(booking.totalPrices.delivery));
  const [pickupDraft, setPickupDraft] = useState(String(booking.totalPrices.pickup));
  const [busy, setBusy] = useState(false);
  const days = rentalDays(deliveryDate, pickupDate);
  const storePickup = isStorePickup(booking.handover);

  useEffect(() => {
    setDeliveryDate(bookingIsoToCalendarDate(booking.deliveryDate));
    setPickupDate(bookingIsoToCalendarDate(booking.pickupDate));
    setDeliveryTime(bookingHandoverTime(booking.deliveryDate));
    setPickupTime(bookingHandoverTime(booking.pickupDate));
    setDeliveryDraft(String(booking.totalPrices.delivery));
    setPickupDraft(String(booking.totalPrices.pickup));
  }, [booking]);

  async function save(): Promise<BookingDoc | null> {
    const startName = handoverStartName(booking.handover).toLowerCase();
    const endName = handoverEndName(booking.handover).toLowerCase();
    if (!deliveryDate || !pickupDate || days == null || !rentalWithinLimit(deliveryDate, pickupDate)) {
      onError(`Choose ${startName} and ${endName} dates.`);
      return null;
    }
    if (!isBookingTime(deliveryTime) || !isBookingTime(pickupTime)) {
      onError(`Choose ${startName} and ${endName} times from ${bookingHoursRangeLabel()}.`);
      return null;
    }
    if (deliveryDate === pickupDate && pickupTime < deliveryTime) {
      onError(`${handoverEndName(booking.handover)} time must be on or after ${startName} time.`);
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
        delivery: deliveryForHandover(booking.handover, delivery.value),
        pickup: pickupForHandover(booking.handover, pickup.value),
      });
      await onSaved?.(next);
      return next;
    } catch (error) {
      onError(
        error instanceof Error
          ? error.message
          : `Could not save ${handoverStartName(booking.handover).toLowerCase()} and ${handoverEndName(booking.handover).toLowerCase()}.`,
      );
      return null;
    } finally {
      setBusy(false);
    }
  }

  return (
    <QuoteContext.Provider
      value={{
        booking,
        disabled,
        busy,
        hideSave,
        deliveryDate,
        pickupDate,
        deliveryTime,
        pickupTime,
        deliveryDraft,
        pickupDraft,
        days,
        storePickup,
        deliveryTimeId,
        pickupTimeId,
        setDeliveryDate,
        setPickupDate,
        setDeliveryTime,
        setPickupTime,
        setDeliveryDraft,
        setPickupDraft,
        save,
      }}
    >
      {children}
    </QuoteContext.Provider>
  );
}

export function BookingQuoteDates() {
  const quote = useQuote();
  return (
    <div className={styles.picker}>
      <p className={catalog.note}>
        {quote.storePickup
          ? "Set pickup and dropoff times before confirm. Rental and deposit stay locked."
          : "Set delivery and pickup times before confirm. Rental and deposit stay locked."}
      </p>
      <BookingDates
        appearance="boxes"
        handover={quote.booking.handover}
        start={quote.deliveryDate}
        end={quote.pickupDate}
        onChange={(next) => {
          quote.setDeliveryDate(next.start);
          quote.setPickupDate(next.end);
        }}
      />
      <div className={styles.timeRow}>
        <label className={catalog.label}>
          <span id={quote.deliveryTimeId}>{handoverStartName(quote.booking.handover)} time</span>
          <BookingTimePicker
            labelledBy={quote.deliveryTimeId}
            value={quote.deliveryTime}
            disabled={quote.disabled || quote.busy}
            onChange={quote.setDeliveryTime}
          />
        </label>
        <label className={catalog.label}>
          <span id={quote.pickupTimeId}>{handoverEndName(quote.booking.handover)} time</span>
          <BookingTimePicker
            labelledBy={quote.pickupTimeId}
            value={quote.pickupTime}
            disabled={quote.disabled || quote.busy}
            onChange={quote.setPickupTime}
          />
        </label>
      </div>
      <p className={catalog.note}>Handover {handoverLabel(quote.booking.handover)}. Locked after create.</p>
      <p className={catalog.note}>{quote.days ? `${quote.days} days` : "Choose dates"}</p>
    </div>
  );
}

export function BookingQuoteSave() {
  const quote = useQuote();
  if (quote.hideSave || quote.storePickup) return null;
  return (
    <div className={catalog.formActions}>
      <button type="button" className={catalog.ghost} disabled={quote.disabled || quote.busy} onClick={() => void quote.save()}>
        {quote.busy ? "Saving…" : quote.storePickup ? "Save pickup & dropoff" : "Save delivery"}
      </button>
    </div>
  );
}

export function BookingQuotePrices() {
  const quote = useQuote();
  if (quote.storePickup) {
    return <p className={catalog.note}>Store pickup has no pickup or dropoff price.</p>;
  }
  return (
    <div className={styles.priceStack}>
      <label className={catalog.label}>
        Delivery
        <input
          className={catalog.input}
          inputMode="decimal"
          value={quote.deliveryDraft}
          disabled={quote.disabled || quote.busy}
          onChange={(event) => quote.setDeliveryDraft(event.target.value)}
        />
      </label>
      <label className={catalog.label}>
        Pickup
        <input
          className={catalog.input}
          inputMode="decimal"
          value={quote.pickupDraft}
          disabled={quote.disabled || quote.busy}
          onChange={(event) => quote.setPickupDraft(event.target.value)}
        />
      </label>
    </div>
  );
}

export const BookingQuote = forwardRef<
  BookingQuoteHandle,
  {
    booking: BookingDoc;
    disabled?: boolean;
    hideSave?: boolean;
    onSaved?: (booking: BookingDoc) => Promise<void> | void;
    onError: (message: string) => void;
  }
>(function BookingQuote({ booking, disabled, hideSave, onSaved, onError }, ref) {
  return (
    <BookingQuoteProvider booking={booking} disabled={disabled} hideSave={hideSave} onSaved={onSaved} onError={onError}>
      <BookingQuoteBody quoteRef={ref} />
    </BookingQuoteProvider>
  );
});

function BookingQuoteBody({ quoteRef }: { quoteRef: ForwardedRef<BookingQuoteHandle> }) {
  const quote = useQuote();
  useImperativeHandle(quoteRef, () => ({ save: quote.save }));
  return (
    <>
      <BookingQuoteDates />
      <BookingQuotePrices />
      <BookingQuoteSave />
    </>
  );
}
