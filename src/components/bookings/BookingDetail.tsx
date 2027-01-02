"use client";

import { useEffect, useState, type ReactNode } from "react";
import { doc, getDoc } from "firebase/firestore";
import {
  bookingDeskDate,
  bookingFromData,
  deliveryPickupKmCopy,
  bookingInvoiceReady,
  bookingWhatsAppText,
  invoiceDownloadUrl,
  handoverEndName,
  handoverLabel,
  handoverPairTitle,
  handoverStartName,
  isBuyBooking,
  isStorePickup,
  invoiceRefundFromBooking,
  latLngFrom,
  mapsGoogleUrl,
  offlineInvoicePdf,
  rupees,
  saveBookingInvoice,
  uploadOfflineInvoice,
  type BookingDoc,
  type BookingSectionId,
} from "@/lib/bookings";
import { comboFromData, gstOnAmount, productFromData, rentalAmountForDays, type BuyPrice, type CatalogAsset } from "@/lib/catalog";
import { rememberCustomerSnap } from "@/lib/customers/displayCache";
import { getFirebaseFirestore } from "@/lib/firebase";
import { useAuth } from "@/components/AuthProvider";
import { useStaffGate } from "@/components/StaffShell";
import { CustomerPhoto } from "@/components/customers/CustomerPhoto";
import { Icon } from "@/components/Icon";
import { ProductThumb } from "@/components/catalog/shared/ProductThumb";
import { Shimmer, shimmerClass } from "@/components/Shimmer";
import catalog from "@/components/catalog/shared/catalog.module.css";
import { BookingAudits } from "./BookingAudits";
import { BookingWhatsApp } from "./BookingWhatsApp";
import { BookingLifecycle } from "./BookingLifecycle";
import { BookingQuoteDates, BookingQuotePrices, BookingQuoteProvider, BookingQuoteSave } from "./BookingQuote";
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
  securityOverride: number | null;
  gst: number | null;
  dayPrices: { days: number; price: number; discountedPrice?: number }[];
  buyPrice: BuyPrice | null;
  assets: CatalogAsset[];
  ogImageUrl: string;
};

function BookingSection({ title, section, children }: { title: string; section: BookingSectionId; children: ReactNode }) {
  return (
    <section className={styles.section} id={section}>
      <h3 className={styles.sectionTitle}>{title}</h3>
      {children}
    </section>
  );
}

const HOLD_CRUMBS = ["pending", "confirmed", "delivered", "returned", "completed"] as const;
const HOLD_AMOUNTS = ["Rental", "Security deposit", "GST", "Delivery and Pickup"] as const;

export function BookingDetailHold() {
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
            <div className={styles.crumbBranch}>
              <div className={styles.crumb} data-place="end">
                <span className={styles.crumbShape}>
                  <span className={styles.crumbLabel}>
                    <Shimmer className={styles.holdCrumb} />
                  </span>
                </span>
              </div>
            </div>
          </div>
        </nav>
        <Shimmer className={styles.statusDetails} width="6.5rem" />
      </div>
      <div className={styles.identityStrip}>
        <Shimmer width="5.5rem" />
        <Shimmer width="3.5rem" />
        <Shimmer width="4.5rem" />
        <Shimmer width="6.5rem" />
        <Shimmer className={styles.holdPill} />
      </div>

      <div className={styles.deskGrid}>
        <div className={styles.deskFacts}>
          <BookingSection title="Dates" section="dates">
            <div className={styles.picker}>
              <Shimmer width="88%" />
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
              <div className={styles.timeRow}>
                <label className={catalog.label}>
                  Delivery Time
                  <Shimmer className={shimmerClass.control} />
                </label>
                <label className={catalog.label}>
                  Pickup Time
                  <Shimmer className={shimmerClass.control} />
                </label>
              </div>
              <Shimmer width="62%" />
              <Shimmer width="28%" />
            </div>
          </BookingSection>

          <BookingSection title="Delivery & pickup" section="delivery_pickup">
            <div className={styles.priceStack}>
              <label className={catalog.label}>
                Delivery
                <Shimmer className={shimmerClass.control} />
              </label>
              <label className={catalog.label}>
                Pickup
                <Shimmer className={shimmerClass.control} />
              </label>
              <label className={catalog.label}>
                Security deposit
                <Shimmer className={shimmerClass.control} />
              </label>
            </div>
            <div className={catalog.formActions}>
              <Shimmer className={styles.holdSave} />
            </div>
          </BookingSection>

          <BookingSection title="Customer" section="customer">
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

          <BookingSection title="Products" section="products">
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
          <BookingSection title="Breakdown & Total" section="breakdown">
            <div className={styles.breakdown}>
              <p className={styles.breakdownDays}>
                <Shimmer width="4.5rem" />
              </p>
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

      <BookingSection title="Events" section="events">
        <div className={styles.listTable}>
          <div className={`${styles.listHead} ${styles.auditHead}`}>
            <span>Reported by</span>
            <span>Event</span>
            <span>When</span>
            <span>Refund</span>
            <span>Amount</span>
          </div>
          <ul className={styles.listRows}>
            {Array.from({ length: 3 }, (_, index) => (
              <li key={index}>
                <div className={`${styles.listRow} ${styles.auditRow}`}>
                  <Shimmer width="70%" />
                  <Shimmer width="80%" />
                  <Shimmer width="60%" />
                  <Shimmer width="50%" />
                  <Shimmer width="40%" />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </BookingSection>
    </div>
  );
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

async function loadCustomer(id: string): Promise<ChosenCustomer | null> {
  const snap = await getDoc(doc(getFirebaseFirestore(), "customers", id));
  rememberCustomerSnap(snap);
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
        securityOverride: item.securityOverride ?? null,
        gst: parsed?.gst ?? null,
        dayPrices: item.dayPrices ?? parsed?.dayPrices ?? [],
        buyPrice: parsed?.buyPrice ?? null,
        assets: parsed?.assets ?? [],
        ogImageUrl: parsed?.ogImageUrl ?? "",
      };
    }),
  );
}

