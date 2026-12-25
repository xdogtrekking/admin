"use client";

import { useEffect, useState } from "react";
import {
  confirmOfflineBooking,
  markOfflineDelivered,
  markOfflineReturned,
  parseMoneyInput,
  rupees,
  type BookingDoc,
  type BookingStatus,
} from "@/lib/bookings";
import catalog from "@/components/catalog/shared/catalog.module.css";
import { BookingStatusStepper, nextOfflineStatus } from "./BookingStatus";
import styles from "./bookings.module.css";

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
  const [target, setTarget] = useState<BookingStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState(booking.status === "pending" ? "UPI" : "");
  const [photos, setPhotos] = useState<File[]>([]);
  const [personName, setPersonName] = useState("");
  const [personPhone, setPersonPhone] = useState("");
  const [personAlt, setPersonAlt] = useState("");
  const [assetTags, setAssetTags] = useState("");
  const [returnAmount, setReturnAmount] = useState(
    booking.totalPrices.security > 0 ? String(booking.totalPrices.security) : "",
  );
  const [returnExternalId, setReturnExternalId] = useState("");

  useEffect(() => {
    setTarget(null);
    setPhotos([]);
    setNotes(booking.status === "pending" ? "UPI" : "");
    setPersonName("");
    setPersonPhone("");
    setPersonAlt("");
    setAssetTags("");
    setReturnAmount(booking.totalPrices.security > 0 ? String(booking.totalPrices.security) : "");
    setReturnExternalId("");
  }, [booking.id, booking.status, booking.totalPrices.security]);

  const open = Boolean(next && target === next);

  async function save() {
    if (!next || target !== next) return;
    const staffId = await recordedBy();
    if (!staffId) {
      onError("This phone cannot update a booking.");
      return;
    }
    setBusy(true);
    try {
      if (next === "confirmed") {
        await confirmOfflineBooking({
          booking,
          recordedBy: staffId,
          photos,
          notes: notes.trim() || undefined,
        });
        await onConfirmed?.();
      } else if (next === "delivered") {
        await markOfflineDelivered({
          booking,
          recordedBy: staffId,
          person: { name: personName, phone: personPhone, alternate: personAlt },
          assetTags,
          notes,
          photos,
        });
      } else if (next === "returned") {
        let refundAmount: number | null = null;
        if (booking.totalPrices.security > 0) {
          const parsed = parseMoneyInput(returnAmount);
          if (!parsed.ok) throw new Error(parsed.error);
          refundAmount = parsed.value;
        }
        await markOfflineReturned({
          booking,
          recordedBy: staffId,
          refundAmount,
          refundExternalId: returnExternalId,
          notes: notes.trim() || "returned",
          photos,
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
      {open && next ? (
        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Move to {next}</h3>
          {next === "confirmed" ? (
            <p className={catalog.note}>Check overlapping dates before confirm. The product does not block confirm.</p>
          ) : null}
          {next === "delivered" ? (
            <p className={catalog.note}>Link a delivery person before delivered. Asset tags stay on this audit.</p>
          ) : null}
          {next === "returned" ? (
            <>
              <p className={catalog.note}>Balance is the deposit collected at confirm. Late fee is parked and is not charged here.</p>
              <p className={styles.hitMeta}>
                Rental {rupees(booking.totalPrices.rental)} · Delivery {rupees(booking.totalPrices.delivery)} · Pickup{" "}
                {rupees(booking.totalPrices.pickup)} · Deposit {rupees(booking.totalPrices.security)}
              </p>
            </>
          ) : null}
          <div className={catalog.fields}>
            {next === "delivered" ? (
              <>
                <label className={catalog.label}>
                  Delivery person
                  <input
                    className={catalog.input}
                    value={personName}
                    disabled={busy}
                    onChange={(event) => setPersonName(event.target.value)}
                  />
                </label>
                <label className={catalog.label}>
                  Phone
                  <input
                    className={catalog.input}
                    value={personPhone}
                    disabled={busy}
                    onChange={(event) => setPersonPhone(event.target.value)}
                  />
                </label>
                <label className={catalog.label}>
                  Alternate phone
                  <input
                    className={catalog.input}
                    value={personAlt}
                    disabled={busy}
                    onChange={(event) => setPersonAlt(event.target.value)}
                  />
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
            {next === "returned" && booking.totalPrices.security > 0 ? (
              <>
                <label className={catalog.label}>
                  Deposit refund
                  <input
                    className={catalog.input}
                    inputMode="decimal"
                    value={returnAmount}
                    disabled={busy}
                    onChange={(event) => setReturnAmount(event.target.value)}
                  />
                </label>
                <label className={catalog.label}>
                  Refund id
                  <input
                    className={catalog.input}
                    value={returnExternalId}
                    disabled={busy}
                    onChange={(event) => setReturnExternalId(event.target.value)}
                  />
                </label>
              </>
            ) : null}
            {next === "returned" && booking.totalPrices.security <= 0 ? (
              <p className={catalog.note}>No deposit, so no refund is written.</p>
            ) : null}
            <label className={catalog.label}>
              Notes (optional)
              <input className={catalog.input} value={notes} disabled={busy} onChange={(event) => setNotes(event.target.value)} />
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
          <div className={catalog.formActions}>
            <button type="button" className={catalog.primary} disabled={busy} onClick={() => void save()}>
              {busy ? "Saving…" : `Move to ${next}`}
            </button>
            <button type="button" className={catalog.ghost} disabled={busy} onClick={() => setTarget(null)}>
              Not now
            </button>
          </div>
        </section>
      ) : null}
    </>
  );
}
