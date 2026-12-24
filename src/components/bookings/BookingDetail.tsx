"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import { collection, doc, getDoc, getDocs } from "firebase/firestore";
import {
  OFFLINE_PAYMENT_METHODS,
  auditFromData,
  bookingDay,
  bookingFromData,
  confirmOfflineBooking,
  evidencePhotoError,
  markOfflineCancelled,
  invoiceDownloadUrl,
  latLngFrom,
  mapsGoogleUrl,
  offlineInvoicePdf,
  rupees,
  uploadOfflineInvoice,
  type BookingAudit,
  type BookingDoc,
  type OfflinePaymentMethod,
} from "@/lib/bookings";
import { comboFromData, gstOnAmount, productFromData, rentalAmountForDays, type CatalogAsset } from "@/lib/catalog";
import { getFirebaseFirestore, storageDownloadUrl } from "@/lib/firebase";
import { useAuth } from "@/components/AuthProvider";
import { CustomerPhoto } from "@/components/customers/CustomerPhoto";
import { Icon } from "@/components/Icon";
import { OptionMenu } from "@/components/OptionMenu";
import { ProductThumb } from "@/components/catalog/shared/ProductThumb";
import { ConfirmDialog } from "@/components/catalog/shared/ConfirmDialog";
import { Shimmer } from "@/components/Shimmer";
import catalog from "@/components/catalog/shared/catalog.module.css";
import { BookingLifecycle } from "./BookingLifecycle";
import { BookingStatusStepper } from "./BookingStatus";
import styles from "./bookings.module.css";

type ChosenCustomer = {
  id: string;
  billingName: string;
  phone: string;
  alternatePhone: string;
  email: string;
  photo: string;
  address: string;
  mapUrl: string;
};

type LineView = {
  key: string;
  kind: "product" | "combo";
  catalogId: string;
  name: string;
  qty: number;
  size: string;
  gst: number | null;
  dayPrices: { days: number; price: number; discountedPrice?: number }[];
  assets: CatalogAsset[];
  ogImageUrl: string;
};

function BookingSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.section}>
      <h3 className={styles.sectionTitle}>{title}</h3>
      {children}
    </section>
  );
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

async function loadCustomer(id: string): Promise<ChosenCustomer | null> {
  const snap = await getDoc(doc(getFirebaseFirestore(), "customers", id));
  if (!snap.exists()) return null;
  const data = snap.data() as Record<string, unknown>;
  const pin = latLngFrom(data.location);
  return {
    id: snap.id,
    billingName: text(data.billingName) || snap.id,
    phone: text(data.phone),
    alternatePhone: text(data.alternatePhone),
    email: text(data.email),
    photo: text(data.photo),
    address: text(data.address),
    mapUrl: pin ? mapsGoogleUrl(pin) : "",
  };
}

async function loadLines(booking: BookingDoc): Promise<LineView[]> {
  const firestore = getFirebaseFirestore();
  return Promise.all(
    booking.items.map(async (item, index) => {
      const kind = item.comboId ? "combo" : "product";
      const catalogId = item.comboId || item.productId || "";
      const snap = catalogId
        ? await getDoc(doc(firestore, kind === "combo" ? "combos" : "products", catalogId))
        : null;
      const parsed = snap?.exists()
        ? kind === "combo"
          ? comboFromData(snap.id, snap.data() as Record<string, unknown>)
          : productFromData(snap.id, snap.data() as Record<string, unknown>)
        : null;
      return {
        key: `${kind}:${catalogId}:${index}`,
        kind,
        catalogId,
        name: parsed?.name || catalogId,
        qty: item.qty,
        size: item.size || "",
        gst: parsed?.gst ?? null,
        dayPrices: item.dayPrices ?? parsed?.dayPrices ?? [],
        assets: parsed?.assets ?? [],
        ogImageUrl: parsed?.ogImageUrl ?? "",
      };
    }),
  );
}

