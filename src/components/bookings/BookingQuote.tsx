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
  isBuyBooking,
  isStorePickup,
  pickupForHandover,
  parseMoneyInput,
  rentalDays,
  rentalWithinLimit,
  savePreConfirmQuote,
  type BookingDoc,
} from "@/lib/bookings";
import catalog from "@/components/catalog/shared/catalog.module.css";
import { DayPicker } from "@/components/DayPicker";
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
  securityDraft: string;
  days: number | null;
  storePickup: boolean;
  deliveryTimeId: string;
  pickupTimeId: string;
  deliveryDateId: string;
  setDeliveryDate: (value: string) => void;
  setPickupDate: (value: string) => void;
  setDeliveryTime: (value: string) => void;
  setPickupTime: (value: string) => void;
  setDeliveryDraft: (value: string) => void;
  setPickupDraft: (value: string) => void;
  setSecurityDraft: (value: string) => void;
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
  hidePrices = false,
  onSaved,
  onError,
  children,
}: {
  booking: BookingDoc;
  disabled?: boolean;
  hideSave?: boolean;
  hidePrices?: boolean;
  onSaved?: (booking: BookingDoc) => Promise<void> | void;
  onError: (message: string) => void;
  children: ReactNode;
}) {
  const deliveryTimeId = useId();
  const pickupTimeId = useId();
  const deliveryDateId = useId();
  const buy = isBuyBooking(booking);
  const [deliveryDate, setDeliveryDate] = useState(bookingIsoToCalendarDate(booking.deliveryDate));
  const [pickupDate, setPickupDate] = useState(buy ? "" : bookingIsoToCalendarDate(booking.pickupDate));
  const [deliveryTime, setDeliveryTime] = useState(bookingHandoverTime(booking.deliveryDate));
  const [pickupTime, setPickupTime] = useState(buy ? "" : bookingHandoverTime(booking.pickupDate));
  const [deliveryDraft, setDeliveryDraft] = useState(String(booking.totalPrices.delivery));
  const [pickupDraft, setPickupDraft] = useState(buy ? "0" : String(booking.totalPrices.pickup));
  const [securityDraft, setSecurityDraft] = useState(buy ? "0" : String(booking.totalPrices.security));
  const [busy, setBusy] = useState(false);
  const days = buy ? null : rentalDays(deliveryDate, pickupDate);
  const storePickup = isStorePickup(booking.handover);

  useEffect(() => {
    setDeliveryDate(bookingIsoToCalendarDate(booking.deliveryDate));
    setPickupDate(isBuyBooking(booking) ? "" : bookingIsoToCalendarDate(booking.pickupDate));
    setDeliveryTime(bookingHandoverTime(booking.deliveryDate));
    setPickupTime(isBuyBooking(booking) ? "" : bookingHandoverTime(booking.pickupDate));
    setDeliveryDraft(String(booking.totalPrices.delivery));
    setPickupDraft(isBuyBooking(booking) ? "0" : String(booking.totalPrices.pickup));
    setSecurityDraft(isBuyBooking(booking) ? "0" : String(booking.totalPrices.security));
  }, [booking]);

  async function save(): Promise<BookingDoc | null> {
    const startName = handoverStartName(booking.handover).toLowerCase();
    const endName = handoverEndName(booking.handover).toLowerCase();
    if (buy) {
      if (!deliveryDate) {
        onError("Choose a delivery date.");
        return null;
      }
      if (!isBookingTime(deliveryTime)) {
        onError(`Choose delivery time from ${bookingHoursRangeLabel()}.`);
        return null;
      }
    } else if (!deliveryDate || !pickupDate || days == null || !rentalWithinLimit(deliveryDate, pickupDate)) {
      onError(`Choose ${startName} and ${endName} dates.`);
      return null;
    } else if (!isBookingTime(deliveryTime) || !isBookingTime(pickupTime)) {
      onError(`Choose ${startName} and ${endName} times from ${bookingHoursRangeLabel()}.`);
      return null;
    } else if (deliveryDate === pickupDate && pickupTime < deliveryTime) {
      onError(`${handoverEndName(booking.handover)} time must be on or after ${startName} time.`);
      return null;
    }
    const delivery = hidePrices
      ? { ok: true as const, value: booking.totalPrices.delivery }
      : storePickup
        ? { ok: true as const, value: 0 }
        : parseMoneyInput(deliveryDraft);
    const pickup = hidePrices
      ? { ok: true as const, value: isBuyBooking(booking) ? 0 : booking.totalPrices.pickup }
      : buy || storePickup
        ? { ok: true as const, value: 0 }
        : parseMoneyInput(pickupDraft);
    const security = hidePrices
      ? { ok: true as const, value: isBuyBooking(booking) ? 0 : booking.totalPrices.security }
      : buy
        ? { ok: true as const, value: 0 }
        : parseMoneyInput(securityDraft);
    if (!delivery.ok) {
      onError(delivery.error);
      return null;
    }
    if (!pickup.ok) {
      onError(pickup.error);
      return null;
    }
    if (!security.ok) {
      onError(security.error);
      return null;
    }
    setBusy(true);
    try {
      const next = await savePreConfirmQuote(
        buy
          ? {
              booking,
              deliveryDate: calendarDateToBookingIso(deliveryDate, deliveryTime),
              delivery: deliveryForHandover(booking.handover, delivery.value),
            }
          : {
              booking,
              deliveryDate: calendarDateToBookingIso(deliveryDate, deliveryTime),
              pickupDate: calendarDateToBookingIso(pickupDate, pickupTime),
              days: days ?? 0,
              delivery: deliveryForHandover(booking.handover, delivery.value),
              pickup: pickupForHandover(booking.handover, pickup.value),
              security: security.value,
            },
      );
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
        securityDraft,
        days,
        storePickup,
        deliveryTimeId,
        pickupTimeId,
        deliveryDateId,
        setDeliveryDate,
        setPickupDate,
        setDeliveryTime,
        setPickupTime,
        setDeliveryDraft,
        setPickupDraft,
        setSecurityDraft,
        save,
      }}
    >
      {children}
    </QuoteContext.Provider>
  );
}

