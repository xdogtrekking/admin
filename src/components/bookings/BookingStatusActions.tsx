"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import {
  confirmOfflineBooking,
  markOfflineCancelled,
  markOfflineCompleted,
  markOfflineDelivered,
  markOfflineReturned,
  OFFLINE_PAYMENT_METHODS,
  parseMoneyInput,
  rupees,
  type BookingDoc,
  type BookingStatus,
  type OfflinePaymentMethod,
} from "@/lib/bookings";
import { OptionMenu } from "@/components/OptionMenu";
import catalog from "@/components/catalog/shared/catalog.module.css";
import { BookingStatusStepper, nextOfflineStatus } from "./BookingStatus";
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
  const next = booking.type === "offline" ? nextOfflineStatus(booking.status) : null;
  const canCancel = booking.type === "offline" && (booking.status === "pending" || booking.status === "confirmed");
  const [target, setTarget] = useState<Transition | null>(null);
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState("");
  const [photos, setPhotos] = useState<File[]>([]);
  const [method, setMethod] = useState<OfflinePaymentMethod>("upi");
  const [personName, setPersonName] = useState("");
  const [personPhone, setPersonPhone] = useState("");
  const [personAlt, setPersonAlt] = useState("");
  const [assetTags, setAssetTags] = useState("");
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
    setPersonName("");
    setPersonPhone("");
    setPersonAlt("");
    setAssetTags("");
    setRefundAmount(booking.totalPrices.security > 0 ? String(booking.totalPrices.security) : "");
    setRefundExternalId("");
  }, [booking.id, booking.status, booking.totalPrices.security]);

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
    const nodes = event.currentTarget.querySelectorAll<HTMLElement>("button, input, [href]");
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
      if (target === "confirmed") {
        await confirmOfflineBooking({
          booking,
          recordedBy: staffId,
          method,
          photos,
          notes: notes.trim() || undefined,
        });
        await onConfirmed?.();
      } else if (target === "delivered") {
        await markOfflineDelivered({
          booking,
          recordedBy: staffId,
          person: { name: personName, phone: personPhone, alternate: personAlt },
          assetTags,
          notes,
          photos,
        });
      } else if (target === "returned") {
        let amount: number | null = null;
        if (booking.totalPrices.security > 0) {
          const parsed = parseMoneyInput(refundAmount);
          if (!parsed.ok) throw new Error(parsed.error);
          amount = parsed.value;
        }
        await markOfflineReturned({
          booking,
          recordedBy: staffId,
          refundAmount: amount,
          refundExternalId,
          notes: notes.trim() || "returned",
          photos,
        });
      } else if (target === "completed") {
        await markOfflineCompleted({
          booking,
          recordedBy: staffId,
          notes: notes.trim() || undefined,
          photos,
        });
      } else if (target === "cancelled") {
        let amount: number | null = null;
        if (booking.status === "confirmed" && refundAmount.trim()) {
          const parsed = parseMoneyInput(refundAmount);
          if (!parsed.ok) throw new Error(parsed.error);
          amount = parsed.value;
        }
        await markOfflineCancelled({
          booking,
          recordedBy: staffId,
          notes: notes.trim() || undefined,
          photos: booking.status === "pending" ? undefined : photos,
          refundAmount: amount,
          refundExternalId,
        });
      }
      setTarget(null);
      await onDone();
    } catch (error) {
      onError(error instanceof Error ? error.message : "Could not update this booking.");
    } finally {
      setBusy(false);
    }
  }

  const collectAssets = target !== "cancelled" || booking.status === "confirmed";
  const collectRefund =
    (target === "returned" && booking.totalPrices.security > 0) || (target === "cancelled" && booking.status === "confirmed");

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
          <div
            className={catalog.confirm}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            onKeyDown={trap}
          >
            <h2 id={titleId} className={catalog.confirmTitle}>
              Move to {target}
            </h2>
            {target === "confirmed" ? (
              <p className={catalog.note}>Check overlapping dates before confirm. The product does not block confirm.</p>
            ) : null}
            {target === "delivered" ? (
              <p className={catalog.note}>Link a delivery person before delivered. Asset tags stay on this audit.</p>
            ) : null}
            {target === "returned" ? (
              <>
                <p className={catalog.note}>Balance is the deposit collected at confirm. Late fee is parked and is not charged here.</p>
                <p className={styles.hitMeta}>
                  Rental {rupees(booking.totalPrices.rental)} · Delivery {rupees(booking.totalPrices.delivery)} · Pickup{" "}
                  {rupees(booking.totalPrices.pickup)} · Deposit {rupees(booking.totalPrices.security)}
                </p>
              </>
            ) : null}
            {target === "cancelled" && booking.status === "pending" ? (
              <p className={catalog.note}>Cancel from pending writes no refund and needs no documents.</p>
            ) : null}
            <div className={catalog.fields}>
              {target === "confirmed" ? (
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
              {target === "delivered" ? (
                <>
                  <label className={catalog.label}>
                    Delivery person
                    <input className={catalog.input} value={personName} disabled={busy} onChange={(event) => setPersonName(event.target.value)} />
                  </label>
                  <label className={catalog.label}>
                    Phone
                    <input className={catalog.input} value={personPhone} disabled={busy} onChange={(event) => setPersonPhone(event.target.value)} />
                  </label>
                  <label className={catalog.label}>
                    Alternate phone
                    <input className={catalog.input} value={personAlt} disabled={busy} onChange={(event) => setPersonAlt(event.target.value)} />
                  </label>
                  <label className={catalog.label}>
                    Asset tags
                    <input
                      className={catalog.input}
                      value={assetTags}
                      disabled={busy}
                      placeholder="One tag per reserved size"
                      onChange={(event) => setAssetTags(event.target.value)}
                    />
                  </label>
                </>
              ) : null}
              {collectRefund ? (
                <>
                  <label className={catalog.label}>
                    {target === "returned" ? "Deposit refund" : "Refund amount (optional)"}
                    <input
                      className={catalog.input}
                      inputMode="decimal"
                      value={refundAmount}
                      disabled={busy}
                      onChange={(event) => setRefundAmount(event.target.value)}
                    />
                  </label>
                  <label className={catalog.label}>
                    Refund id
                    <input
                      className={catalog.input}
                      value={refundExternalId}
                      disabled={busy}
                      onChange={(event) => setRefundExternalId(event.target.value)}
                    />
                  </label>
                </>
              ) : null}
              {target === "returned" && booking.totalPrices.security <= 0 ? (
                <p className={catalog.note}>No deposit, so no refund is written.</p>
              ) : null}
              {target !== "cancelled" || booking.status === "confirmed" || booking.status === "pending" ? (
                <label className={catalog.label}>
                  Notes {target === "returned" ? "" : "(optional)"}
                  <input className={catalog.input} value={notes} disabled={busy} onChange={(event) => setNotes(event.target.value)} />
                </label>
              ) : null}
              {collectAssets ? (
                <label className={catalog.label}>
                  Assets {target === "confirmed" ? "" : "(optional)"}
                  <input
                    className={catalog.fileInput}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    multiple
                    disabled={busy}
                    onChange={(event) => setPhotos(Array.from(event.target.files ?? []).slice(0, 4))}
                  />
                </label>
              ) : null}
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
