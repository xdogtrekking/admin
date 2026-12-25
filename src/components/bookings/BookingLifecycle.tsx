"use client";

import { useState } from "react";
import { markOfflineCancelled, recordOfflinePickup, rupees, type BookingDoc } from "@/lib/bookings";
import catalog from "@/components/catalog/shared/catalog.module.css";
import styles from "./bookings.module.css";

export function BookingLifecycle({
  booking,
  recordedBy,
  onDone,
  onError,
}: {
  booking: BookingDoc;
  recordedBy: () => Promise<string>;
  onDone: () => Promise<void>;
  onError: (message: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [pickupNotes, setPickupNotes] = useState("pickup");
  const [pickupPhotos, setPickupPhotos] = useState<File[]>([]);

  const offline = booking.type === "offline";
  const canPickup = offline && (booking.status === "confirmed" || booking.status === "delivered");
  const canCancel = offline && booking.status === "confirmed";
  const showRefund = booking.status === "cancelled" || booking.status === "refunded" || Boolean(booking.refund);

  if (!offline) return null;
  if (!canPickup && !canCancel && !showRefund) return null;

  return (
    <>
      {showRefund ? (
        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Cancel & refund</h3>
          <p className={styles.hitMeta}>
            Status {booking.status}
            {booking.refund ? ` · refund ${rupees(booking.refund.amount)}` : ""}
          </p>
          {booking.refund?.externalId ? <p className={styles.hitMeta}>{booking.refund.externalId}</p> : null}
        </section>
      ) : null}

      {canCancel ? (
        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Cancel</h3>
          <div className={catalog.formActions}>
            <button
              type="button"
              className={catalog.ghost}
              disabled={busy}
              onClick={() => {
                void (async () => {
                  const staffId = await recordedBy();
                  if (!staffId) {
                    onError("This phone cannot update a booking.");
                    return;
                  }
                  setBusy(true);
                  try {
                    await markOfflineCancelled({ booking, recordedBy: staffId });
                    await onDone();
                  } catch (error) {
                    onError(error instanceof Error ? error.message : "Could not update this booking.");
                  } finally {
                    setBusy(false);
                  }
                })();
              }}
            >
              {busy ? "Saving…" : "Cancel"}
            </button>
          </div>
        </section>
      ) : null}

      {canPickup ? (
        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Pickup</h3>
          <div className={catalog.formActions}>
            <button
              type="button"
              className={catalog.primary}
              disabled={busy}
              onClick={() => {
                void (async () => {
                  const staffId = await recordedBy();
                  if (!staffId) {
                    onError("This phone cannot update a booking.");
                    return;
                  }
                  setBusy(true);
                  try {
                    await recordOfflinePickup({
                      booking,
                      recordedBy: staffId,
                      notes: pickupNotes,
                      photos: pickupPhotos,
                    });
                    await onDone();
                  } catch (error) {
                    onError(error instanceof Error ? error.message : "Could not update this booking.");
                  } finally {
                    setBusy(false);
                  }
                })();
              }}
            >
              {busy ? "Saving…" : "Record pickup"}
            </button>
          </div>
          <div className={catalog.fields}>
            <label className={catalog.label}>
              Notes
              <input
                className={catalog.input}
                value={pickupNotes}
                disabled={busy}
                onChange={(event) => setPickupNotes(event.target.value)}
              />
            </label>
            <label className={catalog.label}>
              Assets
              <input
                className={catalog.fileInput}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                disabled={busy}
                onChange={(event) => setPickupPhotos(Array.from(event.target.files ?? []).slice(0, 4))}
              />
            </label>
          </div>
        </section>
      ) : null}
    </>
  );
}