export function BookingQuoteDates() {
  const quote = useQuote();
  const buy = isBuyBooking(quote.booking);
  return (
    <div className={styles.picker}>
      <p className={catalog.note}>
        {buy
          ? "Set delivery time before confirm. Sale stays locked."
          : quote.storePickup
            ? "Set pickup and dropoff times before confirm. Rental stays locked."
            : "Set delivery and pickup times before confirm. Rental stays locked."}
      </p>
      {buy ? (
        <label className={catalog.label}>
          <span id={quote.deliveryDateId}>Delivery</span>
          <DayPicker labelledBy={quote.deliveryDateId} value={quote.deliveryDate || null} onChange={quote.setDeliveryDate} />
        </label>
      ) : (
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
      )}
      <div className={styles.timeRow}>
        <label className={catalog.label}>
          <span id={quote.deliveryTimeId}>Delivery Time</span>
          <BookingTimePicker
            labelledBy={quote.deliveryTimeId}
            value={quote.deliveryTime}
            disabled={quote.disabled || quote.busy}
            onChange={quote.setDeliveryTime}
          />
        </label>
        {buy ? null : (
          <label className={catalog.label}>
            <span id={quote.pickupTimeId}>Pickup Time</span>
            <BookingTimePicker
              labelledBy={quote.pickupTimeId}
              value={quote.pickupTime}
              disabled={quote.disabled || quote.busy}
              onChange={quote.setPickupTime}
            />
          </label>
        )}
      </div>
      <p className={catalog.note}>Handover {handoverLabel(quote.booking.handover)}. Locked after create.</p>
      {buy ? null : <p className={catalog.note}>{quote.days ? `${quote.days} days` : "Choose dates"}</p>}
    </div>
  );
}

export function BookingQuoteSave() {
  const quote = useQuote();
  if (quote.hideSave || (quote.storePickup && isBuyBooking(quote.booking))) return null;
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
  const buy = isBuyBooking(quote.booking);
  return (
    <div className={styles.priceStack}>
      {quote.storePickup ? (
        <p className={catalog.note}>{buy ? "Store pickup has no delivery price." : "Store pickup has no pickup or dropoff price."}</p>
      ) : (
        <>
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
          {buy ? null : (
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
          )}
        </>
      )}
      {buy ? null : (
        <label className={catalog.label}>
          Security deposit
          <input
            className={catalog.input}
            inputMode="decimal"
            value={quote.securityDraft}
            disabled={quote.disabled || quote.busy}
            onChange={(event) => quote.setSecurityDraft(event.target.value)}
          />
        </label>
      )}
    </div>
  );
}

export const BookingQuote = forwardRef<
  BookingQuoteHandle,
  {
    booking: BookingDoc;
    disabled?: boolean;
    hideSave?: boolean;
    hidePrices?: boolean;
    onSaved?: (booking: BookingDoc) => Promise<void> | void;
    onError: (message: string) => void;
  }
>(function BookingQuote({ booking, disabled, hideSave, hidePrices, onSaved, onError }, ref) {
  return (
    <BookingQuoteProvider
      booking={booking}
      disabled={disabled}
      hideSave={hideSave}
      hidePrices={hidePrices}
      onSaved={onSaved}
      onError={onError}
    >
      <BookingQuoteBody quoteRef={ref} hidePrices={hidePrices} />
    </BookingQuoteProvider>
  );
});

function BookingQuoteBody({ quoteRef, hidePrices = false }: { quoteRef: ForwardedRef<BookingQuoteHandle>; hidePrices?: boolean }) {
  const quote = useQuote();
  useImperativeHandle(quoteRef, () => ({ save: quote.save }));
  return (
    <>
      <BookingQuoteDates />
      {hidePrices ? null : <BookingQuotePrices />}
      <BookingQuoteSave />
    </>
  );
}
