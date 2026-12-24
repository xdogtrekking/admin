"use client";

import { useId, useState } from "react";
import {
  markOfflineCancelled,
  markOfflineDelivered,
  markOfflineRefunded,
  markOfflineReturned,
  parseMoneyInput,
  recordOfflinePickup,
  rupees,
  type BookingDoc,
} from "@/lib/bookings";
import { ConfirmDialog } from "@/components/catalog/shared/ConfirmDialog";
import catalog from "@/components/catalog/shared/catalog.module.css";
import styles from "./bookings.module.css";

type Busy = "pickup" | "deliver" | "return" | "cancel" | "refund" | "override" | null;

export function BookingLifecycle({
  booking,
  recordedBy,
  isAdmin,
  onDone,
  onError,
}: {
  booking: BookingDoc;
  recordedBy: () => Promise<string>;
  isAdmin: boolean;
  onDone: () => Promise<void>;
  onError: (message: string) => void;
}) {
  const pickupId = useId();
  const [busy, setBusy] = useState<Busy>(null);
  const [personName, setPersonName] = useState("");
  const [personPhone, setPersonPhone] = useState("");
  const [personAlt, setPersonAlt] = useState("");
  const [assetTags, setAssetTags] = useState("");
  const [pickupNotes, setPickupNotes] = useState("pickup");
  const [pickupPhotos, setPickupPhotos] = useState<File[]>([]);
  const [returnNotes, setReturnNotes] = useState("");
  const [returnAmount, setReturnAmount] = useState(booking.totalPrices.security > 0 ? String(booking.totalPrices.security) : "");
  const [returnExternalId, setReturnExternalId] = useState("");
  const [returnPhotos, setReturnPhotos] = useState<File[]>([]);
  const [cancelNotes, setCancelNotes] = useState("UPI");
  const [cancelAssets, setCancelAssets] = useState<File[]>([]);
  const [cancelRefundDoc, setCancelRefundDoc] = useState<File | null>(null);
  const [refundNotes, setRefundNotes] = useState("");
  const [ask, setAsk] = useState<Busy>(null);

  const offline = booking.type === "offline";
  const canPickup = offline && (booking.status === "confirmed" || booking.status === "delivered");
  const canDeliver = offline && booking.status === "confirmed";
  const canReturn = offline && booking.status === "delivered";
  const canCancel = offline && (booking.status === "pending" || booking.status === "confirmed");
  const canRefund = offline && booking.status === "confirmed";
  const canOverride = offline && isAdmin && (booking.status === "confirmed" || booking.status === "delivered" || booking.status === "returned");

  async function run(kind: Busy, work: (staffId: string) => Promise<void>) {
    const staffId = await recordedBy();
    if (!staffId) {
      onError("This phone cannot update a booking.");
      return;
    }
    setBusy(kind);
    try {
      await work(staffId);
      setAsk(null);
      await onDone();
    } catch (error) {
      onError(error instanceof Error ? error.message : "Could not update this booking.");
    } finally {
      setBusy(null);
    }
  }

  if (!offline) return null;
  if (!canPickup && !canDeliver && !canReturn && !canCancel && !canRefund && !canOverride && booking.status !== "cancelled" && booking.status !== "refunded" && booking.status !== "returned") {
    return null;
  }

  return (
    <>
      {booking.status === "cancelled" || booking.status === "refunded" || booking.refund ? (
        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Cancel & refund</h3>
          <p className={styles.hitMeta}>
            Status {booking.status}
            {booking.refund ? ` · refund ${rupees(booking.refund.amount)}` : ""}
          </p>
          {booking.refund?.externalId ? <p className={styles.hitMeta}>{booking.refund.externalId}</p> : null}
        </section>
      ) : null}

      {canDeliver || (canOverride && booking.status !== "delivered") ? (
        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>{canDeliver ? "Delivery" : "Admin override"}</h3>
          <div className={catalog.formActions}>
            {canDeliver ? (
              <button type="button" className={catalog.primary} disabled={busy !== null} onClick={() => setAsk("deliver")}>
                {busy === "deliver" ? "Saving…" : "Mark delivered"}
              </button>
            ) : null}
            {canOverride && booking.status !== "delivered" ? (
              <button type="button" className={catalog.ghost} disabled={busy !== null} onClick={() => setAsk("override")}>
                Override to delivered
              </button>
            ) : null}
          </div>
          <p className={catalog.note}>Link a delivery person before delivered. Asset tags stay on this audit; the booking schema has no tag field.</p>
          <div className={catalog.fields}>
            <label className={catalog.label}>
              Delivery person
              <input className={catalog.input} value={personName} disabled={busy !== null} onChange={(event) => setPersonName(event.target.value)} />
            </label>
            <label className={catalog.label}>
              Phone
              <input className={catalog.input} value={personPhone} disabled={busy !== null} onChange={(event) => setPersonPhone(event.target.value)} />
            </label>
            <label className={catalog.label}>
              Alternate phone
              <input className={catalog.input} value={personAlt} disabled={busy !== null} onChange={(event) => setPersonAlt(event.target.value)} />
            </label>
            <label className={catalog.label}>
              Asset tags
              <input
                className={catalog.input}
                value={assetTags}
                disabled={busy !== null}
                placeholder="One tag per reserved size"
                onChange={(event) => setAssetTags(event.target.value)}
              />
            </label>
          </div>
        </section>
      ) : null}

      {canCancel ? (
        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Cancel</h3>
          <div className={catalog.formActions}>
            <button type="button" className={catalog.ghost} disabled={busy !== null} onClick={() => setAsk("cancel")}>
              {busy === "cancel" ? "Saving…" : "Cancel"}
            </button>
          </div>
          {booking.status === "confirmed" ? (
            <div className={catalog.fields}>
              <label className={catalog.label}>
                Notes (optional)
                <input
                  className={catalog.input}
                  value={cancelNotes}
                  disabled={busy !== null}
                  onChange={(event) => setCancelNotes(event.target.value)}
                />
              </label>
              <label className={catalog.label}>
                Assets (optional)
                <input
                  className={catalog.fileInput}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  disabled={busy !== null}
                  onChange={(event) => setCancelAssets(Array.from(event.target.files ?? []).slice(0, 4))}
                />
              </label>
              <label className={catalog.label}>
                Refund document (optional)
                <input
                  className={catalog.fileInput}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  disabled={busy !== null}
                  onChange={(event) => setCancelRefundDoc(event.target.files?.[0] ?? null)}
                />
              </label>
            </div>
          ) : (
            <p className={catalog.note}>Direct cancel from pending. No refund and no documents.</p>
          )}
        </section>
      ) : null}

      {canReturn || (canOverride && (booking.status === "delivered" || booking.status === "confirmed")) ? (
        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Return</h3>
          <div className={catalog.formActions}>
            {canReturn ? (
              <button type="button" className={catalog.primary} disabled={busy !== null} onClick={() => setAsk("return")}>
                {busy === "return" ? "Saving…" : "Mark returned"}
              </button>
            ) : null}
            {canOverride && booking.status === "confirmed" ? (
              <button type="button" className={catalog.ghost} disabled={busy !== null} onClick={() => setAsk("return")}>
                Override to returned
              </button>
            ) : null}
          </div>
          <p className={catalog.note}>Balance is the deposit collected at confirm. Late fee is parked and is not charged here.</p>
          <p className={styles.hitMeta}>
            Rental {rupees(booking.totalPrices.rental)} · Delivery {rupees(booking.totalPrices.delivery)} · Pickup{" "}
            {rupees(booking.totalPrices.pickup)} · Deposit {rupees(booking.totalPrices.security)}
          </p>
          <div className={catalog.fields}>
            {booking.totalPrices.security > 0 ? (
              <>
                <label className={catalog.label}>
                  Deposit refund
                  <input className={catalog.input} inputMode="decimal" value={returnAmount} disabled={busy !== null} onChange={(event) => setReturnAmount(event.target.value)} />
                </label>
                <label className={catalog.label}>
                  Refund id
                  <input className={catalog.input} value={returnExternalId} disabled={busy !== null} onChange={(event) => setReturnExternalId(event.target.value)} />
                </label>
              </>
            ) : (
              <p className={catalog.note}>No deposit, so no refund is written.</p>
            )}
            <label className={catalog.label}>
              Inspection notes
              <input className={catalog.input} value={returnNotes} disabled={busy !== null} onChange={(event) => setReturnNotes(event.target.value)} />
            </label>
            <label className={catalog.label}>
              Assets
              <input
                className={catalog.fileInput}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                disabled={busy !== null}
                onChange={(event) => setReturnPhotos(Array.from(event.target.files ?? []).slice(0, 4))}
              />
            </label>
          </div>
        </section>
      ) : null}

      {canPickup ? (
        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Pickup</h3>
          <div className={catalog.formActions}>
            <button
              type="button"
              className={canDeliver || canReturn ? catalog.ghost : catalog.primary}
              disabled={busy !== null}
              onClick={() =>
                void run("pickup", (staffId) =>
                  recordOfflinePickup({ booking, recordedBy: staffId, notes: pickupNotes, photos: pickupPhotos }),
                )
              }
            >
              {busy === "pickup" ? "Saving…" : "Record pickup"}
            </button>
          </div>
          <div className={catalog.fields}>
            <label className={catalog.label}>
              Notes
              <input className={catalog.input} value={pickupNotes} disabled={busy !== null} onChange={(event) => setPickupNotes(event.target.value)} />
            </label>
            <label className={catalog.label}>
              Assets
              <input
                className={catalog.fileInput}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                disabled={busy !== null}
                onChange={(event) => setPickupPhotos(Array.from(event.target.files ?? []).slice(0, 4))}
              />
            </label>
          </div>
        </section>
      ) : null}

      {canRefund ? (
        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Cannot fulfil</h3>
          <div className={catalog.formActions}>
            <button type="button" className={catalog.ghost} disabled={busy !== null} onClick={() => setAsk("refund")}>
              {busy === "refund" ? "Saving…" : "Mark refunded"}
            </button>
          </div>
          <div className={catalog.fields}>
            <label className={catalog.label} htmlFor={pickupId}>
              Notes
              <input
                id={pickupId}
                className={catalog.input}
                value={refundNotes}
                disabled={busy !== null}
                onChange={(event) => setRefundNotes(event.target.value)}
              />
            </label>
          </div>
        </section>
      ) : null}

      {ask === "deliver" || ask === "override" ? (
        <ConfirmDialog
          title={ask === "override" ? "Override to delivered?" : "Mark this booking delivered?"}
          body="A delivery person must be linked first. Status updates after the run, not at the door."
          confirmLabel={ask === "override" ? "Override" : "Mark delivered"}
          onCancel={() => setAsk(null)}
          onConfirm={() =>
            void run(ask, (staffId) =>
              markOfflineDelivered({
                booking,
                recordedBy: staffId,
                person: { name: personName, phone: personPhone, alternate: personAlt },
                assetTags,
                override: ask === "override",
              }),
            )
          }
        />
      ) : null}

      {ask === "return" ? (
        <ConfirmDialog
          title="Mark this booking returned?"
          body={
            booking.totalPrices.security > 0
              ? `Writes one refund amount. Full withhold is 0. Current deposit ${rupees(booking.totalPrices.security)}.`
              : "No deposit, so no refund is written."
          }
          confirmLabel="Mark returned"
          onCancel={() => setAsk(null)}
          onConfirm={() =>
            void run("return", async (staffId) => {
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
                notes: returnNotes,
                photos: returnPhotos,
                override: booking.status !== "delivered",
              });
            })
          }
        />
      ) : null}

      {ask === "cancel" ? (
        <ConfirmDialog
          title="Cancel this booking?"
          body={
            booking.status === "pending"
              ? "Direct cancel from pending. No refund and no documents."
              : "Cancel from confirmed. Notes, assets, and a refund document are optional. Payment stays on the booking."
          }
          confirmLabel="Cancel"
          onCancel={() => setAsk(null)}
          onConfirm={() =>
            void run("cancel", (staffId) => {
              const photos = [...cancelAssets, ...(cancelRefundDoc ? [cancelRefundDoc] : [])];
              if (photos.length > 4) throw new Error("Cancel can take at most 4 assets.");
              return markOfflineCancelled({
                booking,
                recordedBy: staffId,
                notes: cancelNotes,
                photos: booking.status === "confirmed" ? photos : undefined,
              });
            })
          }
        />
      ) : null}

      {ask === "refund" ? (
        <ConfirmDialog
          title="Mark this booking refunded?"
          body="Use this when ops cannot fulfil the booking. Staff do not type a payment-gateway success."
          confirmLabel="Mark refunded"
          onCancel={() => setAsk(null)}
          onConfirm={() => void run("refund", (staffId) => markOfflineRefunded({ booking, recordedBy: staffId, notes: refundNotes }))}
        />
      ) : null}
    </>
  );
}
