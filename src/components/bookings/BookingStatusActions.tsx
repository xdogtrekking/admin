"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { collection, getDocs } from "firebase/firestore";
import {
  auditFromData,
  cancelRefundSlice,
  confirmOfflineBooking,
  depositRefundSlice,
  isBuyBooking,
  markOfflineCancelled,
  markOfflineCompleted,
  markOfflineDelivered,
  markOfflineReturned,
  markRequestedPending,
  refundOnlineConfirmedCancel,
  resolveRefundAmount,
  MAX_AUDIT_PHOTOS,
  REFUND_CHOICES,
  type BookingDoc,
  type BookingStatus,
  type RefundChoice,
} from "@/lib/bookings";
import { getFirebaseFirestore } from "@/lib/firebase";
import { FilePick } from "@/components/FilePick";
import { Icon } from "@/components/Icon";
import { OptionMenu } from "@/components/OptionMenu";
import catalog from "@/components/catalog/shared/catalog.module.css";
import { BookingQuote, type BookingQuoteHandle } from "./BookingQuote";
import { BookingStatusStepper, nextBookingStatus } from "./BookingStatus";
import { Shimmer } from "@/components/Shimmer";
import styles from "./bookings.module.css";

type Transition = BookingStatus;

function growNotes(field: HTMLTextAreaElement) {
  field.style.height = "auto";
  field.style.height = `${field.scrollHeight}px`;
}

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
  const next = nextBookingStatus(booking.type, booking.status, booking.offer);
  const canCancel = booking.status === "requested" || booking.status === "pending" || booking.status === "confirmed";
  const [seen, setSeen] = useState<BookingStatus[] | null>(booking.status === "cancelled" ? null : []);
  const [target, setTarget] = useState<Transition | null>(null);
  const [busy, setBusy] = useState(false);
  const [customerNotes, setCustomerNotes] = useState("");
  const [internalNotes, setInternalNotes] = useState("");
  const [photos, setPhotos] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [refundType, setRefundType] = useState<RefundChoice>("none");
  const [refundAmount, setRefundAmount] = useState("");
  const [refundExternalId, setRefundExternalId] = useState("");
  const titleId = useId();
  const refundTypeId = useId();
  const dismissRef = useRef<HTMLButtonElement>(null);
  const quoteRef = useRef<BookingQuoteHandle>(null);

  useEffect(() => {
    setTarget(null);
    setPhotos([]);
    setCustomerNotes("");
    setInternalNotes("");
    setRefundType("none");
    setRefundAmount("");
    setRefundExternalId("");
  }, [booking.id, booking.status]);

  useEffect(() => {
    if (booking.status !== "cancelled") {
      setSeen([]);
      return;
    }
    let closed = false;
    setSeen(null);
    void getDocs(collection(getFirebaseFirestore(), "bookings", booking.id, "audits"))
      .then((snap) => {
        if (closed) return;
        const events = snap.docs.flatMap((row) => {
          const audit = auditFromData(row.id, row.data() as Record<string, unknown>);
          if (!audit || audit.eventType === "others" || audit.eventType === "cancelled") return [];
          return [audit.eventType];
        });
        setSeen(events);
      })
      .catch(() => {
        if (!closed) setSeen([]);
      });
    return () => {
      closed = true;
    };
  }, [booking.id, booking.status, booking.updatedAt]);

  useEffect(() => {
    const urls = photos.map((file) => URL.createObjectURL(file));
    setPreviews(urls);
    return () => {
      for (const url of urls) URL.revokeObjectURL(url);
    };
  }, [photos]);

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
      const customerText = customerNotes.trim() || undefined;
      const internalText = internalNotes.trim() || undefined;
      let current = booking;
      if (target === "confirmed" && (booking.status === "pending") && (booking.type === "online" || booking.type === "offline")) {
        const saved = await quoteRef.current?.save();
        if (!saved) {
          setBusy(false);
          return;
        }
        current = saved;
      }
      if (target === "pending") {
        await markRequestedPending({
          booking: current,
          recordedBy: staffId,
          customerNotes: customerText,
          internalNotes: internalText,
          photos,
        });
      } else if (target === "confirmed") {
        await confirmOfflineBooking({
          booking: current,
          recordedBy: staffId,
          photos,
          customerNotes: customerText,
          internalNotes: internalText,
        });
        await onConfirmed?.();
      } else if (target === "delivered") {
        await markOfflineDelivered({
          booking,
          recordedBy: staffId,
          person: { name: "", phone: "", alternate: "" },
          assetTags: "",
          customerNotes: customerText,
          internalNotes: internalText,
          photos,
        });
      } else if (target === "returned") {
        await markOfflineReturned({
          booking,
          recordedBy: staffId,
          refundAmount: null,
          customerNotes: customerText,
          internalNotes: internalText,
          photos,
        });
      } else if (target === "completed") {
        const amount = !isBuyBooking(booking) && booking.totalPrices.security > 0 ? resolveRefundAmount(refundType, refundAmount, depositRefundSlice(booking)) : null;
        await markOfflineCompleted({
          booking,
          recordedBy: staffId,
          customerNotes: customerText,
          internalNotes: internalText,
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
              customerNotes: customerText,
            });
          } else {
            await markOfflineCancelled({
              booking,
              recordedBy: staffId,
              customerNotes: customerText,
              internalNotes: internalText,
              photos,
              refundAmount: amount,
              refundExternalId,
            });
          }
        } else {
          await markOfflineCancelled({
            booking,
            recordedBy: staffId,
            customerNotes: customerText,
            internalNotes: internalText,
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
    (target === "completed" && !isBuyBooking(booking) && booking.totalPrices.security > 0) || (target === "cancelled" && booking.status === "confirmed");
  const showRefundAmount = collectRefund && (refundType === "partial" || refundType === "full");

  return (
    <>
      {seen == null ? (
        <div className={styles.statusTrack} aria-busy="true">
          <nav aria-label="Booking status">
            <ol className={styles.breadcrumb}>
              <li className={styles.crumb} data-place="start">
                <span className={styles.crumbShape}>
                  <span className={styles.crumbLabel}>
                    <Shimmer className={styles.holdCrumb} />
                  </span>
                </span>
              </li>
              <li className={styles.crumb} data-place="end">
                <span className={styles.crumbShape}>
                  <span className={styles.crumbLabel}>
                    <Shimmer className={styles.holdCrumb} />
                  </span>
                </span>
              </li>
            </ol>
          </nav>
        </div>
      ) : (
      <BookingStatusStepper
        type={booking.type}
        status={booking.status}
        paid={Boolean(booking.payment)}
        offer={booking.offer}
        seen={seen}
        next={next}
        onNext={(status) => {
          if (status !== next) return;
          setTarget(status);
        }}
        onCancel={canCancel ? () => setTarget("cancelled") : undefined}
        busy={busy}
      />
      )}
      {target ? (
        <div
          className={catalog.confirmScrim}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !busy) setTarget(null);
          }}
        >
          <div className={`${catalog.confirm} ${styles.statusConfirm}`} role="dialog" aria-modal="true" aria-labelledby={titleId} onKeyDown={trap}>
            <h2 id={titleId} className={catalog.confirmTitle}>
              Move to {target.charAt(0).toUpperCase() + target.slice(1)}
            </h2>
            {target === "pending" ? <p className={catalog.note}>Check stock, then set pending.</p> : null}
            {target === "confirmed" ? (
              <p className={catalog.note}>Check overlapping dates before confirm. The product does not block confirm.</p>
            ) : null}
            {target === "confirmed" ? (
              <BookingQuote ref={quoteRef} booking={booking} disabled={busy} hideSave hidePrices onError={onError} />
            ) : null}
            {collectRefund ? <p className={catalog.note}>Refund is none, partial, or full. Amount appears only for partial or full.</p> : null}
            <div className={catalog.fields}>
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
              {target === "completed" && !isBuyBooking(booking) && booking.totalPrices.security <= 0 ? (
                <p className={catalog.note}>No deposit, so the refund type is none.</p>
              ) : null}
              <label className={`${catalog.label} ${catalog.fieldsWide}`}>
                Customer notes (optional)
                <textarea
                  className={`${catalog.textarea} ${styles.popupNotes}`}
                  value={customerNotes}
                  disabled={busy}
                  rows={2}
                  onChange={(event) => {
                    setCustomerNotes(event.target.value);
                    growNotes(event.currentTarget);
                  }}
                />
              </label>
              <label className={`${catalog.label} ${catalog.fieldsWide}`}>
                Internal notes (optional)
                <textarea
                  className={`${catalog.textarea} ${styles.popupNotes}`}
                  value={internalNotes}
                  disabled={busy}
                  rows={2}
                  onChange={(event) => {
                    setInternalNotes(event.target.value);
                    growNotes(event.currentTarget);
                  }}
                />
              </label>
              <div className={`${catalog.label} ${catalog.fieldsWide}`}>
                Assets (optional)
                <FilePick
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  disabled={busy || photos.length >= MAX_AUDIT_PHOTOS}
                  onFiles={(files) =>
                    setPhotos((current) => {
                      const next = [...current];
                      for (const file of files) {
                        if (next.length >= MAX_AUDIT_PHOTOS) break;
                        next.push(file);
                      }
                      return next;
                    })
                  }
                />
                {photos.length > 0 ? (
                  <div className={catalog.assetPreviews}>
                    {photos.map((file, index) => (
                      <figure key={`${file.name}-${file.size}-${file.lastModified}-${index}`} className={catalog.assetPreview}>
                        {previews[index] ? <img src={previews[index]} alt="" /> : null}
                        <button
                          type="button"
                          className={catalog.assetRemove}
                          aria-label={`Remove ${file.name}`}
                          disabled={busy}
                          onClick={() => setPhotos((current) => current.filter((_, photoIndex) => photoIndex !== index))}
                        >
                          <Icon name="delete" size={16} />
                        </button>
                      </figure>
                    ))}
                  </div>
                ) : null}
              </div>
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