function payableBuy(price: BuyPrice): number {
  return price.discountedPrice != null && Number.isFinite(price.discountedPrice) ? price.discountedPrice : price.price;
}

function quotedBuyGst(lines: LineView[]): number | null {
  if (lines.length === 0) return null;
  let total = 0;
  for (const line of lines) {
    if (!line.buyPrice) return null;
    total += gstOnAmount(payableBuy(line.buyPrice) * line.qty, line.gst);
  }
  return Math.round(total * 100) / 100;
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

export function BookingDetail({ id, section = "" }: { id: string; section?: BookingSectionId | "" }) {
  const { user } = useAuth();
  const gate = useStaffGate();
  const [status, setStatus] = useState<"loading" | "ready" | "missing" | "denied" | "error">("loading");
  const [booking, setBooking] = useState<BookingDoc | null>(null);
  const [customer, setCustomer] = useState<ChosenCustomer | null>(null);
  const [lines, setLines] = useState<LineView[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState<"invoice" | null>(null);
  const [invoiceUrl, setInvoiceUrl] = useState<string | null>(null);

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
      const [chosen, lineRows, invoice] = await Promise.all([
        loadCustomer(next.customerId),
        loadLines(next),
        bookingInvoiceReady(next.status) ? invoiceDownloadUrl(next.id).catch(() => null) : Promise.resolve(null),
      ]);
      setBooking(next);
      setCustomer(chosen);
      setLines(lineRows);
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
    if (gate !== "ready") return;
    void reload();
  }, [id, gate]);

  useEffect(() => {
    if (!section) return;
    const node = document.getElementById(section);
    if (!node) return;
    node.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [section, status, booking?.updatedAt]);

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
  const gstPreview = booking
    ? isBuyBooking(booking)
      ? quotedBuyGst(lines)
      : quotedGst(lines, booking.days)
    : null;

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
      const url = bookingInvoiceReady(booking.status) ? await invoiceDownloadUrl(booking.id) : null;
      setInvoiceUrl(url);
    } catch {
      setMessage("Could not generate the invoice.");
    } finally {
      setBusy(null);
    }
  }

  if (status === "loading") {
    return <BookingDetailHold />;
  }

  if (status !== "ready" || !booking) {
    return (
      <p className={catalog.error} role="alert">
        {message}
      </p>
    );
  }

  const desk = (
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
        <span className={styles.hitMeta}>{booking.offer}</span>
        <span className={styles.hitMeta}>{booking.source}</span>
        <span className={styles.hitMeta}>{handoverLabel(booking.handover)}</span>
        <span className={styles.statusPill} data-status={booking.status}>
          {booking.status}
        </span>
      </div>

      {message ? (
        <p className={catalog.error} role="alert">
          {message}
        </p>
      ) : null}

      <div className={styles.deskGrid}>
        <div className={styles.deskFacts}>
          <BookingSection title="Dates" section="dates">
            {booking.status === "requested" || booking.status === "pending" ? (
              <BookingQuoteDates />
            ) : (
              <div className={styles.dateCard}>
                <div className={styles.datePoint}>
                  <span className={styles.dateLabel}>{handoverStartName(booking.handover)}</span>
                  <span className={styles.dateValue}>{bookingDeskDate(booking.deliveryDate)}</span>
                </div>
                {isBuyBooking(booking) ? null : (
                  <>
                    <span className={styles.dateJoin} aria-hidden>
                      →
                    </span>
                    <div className={styles.datePoint}>
                      <span className={styles.dateLabel}>{handoverEndName(booking.handover)}</span>
                      <span className={styles.dateValue}>{bookingDeskDate(booking.pickupDate)}</span>
                    </div>
                  </>
                )}
              </div>
            )}
          </BookingSection>

          <BookingSection title={handoverPairTitle(booking.handover)} section="delivery_pickup">
            {booking.status === "requested" || booking.status === "pending" ? (
              <>
                <BookingQuotePrices />
                <BookingQuoteSave />
              </>
            ) : isStorePickup(booking.handover) ? (
              <p className={catalog.note}>{isBuyBooking(booking) ? "Store pickup has no delivery price." : "Store pickup has no pickup or dropoff price."}</p>
            ) : (
              <div className={styles.priceStack}>
                <p className={styles.breakdownRow}>
                  <span>Delivery</span>
                  <span>{rupees(booking.totalPrices.delivery)}</span>
                </p>
                {isBuyBooking(booking) ? null : (
                  <p className={styles.breakdownRow}>
                    <span>Pickup</span>
                    <span>{rupees(booking.totalPrices.pickup)}</span>
                  </p>
                )}
              </div>
            )}
          </BookingSection>

          <BookingSection title="Customer" section="customer">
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

          <BookingSection title="Products" section="products">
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
                        {line.securityOverride != null ? ` · override ${rupees(line.securityOverride)}` : ""}
                      </span>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </BookingSection>
        </div>

        <div className={styles.deskMoney}>
          <BookingSection title="Breakdown & Total" section="breakdown">
            <div className={styles.breakdown}>
              <p className={styles.breakdownDays}>{isBuyBooking(booking) ? "Buy" : `${booking.days} days`}</p>
              <ul className={styles.breakdownList}>
                {lines.map((line) => {
                  if (isBuyBooking(booking)) {
                    const unit = line.buyPrice ? payableBuy(line.buyPrice) : null;
                    const amount = unit == null ? null : Math.round(unit * line.qty * 100) / 100;
                    return (
                      <li key={line.key} className={styles.breakdownLine}>
                        <p className={styles.breakdownName}>{line.name}</p>
                        {unit != null && amount != null ? (
                          <p className={styles.hitMeta}>
                            {rupees(unit)} × {line.qty} = {rupees(amount)}
                          </p>
                        ) : (
                          <p className={styles.hitMeta}>No buy price is set for this item.</p>
                        )}
                      </li>
                    );
                  }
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
                {booking.handover === "home_delivery" && booking.km != null ? (
                  <li className={styles.breakdownLine}>
                    <p className={styles.breakdownName}>Delivery & Pickup</p>
                    <p className={styles.hitMeta}>
                      {deliveryPickupKmCopy(booking.km, isBuyBooking(booking) ? "buy" : "rent")}
                      {` = ${rupees(
                        booking.totalPrices.delivery + (isBuyBooking(booking) ? 0 : booking.totalPrices.pickup),
                      )}`}
                    </p>
                  </li>
                ) : null}
              </ul>
              <p className={styles.breakdownRow}>
                <span>{isBuyBooking(booking) ? "Sale" : "Rental"}</span>
                <span>{rupees(isBuyBooking(booking) ? booking.totalPrices.sale : booking.totalPrices.rental)}</span>
              </p>
              {isBuyBooking(booking) ? null : (
                <p className={styles.breakdownRow}>
                  <span>Security deposit</span>
                  <span>{rupees(booking.totalPrices.security)}</span>
                </p>
              )}
              <p className={styles.breakdownRow}>
                <span>GST</span>
                <span>{gstPreview != null ? rupees(gstPreview) : "—"}</span>
              </p>
              <p className={styles.breakdownRow}>
                <span>Delivery and Pickup</span>
                <span>
                  {rupees(
                    Math.round(
                      (booking.totalPrices.delivery + (isBuyBooking(booking) ? 0 : booking.totalPrices.pickup)) * 100,
                    ) / 100,
                  )}
                </span>
              </p>
              <p className={styles.breakdownTotal}>
                <span>Total</span>
                <span>{rupees(booking.totalPrices.amount)}</span>
              </p>
            </div>
          </BookingSection>

          {booking.payment ? (
            <BookingSection title="Payment" section="payment">
              <p className={styles.hitMeta}>
                {booking.payment.method} · {rupees(booking.payment.amount)}
              </p>
              {booking.payment.externalId ? <p className={styles.hitMeta}>{booking.payment.externalId}</p> : null}
            </BookingSection>
          ) : null}

          {showInvoice ? (
            <BookingSection title="Invoice" section="invoice">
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

          {booking.type === "offline" ? <BookingLifecycle booking={booking} /> : null}
        </div>
      </div>

      <BookingSection title="Events" section="events">
        <BookingAudits id={booking.id} reloadKey={booking.updatedAt} />
      </BookingSection>
      {customer ? (
        <BookingWhatsApp phone={customer.phone} text={bookingWhatsAppText(booking, customer.billingName)} />
      ) : null}
    </div>
  );

  if (booking.status === "requested" || booking.status === "pending") {
    return (
      <BookingQuoteProvider booking={booking} onSaved={reload} onError={setMessage}>
        {desk}
      </BookingQuoteProvider>
    );
  }
  return desk;
}
