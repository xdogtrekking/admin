"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import {
  confirmOfflineBooking,
  markOfflineCancelled,
  markOfflineCompleted,
  markOfflineDelivered,
  markOfflineReturned,
  markRequestedPending,
  refundOnlineConfirmedCancel,
  OFFLINE_PAYMENT_METHODS,
  parseMoneyInput,
  type BookingDoc,
  type BookingStatus,
  type OfflinePaymentMethod,
} from "@/lib/bookings";
import { OptionMenu } from "@/components/OptionMenu";
import catalog from "@/components/catalog/shared/catalog.module.css";
import { BookingStatusStepper, nextBookingStatus } from "./BookingStatus";
import styles from "./bookings.module.css";

type Transition = BookingStatus;

export function BookingStatusActions({
  booking,
  recordedBy,
  onDone,
  onConfirmed,
  onError,
}: {
  booking: BookingDoc;
  recordedBy: () => Promise<string>;
  onDone: () => Promise<void>;
  onConfirmed?: () => Promise<void>;
  onError: (message: string) => void;
}) {
  const next = nextBookingStatus(booking.type, booking.status);
  const canCancel = booking.status === "requested" || booking.status === "pending" || booking.status === "confirmed";
  const [target, setTarget] = useState<Transition | null>(null);
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState("");
  const [photos, setPhotos] = useState<File[]>([]);
  const [method, setMethod] = useState<OfflinePaymentMethod>("upi");
  const [refundAmount, setRefundAmount] = useState("");
  const [refundExternalId, setRefundExternalId] = useState("");
  const titleId = useId();
  const methodId = useId();
  const dismissRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setTarget(null);
    setPhotos([]);
    setNotes("");
    setMethod("upi");
    setRefundAmount("");
    setRefundExternalId("");
  }, [booking.id, booking.status]);

  useEffect(() => {
    if (!target) return;
    dismissRef.current?.focus();
    function onKey(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape" && !busy) setTarget(null);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [target, busy]);

  function trap(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Tab") return;
    const nodes = event.currentTarget.querySelectorAll<HTMLElement>("button, input, textarea, [href]");
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (!first || !last) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  async function save() {
    if (!target) return;
    const staffId = await recordedBy();
    if (!staffId) {
      onError("This phone cannot update a booking.");
      return;
    }
    setBusy(true);
    try {
      const noteText = notes.trim() || undefined;
      if (target === "pending") {
        await markRequestedPending({
          booking,
          recordedBy: staffId,
          notes: noteText,
          photos,
        });
      } else if (target === "confirmed") {
        await confirmOfflineBooking({
          booking,
          recordedBy: staffId,
          method,
          photos,
          notes: noteText,
        });
        await onConfirmed?.();
      } else if (target === "delivered") {
        await markOfflineDelivered({
          booking,
          recordedBy: staffId,
          person: { name: "", phone: "", alternate: "" },
          assetTags: "",
          notes: noteText,
          photos,
        });
      } else if (target === "returned") {
        await markOfflineReturned({
          booking,
          recordedBy: staffId,
          refundAmount: null,
          notes: notes.trim(),
          photos,
        });
      } else if (target === "completed") {
        let amount: number | null = null;
        if (booking.totalPrices.security > 0 && refundAmount.trim()) {
          const parsed = parseMoneyInput(refundAmount);
          if (!parsed.ok) throw new Error(parsed.error);
          amount = parsed.value;
        }
        await markOfflineCompleted({
          booking,
          recordedBy: staffId,
          notes: noteText,
          photos,
          refundAmount: amount,
          refundExternalId,
        });
      } else if (target === "cancelled") {
        if (booking.type === "online" && booking.status === "confirmed") {
          const parsed = parseMoneyInput(refundAmount);
          if (!parsed.ok) throw new Error(parsed.error);
          await refundOnlineConfirmedCancel({
            booking,
            amount: parsed.value,
            notes: noteText,
          });
        } else {
          let amount: number | null = null;
          if (booking.type === "offline" && booking.status === "confirmed" && refundAmount.trim()) {
            const parsed = parseMoneyInput(refundAmount);
            if (!parsed.ok) throw new Error(parsed.error);
            amount = parsed.value;
          }
          await markOfflineCancelled({
            booking,
            recordedBy: staffId,
            notes: noteText,
            photos,
            refundAmount: amount,
            refundExternalId,
          });
        }
      }
      setTarget(null);
      await onDone();
    } catch (error) {
      onError(error instanceof Error ? error.message : "Could not update this booking.");
    } finally {
      setBusy(false);
    }
  }

  const collectRefund =
    (target === "completed" && booking.totalPrices.security > 0) || (target === "cancelled" && booking.status === "confirmed");
  const refundRequired = target === "cancelled" && booking.type === "online" && booking.status === "confirmed";

  return (
    <>
      <BookingStatusStepper
        type={booking.type}
        status={booking.status}
        paid={Boolean(booking.payment)}
        next={next}
        onNext={(status) => {
          if (status !== next) return;
          setTarget(status);
        }}
        busy={busy}
      />
      {canCancel ? (
        <div className={catalog.formActions}>
          <button type="button" className={catalog.ghost} disabled={busy} onClick={() => setTarget("cancelled")}>
            Cancel booking
          </button>
        </div>
      ) : null}
      {target ? (
        <div
          className={catalog.confirmScrim}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !busy) setTarget(null);
          }}
        >
          <div className={catalog.confirm} role="dialog" aria-modal="true" aria-labelledby={titleId} onKeyDown={trap}>
            <h2 id={titleId} className={catalog.confirmTitle}>
              Move to {target}
            </h2>
            {target === "pending" ? <p className={catalog.note}>Check stock, then set pending.</p> : null}
            {target === "confirmed" ? (
              <p className={catalog.note}>Check overlapping dates before confirm. The product does not block confirm.</p>
            ) : null}
            {refundRequired ? (
              <p className={catalog.note}>Online confirmed cancel refund is partial, full, or zero, through the payment gateway.</p>
            ) : null}
            {target === "cancelled" && booking.type === "offline" && booking.status === "confirmed" ? (
              <p className={catalog.note}>Offline confirmed cancel refund is optional: partial, full, or none.</p>
            ) : null}
            <div className={catalog.fields}>
              {target === "confirmed" && booking.type === "offline" ? (
                <label className={catalog.label}>
                  <span id={methodId}>Payment method</span>
                  <OptionMenu
                    labelledBy={methodId}
                    value={method}
                    options={OFFLINE_PAYMENT_METHODS}
                    disabled={busy}
                    onChange={(value) => setMethod(value as OfflinePaymentMethod)}
                  />
                </label>
              ) : null}
              {collectRefund ? (
                <>
                  <label className={catalog.label}>
                    {refundRequired ? "Refund amount" : "Refund amount (optional)"}
                    <input
                      className={catalog.input}
                      inputMode="decimal"
                      value={refundAmount}
                      disabled={busy}
                      onChange={(event) => setRefundAmount(event.target.value)}
                    />
                  </label>
                  {refundRequired ? null : (
                    <label className={catalog.label}>
                      Refund id
                      <input
                        className={catalog.input}
                        value={refundExternalId}
                        disabled={busy}
                        onChange={(event) => setRefundExternalId(event.target.value)}
                      />
                    </label>
                  )}
                </>
              ) : null}
              {target === "completed" && booking.totalPrices.security <= 0 ? (
                <p className={catalog.note}>No deposit, so no refund is written.</p>
              ) : null}
              <label className={catalog.label}>
                Notes (optional)
                <textarea
                  className={catalog.textarea}
                  value={notes}
                  disabled={busy}
                  rows={4}
                  onChange={(event) => setNotes(event.target.value)}
                />
              </label>
              <label className={catalog.label}>
                Assets (optional)
                <input
                  className={catalog.fileInput}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  disabled={busy}
                  onChange={(event) => setPhotos(Array.from(event.target.files ?? []).slice(0, 4))}
                />
              </label>
            </div>
            <div className={catalog.confirmActions}>
              <button ref={dismissRef} type="button" className={catalog.confirmCancel} disabled={busy} onClick={() => setTarget(null)}>
                Close
              </button>
              <button type="button" className={catalog.confirmGo} disabled={busy} onClick={() => void save()}>
                {busy ? "Saving…" : "Confirm"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
