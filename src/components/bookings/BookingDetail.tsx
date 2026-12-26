"use client";

import { useEffect, useState, type ReactNode } from "react";
import { collection, doc, getDoc, getDocs } from "firebase/firestore";
import {
  auditFromData,
  bookingWhen,
  bookingFromData,
  bookingsAuditsPath,
  invoiceDownloadUrl,
  handoverLabel,
  invoiceRefundFromBooking,
  latLngFrom,
  mapsGoogleUrl,
  offlineInvoicePdf,
  rupees,
  saveBookingInvoice,
  uploadOfflineInvoice,
  type BookingAudit,
  type BookingDoc,
} from "@/lib/bookings";
import { comboFromData, gstOnAmount, productFromData, rentalAmountForDays, type CatalogAsset } from "@/lib/catalog";
import { getFirebaseFirestore } from "@/lib/firebase";
import { useAuth } from "@/components/AuthProvider";
import { CustomerPhoto } from "@/components/customers/CustomerPhoto";
import { Icon } from "@/components/Icon";
import { ProductThumb } from "@/components/catalog/shared/ProductThumb";
import { Shimmer, shimmerClass } from "@/components/Shimmer";
import { openAppPath } from "@/lib/appPath";
import catalog from "@/components/catalog/shared/catalog.module.css";
import { BookingLifecycle } from "./BookingLifecycle";
import { BookingQuote } from "./BookingQuote";
import { BookingStatusActions } from "./BookingStatusActions";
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

const HOLD_CRUMBS = ["pending", "confirmed", "delivered", "returned", "completed"] as const;
const HOLD_AMOUNTS = ["Rental", "Delivery", "Pickup", "Security deposit", "GST"] as const;

