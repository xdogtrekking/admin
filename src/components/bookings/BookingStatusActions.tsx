"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import {
  cancelRefundSlice,
  confirmOfflineBooking,
  depositRefundSlice,
  markOfflineCancelled,
  markOfflineCompleted,
  markOfflineDelivered,
  markOfflineReturned,
  markRequestedPending,
  refundOnlineConfirmedCancel,
  resolveRefundAmount,
  OFFLINE_PAYMENT_METHODS,
  REFUND_CHOICES,
  type BookingDoc,
  type BookingStatus,
  type OfflinePaymentMethod,
  type RefundChoice,
} from "@/lib/bookings";
import { OptionMenu } from "@/components/OptionMenu";
import catalog from "@/components/catalog/shared/catalog.module.css";
import { BookingStatusStepper, nextBookingStatus } from "./BookingStatus";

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
  const [refundType, setRefundType] = useState<RefundChoice>("none");
  const [refundAmount, setRefundAmount] = useState("");
  const [refundExternalId, setRefundExternalId] = useState("");
  const titleId = useId();
  const methodId = useId();
  const refundTypeId = useId();
  const dismissRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setTarget(null);
    setPhotos([]);
    setNotes("");
    setMethod("upi");
    setRefundType("none");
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

  const refundSlice =
    target === "completed" ? depositRefundSlice(booking) : target === "cancelled" && booking.status === "confirmed" ? cancelRefundSlice(booking) : 0;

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
        const amount = booking.totalPrices.security > 0 ? resolveRefundAmount(refundType, refundAmount, depositRefundSlice(booking)) : null;
        await markOfflineCompleted({
          booking,
          recordedBy: staffId,
          notes: noteText,
          photos,
          refundAmount: amount,
          refundExternalId,
        });
      } else if (target === "cancelled") {
        if (booking.status === "confirmed") {
          const amount = resolveRefundAmount(refundType, refundAmount, cancelRefundSlice(booking));
          if (booking.type === "online" && amount != null) {
            await refundOnlineConfirmedCancel({
              booking,
              amount,
              notes: noteText,
            });
          } else {
            await markOfflineCancelled({
              booking,
              recordedBy: staffId,
              notes: noteText,
              photos,
              refundAmount: amount,
              refundExternalId,
            });
          }
        } else {
          await markOfflineCancelled({
            booking,
            recordedBy: staffId,
            notes: noteText,
            photos,
            refundAmount: null,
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
  const showRefundAmount = collectRefund && (refundType === "partial" || refundType === "full");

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
            {collectRefund ? <p className={catalog.note}>Refund is none, partial, or full. Amount appears only for partial or full.</p> : null}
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
                    <span id={refundTypeId}>Refund type</span>
                    <OptionMenu
                      labelledBy={refundTypeId}
                      value={refundType}
                      options={REFUND_CHOICES}
                      disabled={busy}
                      onChange={(value) => {
                        const nextType = value as RefundChoice;
                        setRefundType(nextType);
                        if (nextType === "full") setRefundAmount(String(refundSlice));
                        if (nextType === "none") setRefundAmount("");
                      }}
                    />
                  </label>
                  {showRefundAmount ? (
                    <label className={catalog.label}>
                      Refund amount
                      <input
                        className={catalog.input}
                        inputMode="decimal"
                        value={refundAmount}
                        disabled={busy}
                        onChange={(event) => setRefundAmount(event.target.value)}
                      />
                    </label>
                  ) : null}
                  {showRefundAmount && !(booking.type === "online" && booking.status === "confirmed" && target === "cancelled") ? (
                    <label className={catalog.label}>
                      Refund id
                      <input
                        className={catalog.input}
                        value={refundExternalId}
                        disabled={busy}
                        onChange={(event) => setRefundExternalId(event.target.value)}
                      />
                    </label>
                  ) : null}
                </>
              ) : null}
              {target === "completed" && booking.totalPrices.security <= 0 ? (
                <p className={catalog.note}>No deposit, so the refund type is none.</p>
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