function quotedGst(lines: LineView[], days: number): number | null {
  if (lines.length === 0 || days < 1) return null;
  let total = 0;
  for (const line of lines) {
    const unit = rentalAmountForDays(line.dayPrices, days);
    if (unit == null) return null;
    total += gstOnAmount(unit * line.qty, line.gst);
  }
  return Math.round(total * 100) / 100;
}

function EvidenceThumb({ stored }: { stored: string }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let alive = true;
    void storageDownloadUrl(stored)
      .then((url) => {
        if (alive) setSrc(url);
      })
      .catch(() => {
        if (alive) setSrc("");
      });
    return () => {
      alive = false;
    };
  }, [stored]);
  if (!src) return <Shimmer width="40%" />;
  return <img className={styles.evidenceImg} src={src} alt="" />;
}

export function BookingDetail({ id }: { id: string }) {
  const { user } = useAuth();
  const methodLabelId = useId();
  const [status, setStatus] = useState<"loading" | "ready" | "missing" | "denied" | "error">("loading");
  const [booking, setBooking] = useState<BookingDoc | null>(null);
  const [customer, setCustomer] = useState<ChosenCustomer | null>(null);
  const [lines, setLines] = useState<LineView[]>([]);
  const [audits, setAudits] = useState<BookingAudit[]>([]);
  const [message, setMessage] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [notes, setNotes] = useState("");
  const [method, setMethod] = useState<OfflinePaymentMethod>("offline");
  const [busy, setBusy] = useState<"confirm" | "cancel" | "invoice" | null>(null);
  const [askConfirm, setAskConfirm] = useState(false);
  const [askCancel, setAskCancel] = useState(false);
  const [invoiceUrl, setInvoiceUrl] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  async function reload() {
    setStatus("loading");
    try {
      const snap = await getDoc(doc(getFirebaseFirestore(), "bookings", id));
      if (!snap.exists()) {
        setBooking(null);
        setStatus("missing");
        setMessage("This booking is not in Firestore.");
        return;
      }
      const next = bookingFromData(snap.id, snap.data() as Record<string, unknown>);
      if (!next) {
        setBooking(null);
        setStatus("error");
        setMessage("This booking record is not valid.");
        return;
      }
      const [chosen, lineRows, auditSnap, invoice] = await Promise.all([
        loadCustomer(next.customerId),
        loadLines(next),
        getDocs(collection(getFirebaseFirestore(), "bookings", next.id, "audits")),
        next.status === "pending" || next.status === "ready" || next.status === "failed"
          ? Promise.resolve(null)
          : invoiceDownloadUrl(next.id),
      ]);
      setBooking(next);
      setCustomer(chosen);
      setLines(lineRows);
      setAudits(
        auditSnap.docs
          .flatMap((row) => {
            const audit = auditFromData(row.id, row.data() as Record<string, unknown>);
            return audit ? [audit] : [];
          })
          .sort((a, b) => (a.at < b.at ? 1 : -1)),
      );
      setInvoiceUrl(invoice);
      setMessage("");
      setStatus("ready");
    } catch (error) {
      const code = error && typeof error === "object" && "code" in error ? String((error as { code: unknown }).code) : "";
      setStatus(code.includes("permission-denied") ? "denied" : "error");
      setMessage(code.includes("permission-denied") ? "This phone cannot read this booking." : "Could not load this booking.");
    }
  }

  useEffect(() => {
    void reload();
  }, [id]);

  useEffect(() => {
    if (!photo) {
      setPhotoPreview("");
      return;
    }
    const url = URL.createObjectURL(photo);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const pendingOffline = booking?.type === "offline" && booking.status === "pending";
  const canInvoice = Boolean(booking && booking.type === "offline" && booking.payment && booking.status !== "pending");
  const gstPreview = booking ? quotedGst(lines, booking.days) : null;
  const evidenceAudits = audits.filter((row) => row.eventType === "others" && (row.assets?.length ?? 0) > 0);

  async function staffId(): Promise<string> {
    if (!user) return "";
    const token = await user.getIdTokenResult();
    setIsAdmin(token.claims.role === "admin");
    return typeof token.claims.customerId === "string" ? token.claims.customerId : "";
  }

  useEffect(() => {
    void staffId();
  }, [user]);

  async function onConfirm() {
    if (!booking) return;
    if (photo) {
      const photoError = evidencePhotoError(photo);
      if (photoError) {
        setMessage(photoError);
        return;
      }
    }
    const recordedBy = await staffId();
    if (!recordedBy) {
      setMessage("This phone cannot confirm a booking.");
      return;
    }
    setBusy("confirm");
    setMessage("");
    try {
      const noteText = notes.trim();
      await confirmOfflineBooking({
        booking,
        recordedBy,
        method,
        photo,
        notes: noteText || undefined,
      });
      setPhoto(null);
      setNotes("");
      setAskConfirm(false);
      await reload();
    } catch {
      setMessage("Could not confirm this booking.");
    } finally {
      setBusy(null);
    }
  }

  async function onCancelPending() {
    if (!booking) return;
    const recordedBy = await staffId();
    if (!recordedBy) {
      setMessage("This phone cannot cancel a booking.");
      return;
    }
    setBusy("cancel");
    setMessage("");
    try {
      await markOfflineCancelled({ booking, recordedBy });
      setAskCancel(false);
      await reload();
    } catch {
      setMessage("Could not cancel this booking.");
    } finally {
      setBusy(null);
    }
  }

  async function onInvoice() {
    if (!booking) return;
    setBusy("invoice");
    setMessage("");
    try {
      const names: Record<string, string> = {};
      for (const line of lines) names[line.catalogId] = line.name;
      const pdf = offlineInvoicePdf({
        booking,
        billedAt: booking.payment?.recordedAt || booking.updatedAt,
        billingName: customer?.billingName || "",
        phone: customer?.phone || "",
        alternatePhone: customer?.alternatePhone || "",
        email: customer?.email || "",
        address: customer?.address || "",
        mapUrl: customer?.mapUrl || "",
        lineNames: names,
      });
      await uploadOfflineInvoice(booking.id, pdf);
      const url = await invoiceDownloadUrl(booking.id);
      setInvoiceUrl(url);
    } catch {
      setMessage("Could not generate the invoice.");
    } finally {
      setBusy(null);
    }
  }

  if (status === "loading") {
    return (
      <div className={styles.desk} aria-busy="true">
        <Shimmer width="40%" />
        <Shimmer width="68%" />
        <Shimmer width="54%" />
      </div>
    );
  }

  if (status !== "ready" || !booking) {
    return (
      <p className={catalog.error} role="alert">
        {message}
      </p>
    );
  }

  return (
    <div className={styles.desk}>
      <BookingStatusStepper type={booking.type} status={booking.status} paid={Boolean(booking.payment)} />
      <BookingSection title="Dates">
        <div className={styles.dateCard}>
          <div className={styles.datePoint}>
            <span className={styles.dateLabel}>Start</span>
            <span className={styles.dateValue}>{bookingDay(booking.deliveryDate)}</span>
          </div>
          <span className={styles.dateJoin} aria-hidden>
            →
          </span>
          <div className={styles.datePoint}>
            <span className={styles.dateLabel}>End</span>
            <span className={styles.dateValue}>{bookingDay(booking.pickupDate)}</span>
          </div>
          <p className={styles.dateDays}>{booking.days} days</p>
        </div>
        <p className={styles.hitMeta}>
          {booking.type} · {booking.status} · {booking.source}
        </p>
        <p className={styles.hitMeta}>{booking.id}</p>
      </BookingSection>

      {pendingOffline ? (
        <BookingSection title="Confirm">
          <p className={catalog.note}>Check overlapping dates before confirm. The product does not block confirm.</p>
          <div className={catalog.formActions}>
            <button
              type="button"
              className={catalog.primary}
              disabled={busy !== null || Boolean(photo && evidencePhotoError(photo))}
              onClick={() => setAskConfirm(true)}
            >
              {busy === "confirm" ? "Saving…" : "Confirm"}
            </button>
            <button type="button" className={catalog.ghost} disabled={busy !== null} onClick={() => setAskCancel(true)}>
              {busy === "cancel" ? "Saving…" : "Cancel"}
            </button>
          </div>
          <div className={catalog.fields}>
            <label className={catalog.label}>
              <span id={methodLabelId}>Payment method</span>
              <OptionMenu
                labelledBy={methodLabelId}
                value={method}
                options={OFFLINE_PAYMENT_METHODS}
                disabled={busy !== null}
                onChange={(value) => setMethod(value as OfflinePaymentMethod)}
              />
            </label>
            <label className={catalog.label}>
              Assets (optional)
              <input
                className={catalog.fileInput}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                disabled={busy !== null}
                onChange={(event) => setPhoto(event.target.files?.[0] ?? null)}
              />
            </label>
            <label className={catalog.label}>
              Notes (optional)
              <input
                className={catalog.input}
                value={notes}
                disabled={busy !== null}
                onChange={(event) => setNotes(event.target.value)}
              />
            </label>
          </div>
          {photoPreview ? <img className={styles.evidenceImg} src={photoPreview} alt="" /> : null}
          {evidenceAudits.length > 0 ? (
            <ul className={styles.items}>
              {evidenceAudits.map((audit) => (
                <li key={audit.id} className={styles.item}>
                  <p className={styles.hitMeta}>{audit.notes || "Assets"}</p>
                  {audit.assets?.map((asset) => (
                    <EvidenceThumb key={asset.url} stored={asset.url} />
                  ))}
                </li>
              ))}
            </ul>
          ) : null}
        </BookingSection>
      ) : null}

      {booking.type === "offline" && booking.status !== "pending" ? (
        <BookingLifecycle
          booking={booking}
          recordedBy={staffId}
          isAdmin={isAdmin}
          onDone={reload}
          onError={setMessage}
        />
      ) : null}

      <BookingSection title="Customer">
        {customer ? (
          <div className={styles.chosen}>
            <div className={styles.identity}>
              <CustomerPhoto stored={customer.photo} />
              <span className={styles.itemCopy}>
                <span className={styles.hitName}>{customer.billingName}</span>
                <span className={styles.hitMeta}>
                  {customer.id} · {customer.phone}
                </span>
                {customer.alternatePhone ? (
                  <span className={styles.hitMeta}>Alt {customer.alternatePhone}</span>
                ) : null}
                {customer.email ? <span className={styles.hitMeta}>{customer.email}</span> : null}
                {customer.address ? <span className={styles.hitMeta}>{customer.address}</span> : null}
                {customer.mapUrl ? (
                  <a className={styles.mapLink} href={customer.mapUrl} target="_blank" rel="noopener noreferrer">
                    <Icon name="map-pin" size={22} />
                    Open map
                  </a>
                ) : null}
              </span>
            </div>
          </div>
        ) : (
          <p className={catalog.note}>{booking.customerId}</p>
        )}
      </BookingSection>

      <BookingSection title="Products">
        <ul className={styles.items}>
          {lines.map((line) => (
            <li key={line.key} className={styles.item}>
              <div className={styles.itemHead}>
                <ProductThumb product={line} />
                <span className={styles.itemCopy}>
                  <span className={styles.hitName}>{line.name}</span>
                  <span className={styles.hitMeta}>
                    {line.kind} · {line.catalogId}
                    {line.size ? ` · ${line.size}` : ""} · qty {line.qty}
                  </span>
                </span>
              </div>
            </li>
          ))}
        </ul>
      </BookingSection>

      <BookingSection title="Prices & Total">
        <div className={styles.breakdown}>
          <p className={styles.breakdownDays}>{booking.days} days</p>
          <ul className={styles.breakdownList}>
            {lines.map((line) => {
              const perDay = rentalAmountForDays(line.dayPrices, booking.days);
              const amount = perDay == null ? null : Math.round(perDay * line.qty * 100) / 100;
              return (
                <li key={line.key} className={styles.breakdownLine}>
                  <p className={styles.breakdownName}>{line.name}</p>
                  {amount != null && perDay != null ? (
                    <>
                      <p className={styles.hitMeta}>{rupees(perDay)} per day</p>
                      <p className={styles.hitMeta}>
                        {rupees(perDay)} × {booking.days} days × {line.qty} = {rupees(amount)}
                      </p>
                    </>
                  ) : (
                    <p className={styles.hitMeta}>No rental price is set for these days.</p>
                  )}
                </li>
              );
            })}
          </ul>
          <p className={styles.breakdownRow}>
            <span>Rental</span>
            <span>{rupees(booking.totalPrices.rental)}</span>
          </p>
          <p className={styles.breakdownRow}>
            <span>Delivery</span>
            <span>{rupees(booking.totalPrices.delivery)}</span>
          </p>
          <p className={styles.breakdownRow}>
            <span>Pickup</span>
            <span>{rupees(booking.totalPrices.pickup)}</span>
          </p>
          <p className={styles.breakdownRow}>
            <span>Security deposit</span>
            <span>{rupees(booking.totalPrices.security)}</span>
          </p>
          <p className={styles.breakdownRow}>
            <span>GST</span>
            <span>{gstPreview != null ? rupees(gstPreview) : "—"}</span>
          </p>
          <p className={styles.breakdownTotal}>
            <span>Total</span>
            <span>{rupees(booking.totalPrices.amount)}</span>
          </p>
        </div>
      </BookingSection>

      {booking.payment ? (
        <BookingSection title="Payment">
          <p className={styles.hitMeta}>
            {booking.payment.method} · {rupees(booking.payment.amount)}
          </p>
          {booking.payment.externalId ? <p className={styles.hitMeta}>{booking.payment.externalId}</p> : null}
        </BookingSection>
      ) : null}

      {audits.length > 0 ? (
        <BookingSection title="Event timeline">
          <ol className={styles.timeline}>
            {audits
              .slice()
              .sort((a, b) => (a.at < b.at ? -1 : 1))
              .map((audit) => (
                <li key={audit.id} className={styles.timelineItem}>
                  <p className={styles.hitName}>{audit.eventType}</p>
                  <p className={styles.hitMeta}>
                    {audit.at} · {audit.customerId}
                  </p>
                  {audit.notes ? <p className={styles.hitMeta}>{audit.notes}</p> : null}
                  {audit.assets?.map((asset) => (
                    <EvidenceThumb key={asset.url} stored={asset.url} />
                  ))}
                </li>
              ))}
          </ol>
        </BookingSection>
      ) : null}

      {canInvoice ? (
        <BookingSection title="Invoice">
          <div className={catalog.formActions}>
            <button type="button" className={catalog.primary} disabled={busy !== null} onClick={() => void onInvoice()}>
              {busy === "invoice" ? "Saving…" : invoiceUrl ? "Regenerate invoice" : "Generate invoice"}
            </button>
            {invoiceUrl ? (
              <button type="button" className={catalog.ghost} onClick={() => window.open(invoiceUrl, "_blank", "noopener")}>
                Open invoice
              </button>
            ) : null}
          </div>
        </BookingSection>
      ) : null}

      {message ? (
        <p className={catalog.error} role="alert">
          {message}
        </p>
      ) : null}

      {askConfirm && booking ? (
        <ConfirmDialog
          title="Confirm this booking?"
          body={`Records one payment of ${rupees(booking.totalPrices.amount)} covering rental, delivery, pickup, and the security deposit. Ops must have checked overlapping dates.`}
          confirmLabel="Confirm"
          onCancel={() => setAskConfirm(false)}
          onConfirm={() => void onConfirm()}
        />
      ) : null}

      {askCancel && booking ? (
        <ConfirmDialog
          title="Cancel this booking?"
          body="Direct cancel from pending. No refund and no documents."
          confirmLabel="Cancel"
          onCancel={() => setAskCancel(false)}
          onConfirm={() => void onCancelPending()}
        />
      ) : null}
    </div>
  );
}