function BookingDetailHold({ id }: { id: string }) {
  return (
    <div className={`${styles.desk} ${styles.deskFill}`} aria-busy="true">
      <div className={styles.statusTrack}>
        <nav aria-label="Booking status">
          <div className={styles.crumbFlow}>
            <ol className={styles.breadcrumb}>
              {HOLD_CRUMBS.map((step, index) => (
                <li
                  key={step}
                  className={styles.crumb}
                  data-place={index === 0 ? "start" : index === HOLD_CRUMBS.length - 1 ? "end" : "mid"}
                >
                  <span className={styles.crumbShape}>
                    <span className={styles.crumbLabel}>
                      <Shimmer className={styles.holdCrumb} />
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </nav>
        <Shimmer width="6.5rem" />
      </div>
      <div className={styles.identityStrip}>
        <Shimmer width="5.5rem" />
        <Shimmer width="3.5rem" />
        <Shimmer width="4.5rem" />
        <Shimmer className={styles.holdPill} />
      </div>

      <div className={styles.deskGrid}>
        <div className={styles.deskFacts}>
          <BookingSection title="Dates">
            <div className={styles.dateCard}>
              <div className={styles.datePoint}>
                <span className={styles.dateLabel}>Delivery</span>
                <Shimmer className={styles.holdDate} />
              </div>
              <span className={styles.dateJoin} aria-hidden>
                →
              </span>
              <div className={styles.datePoint}>
                <span className={styles.dateLabel}>Pickup</span>
                <Shimmer className={styles.holdDate} />
              </div>
            </div>
          </BookingSection>

          <BookingSection title="Customer">
            <div className={styles.chosen}>
              <div className={styles.identity}>
                <Shimmer className={shimmerClass.photo} />
                <span className={styles.itemCopy}>
                  <Shimmer width="48%" />
                  <Shimmer width="64%" />
                  <Shimmer width="56%" />
                </span>
              </div>
            </div>
          </BookingSection>

          <BookingSection title="Products">
            <ul className={styles.items}>
              <li className={styles.item}>
                <div className={styles.itemHead}>
                  <Shimmer className={catalog.productThumbHold} />
                  <span className={styles.itemCopy}>
                    <Shimmer width="52%" />
                    <Shimmer width="72%" />
                  </span>
                </div>
              </li>
            </ul>
          </BookingSection>
        </div>

        <div className={styles.deskMoney}>
          <BookingSection title="Prices & Total">
            <div className={styles.breakdown}>
              <Shimmer width="4.5rem" />
              <ul className={styles.breakdownList}>
                <li className={styles.breakdownLine}>
                  <Shimmer width="40%" />
                  <Shimmer width="28%" />
                  <Shimmer width="64%" />
                </li>
              </ul>
              {HOLD_AMOUNTS.map((label) => (
                <p key={label} className={styles.breakdownRow}>
                  <span>{label}</span>
                  <Shimmer width="4.5rem" />
                </p>
              ))}
              <p className={styles.breakdownTotal}>
                <span>Total</span>
                <Shimmer width="5rem" />
              </p>
            </div>
          </BookingSection>
        </div>
      </div>

      <BookingSection title="Status changes">
        <ul className={styles.statusAuditList}>
          <li className={styles.statusAuditRow}>
            <Shimmer className={styles.holdPill} />
            <Shimmer width="8rem" />
          </li>
          <li className={styles.statusAuditRow}>
            <Shimmer className={styles.holdPill} />
            <Shimmer width="8rem" />
          </li>
        </ul>
      </BookingSection>

      <div className={styles.eventsAction}>
        <button type="button" className={catalog.ghost} onClick={() => openAppPath(bookingsAuditsPath(id))}>
          Audit Events
        </button>
      </div>
    </div>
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

function auditWhen(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    const date = iso.slice(0, 10);
    const time = iso.slice(11, 16);
    return time ? `${date} ${time}` : date;
  }
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(parsed);
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")} ${value("hour")}:${value("minute")} IST`;
}

async function loadStatusAudits(bookingId: string): Promise<BookingAudit[]> {
  const snap = await getDocs(collection(getFirebaseFirestore(), "bookings", bookingId, "audits"));
  return snap.docs
    .flatMap((row) => {
      const audit = auditFromData(row.id, row.data() as Record<string, unknown>);
      return audit && audit.eventType !== "others" ? [audit] : [];
    })
    .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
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

export function BookingDetail({ id }: { id: string }) {
  const { user } = useAuth();
  const [status, setStatus] = useState<"loading" | "ready" | "missing" | "denied" | "error">("loading");
  const [booking, setBooking] = useState<BookingDoc | null>(null);
  const [customer, setCustomer] = useState<ChosenCustomer | null>(null);
  const [lines, setLines] = useState<LineView[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState<"invoice" | null>(null);
  const [invoiceUrl, setInvoiceUrl] = useState<string | null>(null);
  const [statusAudits, setStatusAudits] = useState<BookingAudit[]>([]);

  async function reload() {
    setStatus((current) => (current === "ready" ? "ready" : "loading"));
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
      const [chosen, lineRows, invoice, audits] = await Promise.all([
        loadCustomer(next.customerId),
        loadLines(next),
        invoiceDownloadUrl(next.id).catch(() => null),
        loadStatusAudits(next.id),
      ]);
      setBooking(next);
      setCustomer(chosen);
      setLines(lineRows);
      setInvoiceUrl(invoice);
      setStatusAudits(audits);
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

  const invoiceExists = Boolean(invoiceUrl || booking?.invoice);
  const canGenerate = Boolean(
    booking &&
      booking.type === "offline" &&
      booking.payment &&
      booking.status !== "pending" &&
      booking.status !== "requested" &&
      booking.status !== "completed",
  );
  const showInvoice = Boolean(canGenerate || invoiceExists);
  const gstPreview = booking ? quotedGst(lines, booking.days) : null;

  async function staffId(): Promise<string> {
    if (!user) return "";
    const token = await user.getIdTokenResult();
    return typeof token.claims.customerId === "string" ? token.claims.customerId : "";
  }

  async function onInvoice() {
    if (!booking || booking.status === "completed") return;
    setBusy("invoice");
    setMessage("");
    try {
      const names: Record<string, string> = {};
      const lineGst: Record<string, number | null> = {};
      for (const line of lines) {
        names[line.catalogId] = line.name;
        lineGst[line.catalogId] = line.gst;
      }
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
        lineGst,
        refund: invoiceRefundFromBooking(booking),
      });
      await uploadOfflineInvoice(booking.id, pdf);
      await saveBookingInvoice(booking.id);
      const url = await invoiceDownloadUrl(booking.id);
      setInvoiceUrl(url);
    } catch {
      setMessage("Could not generate the invoice.");
    } finally {
      setBusy(null);
    }
  }

  if (status === "loading") {
    return <BookingDetailHold id={id} />;
  }

  if (status !== "ready" || !booking) {
    return (
      <p className={catalog.error} role="alert">
        {message}
      </p>
    );
  }

  return (
    <div className={`${styles.desk} ${styles.deskFill}`}>
      <BookingStatusActions
        booking={booking}
        recordedBy={staffId}
        onDone={reload}
        onError={setMessage}
      />
      <div className={styles.identityStrip}>
        <span className={styles.hitName}>{booking.id}</span>
        <span className={styles.hitMeta}>{booking.type}</span>
        <span className={styles.hitMeta}>{booking.source}</span>
        <span className={styles.hitMeta}>{handoverLabel(booking.handover)}</span>
        <span className={styles.statusPill} data-status={booking.status}>
          {booking.status}
        </span>
      </div>

      <div className={styles.deskGrid}>
        <div className={styles.deskFacts}>
          <BookingSection title="Dates">
            {booking.status === "requested" || booking.status === "pending" ? (
              <BookingQuote booking={booking} onSaved={reload} onError={setMessage} />
            ) : (
              <div className={styles.dateCard}>
                <div className={styles.datePoint}>
                  <span className={styles.dateLabel}>Delivery</span>
                  <span className={styles.dateValue}>{bookingWhen(booking.deliveryDate)}</span>
                </div>
                <span className={styles.dateJoin} aria-hidden>
                  →
                </span>
                <div className={styles.datePoint}>
                  <span className={styles.dateLabel}>Pickup</span>
                  <span className={styles.dateValue}>{bookingWhen(booking.pickupDate)}</span>
                </div>
              </div>
            )}
          </BookingSection>

          <BookingSection title="Customer">
            {customer ? (
              <div className={customer.mapUrl ? `${styles.chosen} ${styles.chosenMap}` : styles.chosen}>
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
                  </span>
                </div>
                {customer.mapUrl ? (
                  <a
                    className={styles.mapLink}
                    href={customer.mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Open map"
                  >
                    <Icon name="map-pin" size={16} />
                  </a>
                ) : null}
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
        </div>

        <div className={styles.deskMoney}>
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
              {booking.totalPrices.delivery > 0 ? (
                <p className={styles.breakdownRow}>
                  <span>Delivery</span>
                  <span>{rupees(booking.totalPrices.delivery)}</span>
                </p>
              ) : null}
              {booking.totalPrices.pickup > 0 ? (
                <p className={styles.breakdownRow}>
                  <span>Pickup</span>
                  <span>{rupees(booking.totalPrices.pickup)}</span>
                </p>
              ) : null}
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

          {booking.type === "offline" ? <BookingLifecycle booking={booking} /> : null}

          {showInvoice ? (
            <BookingSection title="Invoice">
              <div className={catalog.formActions}>
                {canGenerate ? (
                  <button type="button" className={catalog.ghost} disabled={busy !== null} onClick={() => void onInvoice()}>
                    {busy === "invoice" ? "Saving…" : "Generate"}
                  </button>
                ) : null}
                {invoiceExists ? (
                  <button
                    type="button"
                    className={catalog.ghost}
                    disabled={!invoiceUrl}
                    onClick={() => invoiceUrl && window.open(invoiceUrl, "_blank", "noopener")}
                  >
                    Open
                  </button>
                ) : null}
              </div>
            </BookingSection>
          ) : null}
        </div>
      </div>

      {message ? (
        <p className={catalog.error} role="alert">
          {message}
        </p>
      ) : null}

      <BookingSection title="Status changes">
        {statusAudits.length === 0 ? (
          <p className={styles.hitMeta}>No status changes.</p>
        ) : (
          <ul className={styles.statusAuditList}>
            {statusAudits.map((audit) => (
              <li key={audit.id} className={styles.statusAuditRow}>
                <span className={styles.statusPill} data-status={audit.eventType}>
                  {audit.eventType}
                </span>
                <span className={styles.hitMeta}>{auditWhen(audit.at)}</span>
              </li>
            ))}
          </ul>
        )}
      </BookingSection>

      <div className={styles.eventsAction}>
        <button type="button" className={catalog.ghost} onClick={() => openAppPath(bookingsAuditsPath(booking.id))}>
          Audit Events
        </button>
      </div>
    </div>
  );
}
