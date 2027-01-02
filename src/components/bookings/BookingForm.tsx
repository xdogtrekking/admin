"use client";

import { useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import { collection, doc, getDoc, getDocs, limit, orderBy, query, where } from "firebase/firestore";
import { openAppPath } from "@/lib/appPath";
import {
  HANDOVER_HOME,
  HANDOVER_OPTIONS,
  bookingHandoverTime,
  bookingIsoToCalendarDate,
  bookingsDetailPath,
  bookingsListPath,
  calendarDateToBookingIso,
  deliveryForHandover,
  bookingHoursRangeLabel,
  handoverEndName,
  handoverLabel,
  handoverStartName,
  isBookingHandover,
  isBookingTime,
  handoverValue,
  isStorePickup,
  pickupForHandover,
  chargedSecurity,
  createPendingOffline,
  newBookingId,
  parseMoneyInput,
  rentalDays,
  rentalWithinLimit,
  rupees,
  sizesFromAttributes,
  type BookingItem,
  type BookingOffer,
  type HandoverChoice,
  type OfflineSource,
} from "@/lib/bookings";
import { comboFromData, gstOnAmount, productFromData, rentalAmountForDays, type BuyPrice, type CatalogAsset, type DayPrice } from "@/lib/catalog";
import { DayPicker } from "@/components/DayPicker";
import { capitaliseFirstLetter, customerSearchQuery } from "@/lib/customerSearch";
import { isCartConfigDoc } from "@/lib/customers/cartView";
import { rememberCustomerSnap } from "@/lib/customers/displayCache";
import { isIsoDate } from "@/lib/deskDate";
import { getFirebaseFirestore } from "@/lib/firebase";
import { useAuth } from "@/components/AuthProvider";
import { useStaffGate } from "@/components/StaffShell";
import { CustomerPhoto } from "@/components/customers/CustomerPhoto";
import { Icon } from "@/components/Icon";
import { OptionMenu } from "@/components/OptionMenu";
import { ProductThumb } from "@/components/catalog/shared/ProductThumb";
import { Shimmer, shimmerClass } from "@/components/Shimmer";
import catalog from "@/components/catalog/shared/catalog.module.css";
import { BookingDates } from "./BookingDates";
import { BookingTimePicker } from "./BookingTimePicker";
import styles from "./bookings.module.css";

type ChosenCustomer = { id: string; billingName: string; phone: string; photo: string };

type DraftLine = {
  key: string;
  kind: "product" | "combo";
  catalogId: string;
  name: string;
  qty: number;
  size: string;
  sizes: string[];
  securityDeposit: number | null;
  securityOverride: number | null;
  gst: number | null;
  dayPrices: DayPrice[];
  buy: boolean;
  rent: boolean;
  buyPrice: BuyPrice | null;
  assets: CatalogAsset[];
  ogImageUrl: string;
};

type CatalogHit = {
  id: string;
  name: string;
  kind: "product" | "combo";
  assets: CatalogAsset[];
  ogImageUrl: string;
};

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function cartConfigDate(value: unknown): string {
  const raw = text(value);
  if (!raw) return "";
  const day = bookingIsoToCalendarDate(raw);
  return isIsoDate(day) ? day : "";
}

function moneyFrom(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}

function moneyDraft(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
}

function quotedRental(lines: DraftLine[], days: number): number | null {
  if (lines.length === 0 || days < 1) return null;
  let total = 0;
  for (const line of lines) {
    const unit = rentalAmountForDays(line.dayPrices, days);
    if (unit == null) return null;
    total += unit * line.qty;
  }
  return Math.round(total * 100) / 100;
}

function quotedGst(lines: DraftLine[], days: number): number | null {
  if (lines.length === 0 || days < 1) return null;
  let total = 0;
  for (const line of lines) {
    const unit = rentalAmountForDays(line.dayPrices, days);
    if (unit == null) return null;
    total += gstOnAmount(unit * line.qty, line.gst);
  }
  return Math.round(total * 100) / 100;
}

function lineRental(line: DraftLine, days: number): number | null {
  const unit = rentalAmountForDays(line.dayPrices, days);
  if (unit == null) return null;
  return Math.round(unit * line.qty * 100) / 100;
}

function payableBuy(price: BuyPrice): number {
  return price.discountedPrice != null && Number.isFinite(price.discountedPrice) ? price.discountedPrice : price.price;
}

function quotedSale(lines: DraftLine[]): number | null {
  if (lines.length === 0) return null;
  let total = 0;
  for (const line of lines) {
    if (!line.buyPrice) return null;
    total += payableBuy(line.buyPrice) * line.qty;
  }
  return Math.round(total * 100) / 100;
}

function quotedBuyGst(lines: DraftLine[]): number | null {
  if (lines.length === 0) return null;
  let total = 0;
  for (const line of lines) {
    if (!line.buyPrice) return null;
    total += gstOnAmount(payableBuy(line.buyPrice) * line.qty, line.gst);
  }
  return Math.round(total * 100) / 100;
}

function lineSale(line: DraftLine): number | null {
  if (!line.buyPrice) return null;
  return Math.round(payableBuy(line.buyPrice) * line.qty * 100) / 100;
}

function lineToItem(line: DraftLine, offer: BookingOffer): BookingItem | null {
  if (!line.catalogId || line.qty < 1) return null;
  if (line.kind === "product" && line.sizes.length > 0 && !line.size) return null;
  const item: BookingItem = { qty: line.qty, offer };
  if (line.kind === "combo") item.comboId = line.catalogId;
  else {
    item.productId = line.catalogId;
    if (line.size) item.size = line.size;
  }
  if (offer === "rent") {
    if (line.securityDeposit != null) item.securityDeposit = line.securityDeposit;
    if (line.securityOverride != null) item.securityOverride = line.securityOverride;
    if (line.dayPrices.length > 0) item.dayPrices = line.dayPrices.slice(0, 12);
  }
  return item;
}

async function loadCustomer(id: string): Promise<ChosenCustomer | null> {
  const snap = await getDoc(doc(getFirebaseFirestore(), "customers", id));
  rememberCustomerSnap(snap);
  if (!snap.exists()) return null;
  const data = snap.data() as Record<string, unknown>;
  return chosenFromData(snap.id, data);
}

function chosenFromData(id: string, data: Record<string, unknown>): ChosenCustomer {
  return {
    id,
    billingName: text(data.billingName) || id,
    phone: text(data.phone),
    photo: text(data.photo),
  };
}

function catalogHitFrom(kind: "product" | "combo", id: string, data: Record<string, unknown>): CatalogHit {
  const parsed = kind === "combo" ? comboFromData(id, data) : productFromData(id, data);
  return {
    id,
    name: parsed.name || id,
    kind,
    assets: parsed.assets,
    ogImageUrl: parsed.ogImageUrl,
  };
}

function BookingSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.section}>
      <h3 className={styles.sectionTitle}>{title}</h3>
      {children}
    </section>
  );
}

async function catalogLine(kind: "product" | "combo", id: string, qty: number, size: string): Promise<DraftLine | null> {
  const snap = await getDoc(doc(getFirebaseFirestore(), kind === "combo" ? "combos" : "products", id));
  if (!snap.exists()) return null;
  const data = snap.data() as Record<string, unknown>;
  const parsed = kind === "combo" ? comboFromData(snap.id, data) : productFromData(snap.id, data);
  const sizes = kind === "product" ? sizesFromAttributes(data.attributes) : [];
  return {
    key: `${kind}:${snap.id}:${size}`,
    kind,
    catalogId: snap.id,
    name: parsed.name || snap.id,
    qty,
    size: sizes.includes(size) ? size : (sizes[0] ?? ""),
    sizes,
    securityDeposit: moneyFrom(data.securityDeposit),
    securityOverride: null,
    gst: parsed.gst,
    dayPrices: parsed.dayPrices,
    buy: parsed.buy,
    rent: parsed.rent,
    buyPrice: parsed.buyPrice,
    assets: parsed.assets,
    ogImageUrl: parsed.ogImageUrl,
  };
}

export function BookingForm({ source, customerId }: { source: OfflineSource; customerId: string }) {
  const { user } = useAuth();
  const gate = useStaffGate();
  const [ready, setReady] = useState(false);
  const [customer, setCustomer] = useState<ChosenCustomer | null>(null);
  const [customerQuery, setCustomerQuery] = useState("");
  const [customerHits, setCustomerHits] = useState<ChosenCustomer[]>([]);
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [deliveryDate, setDeliveryDate] = useState("");
  const [pickupDate, setPickupDate] = useState("");
  const [deliveryTime, setDeliveryTime] = useState("");
  const [pickupTime, setPickupTime] = useState("");
  const deliveryTimeId = useId();
  const pickupTimeId = useId();
  const handoverId = useId();
  const offerId = useId();
  const deliveryDateId = useId();
  const [offer, setOffer] = useState<BookingOffer>("rent");
  const [handover, setHandover] = useState<HandoverChoice>(HANDOVER_HOME);
  const [daysDraft, setDaysDraft] = useState("");
  const [rentalDraft, setRentalDraft] = useState("");
  const [deliveryCostDraft, setDeliveryCostDraft] = useState("0");
  const [pickupCostDraft, setPickupCostDraft] = useState("0");
  const [depositDraft, setDepositDraft] = useState("0");
  const [catalogQuery, setCatalogQuery] = useState("");
  const [catalogHits, setCatalogHits] = useState<CatalogHit[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loadMessage, setLoadMessage] = useState("");

  const derivedDays = rentalDays(deliveryDate, pickupDate);
  const items = lines.flatMap((line) => {
    const item = lineToItem(line, offer);
    return item ? [item] : [];
  });
  const daysCountForSecurity = Number(daysDraft);
  const computedSecurity =
    offer === "rent" && Number.isInteger(daysCountForSecurity) && daysCountForSecurity >= 1
      ? chargedSecurity(
          lines.map((line) => ({
            rental: lineRental(line, daysCountForSecurity),
            ...(line.securityOverride != null ? { securityOverride: line.securityOverride } : {}),
          })),
        )
      : offer === "rent" && lines.length === 0
        ? 0
        : null;

  useEffect(() => {
    if (gate !== "ready") return;
    let cancelled = false;
    async function boot() {
      if (source !== "cart") {
        setReady(true);
        return;
      }
      if (!customerId) {
        setLoadMessage("This cart booking needs a customer.");
        setReady(true);
        return;
      }
      try {
        const chosen = await loadCustomer(customerId);
        if (cancelled) return;
        if (!chosen) {
          setLoadMessage("That customer was not found.");
          setReady(true);
          return;
        }
        setCustomer(chosen);
        try {
          const configSnap = await getDoc(doc(getFirebaseFirestore(), "customers", chosen.id, "cart", "config"));
          if (cancelled) return;
          if (configSnap.exists()) {
            const config = configSnap.data() as Record<string, unknown>;
            const nextDelivery = cartConfigDate(config.deliveryDate);
            const nextPickup = cartConfigDate(config.pickupDate);
            if (nextDelivery) setDeliveryDate(nextDelivery);
            if (nextPickup) setPickupDate(nextPickup);
            const nextDeliveryTime = bookingHandoverTime(text(config.deliveryDate));
            const nextPickupTime = bookingHandoverTime(text(config.pickupDate));
            if (nextDeliveryTime) setDeliveryTime(nextDeliveryTime);
            if (nextPickupTime) setPickupTime(nextPickupTime);
            if (isBookingHandover(config.handover)) {
              const nextHandover = handoverLabel(config.handover);
              setHandover(nextHandover);
              if (isStorePickup(nextHandover)) {
                setDeliveryCostDraft("0");
                setPickupCostDraft("0");
              }
            }
          }
        } catch {
          // Missing or unreadable config leaves dates and handover staff-entered.
        }
        const snap = await getDocs(collection(getFirebaseFirestore(), "customers", chosen.id, "cart"));
        if (cancelled) return;
        const next: DraftLine[] = [];
        for (const row of snap.docs) {
          if (isCartConfigDoc(row.id)) continue;
          const data = row.data() as Record<string, unknown>;
          const qty = typeof data.quantity === "number" && Number.isInteger(data.quantity) && data.quantity >= 1 ? data.quantity : 1;
          const productId = text(data.productId);
          const comboId = text(data.comboId);
          const size = text(data.size);
          const line = productId
            ? await catalogLine("product", productId, qty, size)
            : comboId
              ? await catalogLine("combo", comboId, qty, "")
              : null;
          if (line) next.push({ ...line, key: row.id });
        }
        if (cancelled) return;
        setLines(next);
        if (next.length === 0) setLoadMessage("This cart is empty.");
      } catch {
        if (!cancelled) setLoadMessage("Could not prefill this cart.");
      } finally {
        if (!cancelled) setReady(true);
      }
    }
    void boot();
    return () => {
      cancelled = true;
    };
  }, [source, customerId, gate]);

  useEffect(() => {
    setDaysDraft(derivedDays != null ? String(derivedDays) : "");
  }, [derivedDays]);

  useEffect(() => {
    if (offer === "buy") {
      setDepositDraft("0");
      return;
    }
    setDepositDraft(computedSecurity == null ? "" : String(computedSecurity));
  }, [computedSecurity, offer]);

  useEffect(() => {
    if (offer === "buy") {
      const amount = quotedSale(lines);
      setRentalDraft(amount == null ? "" : moneyDraft(amount));
      return;
    }
    const days = Number(daysDraft);
    const amount = Number.isInteger(days) && days >= 1 ? quotedRental(lines, days) : null;
    setRentalDraft(amount == null ? "" : moneyDraft(amount));
  }, [daysDraft, lines, offer]);

  async function searchCustomers(event?: FormEvent) {
    event?.preventDefault();
    setError("");
    const typed = capitaliseFirstLetter(customerQuery);
    if (typed !== customerQuery) setCustomerQuery(typed);
    const parsed = customerSearchQuery(typed);
    try {
      if (parsed.kind === "phone") {
        const snap = await getDocs(
          query(collection(getFirebaseFirestore(), "customers"), where("phone", "==", `+91${parsed.phone}`)),
        );
        setCustomerHits(
          snap.docs.map((row) => {
            rememberCustomerSnap(row);
            return chosenFromData(row.id, row.data() as Record<string, unknown>);
          }),
        );
        return;
      }
      const prefix = parsed.kind === "prefix" ? parsed.prefix : "";
      const snap = await getDocs(
        query(
          collection(getFirebaseFirestore(), "customers"),
          orderBy("billingName"),
          ...(prefix ? [where("billingName", ">=", prefix), where("billingName", "<=", `${prefix}\uf8ff`)] : []),
          limit(8),
        ),
      );
      setCustomerHits(
        snap.docs.map((row) => {
          rememberCustomerSnap(row);
          return chosenFromData(row.id, row.data() as Record<string, unknown>);
        }),
      );
    } catch {
      setError("Could not search customers.");
    }
  }

  async function searchCatalog(event?: FormEvent) {
    event?.preventDefault();
    setError("");
    const typed = capitaliseFirstLetter(catalogQuery);
    if (typed !== catalogQuery) setCatalogQuery(typed);
    const prefix = typed.trim();
    try {
      const nameRange = (collectionName: "products" | "combos") =>
        getDocs(
          query(
            collection(getFirebaseFirestore(), collectionName),
            orderBy("name"),
            ...(prefix ? [where("name", ">=", prefix), where("name", "<=", `${prefix}\uf8ff`)] : []),
            limit(8),
          ),
        );
      const [productSnap, comboSnap] = await Promise.all([nameRange("products"), nameRange("combos")]);
      const hits = [
        ...productSnap.docs.flatMap((row) => {
          const data = row.data() as Record<string, unknown>;
          const parsed = productFromData(row.id, data);
          if (offer === "buy" ? !parsed.buy : !parsed.rent) return [];
          return [catalogHitFrom("product", row.id, data)];
        }),
        ...comboSnap.docs.flatMap((row) => {
          const data = row.data() as Record<string, unknown>;
          const parsed = comboFromData(row.id, data);
          if (offer === "buy" ? !parsed.buy : !parsed.rent) return [];
          return [catalogHitFrom("combo", row.id, data)];
        }),
      ].sort((a, b) => a.name.localeCompare(b.name, "en-IN"));
      setCatalogHits(hits);
    } catch {
      setError("Could not search the catalogue.");
    }
  }

  async function addHit(hit: CatalogHit) {
    setError("");
    const line = await catalogLine(hit.kind, hit.id, 1, "");
    if (!line) {
      setError("That catalogue record could not be loaded.");
      return;
    }
    if (offer === "buy" && (!line.buy || !line.buyPrice)) {
      setError("That item has no buy price.");
      return;
    }
    if (offer === "rent" && !line.rent) {
      setError("That item is not offered for rent.");
      return;
    }
    setLines((current) => {
      if (current.length >= 8) return current;
      return [...current, { ...line, key: `${hit.kind}:${hit.id}:${current.length}` }];
    });
    setCatalogHits([]);
    setCatalogQuery("");
  }

  async function onSubmit() {
    if (busy || !user || !customer) return;
    setError("");
    if (items.length === 0 || items.length !== lines.length) {
      setError("Add at least one product or combo. A sized product needs a size.");
      return;
    }
    if (items.length > 8) {
      setError("A booking can hold at most 8 lines.");
      return;
    }
    if (offer === "rent" && items.some((item) => (item.dayPrices?.length ?? 0) > 12)) {
      setError("A line can lock at most 12 day-price rows.");
      return;
    }
    const startName = handoverStartName(handover).toLowerCase();
    const endName = handoverEndName(handover).toLowerCase();
    if (offer === "buy") {
      if (!deliveryDate) {
        setError("Choose a delivery date.");
        return;
      }
      if (!isBookingTime(deliveryTime)) {
        setError(`Choose delivery time from ${bookingHoursRangeLabel()}.`);
        return;
      }
    } else {
      const days = Number(daysDraft);
      if (!Number.isInteger(days) || days < 1) {
        setError("Days must be a whole number of at least 1.");
        return;
      }
      if (!deliveryDate || !pickupDate || derivedDays == null || !rentalWithinLimit(deliveryDate, pickupDate)) {
        setError(`Choose ${startName} and ${endName} dates.`);
        return;
      }
      if (!isBookingTime(deliveryTime) || !isBookingTime(pickupTime)) {
        setError(`Choose ${startName} and ${endName} times from ${bookingHoursRangeLabel()}.`);
        return;
      }
      if (deliveryDate === pickupDate && pickupTime < deliveryTime) {
        setError(`${handoverEndName(handover)} time must be on or after ${startName} time.`);
        return;
      }
    }
    const rental = parseMoneyInput(rentalDraft);
    const storePickup = isStorePickup(handover);
    const deliveryCost = storePickup ? { ok: true as const, value: 0 } : parseMoneyInput(deliveryCostDraft);
    const pickupCost = offer === "buy" || storePickup ? { ok: true as const, value: 0 } : parseMoneyInput(pickupCostDraft);
    const deposit = offer === "buy" ? { ok: true as const, value: 0 } : parseMoneyInput(depositDraft);
    if (!rental.ok) {
      setError(rental.error);
      return;
    }
    if (!deliveryCost.ok) {
      setError(deliveryCost.error);
      return;
    }
    if (!pickupCost.ok) {
      setError(pickupCost.error);
      return;
    }
    if (!deposit.ok) {
      setError(deposit.error);
      return;
    }
    const token = await user.getIdTokenResult();
    const createdBy = typeof token.claims.customerId === "string" ? token.claims.customerId : "";
    if (!createdBy) {
      setError("This phone has no customer id on its token.");
      return;
    }
    setBusy(true);
    try {
      const id = newBookingId();
      await createPendingOffline(
        offer === "buy"
          ? {
              offer: "buy",
              id,
              source,
              handover: handoverValue(handover),
              customerId: customer.id,
              items,
              deliveryDate: calendarDateToBookingIso(deliveryDate, deliveryTime),
              totalPrices: {
                sale: rental.value,
                delivery: deliveryForHandover(handover, deliveryCost.value),
              },
              createdBy,
            }
          : {
              offer: "rent",
              id,
              source,
              handover: handoverValue(handover),
              customerId: customer.id,
              items,
              deliveryDate: calendarDateToBookingIso(deliveryDate, deliveryTime),
              pickupDate: calendarDateToBookingIso(pickupDate, pickupTime),
              days: Number(daysDraft),
              totalPrices: {
                rental: rental.value,
                delivery: deliveryForHandover(handover, deliveryCost.value),
                pickup: pickupForHandover(handover, pickupCost.value),
                security: deposit.value,
              },
              createdBy,
            },
      );
      openAppPath(bookingsDetailPath(id));
    } catch {
      setError("Could not create this booking.");
      setBusy(false);
    }
  }

  const rentalParsed = parseMoneyInput(rentalDraft);
  const storePickup = isStorePickup(handover);
  const deliveryParsed = storePickup ? { ok: true as const, value: 0 } : parseMoneyInput(deliveryCostDraft);
  const pickupParsed = offer === "buy" || storePickup ? { ok: true as const, value: 0 } : parseMoneyInput(pickupCostDraft);
  const depositParsed = offer === "buy" ? { ok: true as const, value: 0 } : parseMoneyInput(depositDraft);
  const totalPreview =
    rentalParsed.ok && deliveryParsed.ok && pickupParsed.ok && depositParsed.ok
      ? rentalParsed.value + deliveryParsed.value + pickupParsed.value + depositParsed.value
      : null;
  const daysCount = Number(daysDraft);
  const daysOk = Number.isInteger(daysCount) && daysCount >= 1;
  const gstPreview = offer === "buy" ? quotedBuyGst(lines) : daysOk ? quotedGst(lines, daysCount) : null;

  if (!ready || gate !== "ready") {
    return (
      <div className={catalog.form} aria-busy="true">
        <h2 className={catalog.formTitle}>{source === "cart" ? "New booking from cart" : "New offline booking"}</h2>
        <BookingSection title="Offer">
          <div className={catalog.fields}>
            <Shimmer className={catalog.input} />
          </div>
        </BookingSection>
        <BookingSection title="Customer">
          <div className={styles.chosen}>
            <div className={styles.identity}>
              <Shimmer className={shimmerClass.photo} />
              <span className={styles.itemCopy}>
                <Shimmer width="48%" />
                <Shimmer width="64%" />
              </span>
            </div>
          </div>
        </BookingSection>
        <BookingSection title="Dates">
          <div className={styles.picker}>
            <Shimmer className={catalog.input} />
            <div className={styles.timeRow}>
              <Shimmer className={catalog.input} />
              <Shimmer className={catalog.input} />
            </div>
          </div>
        </BookingSection>
        <BookingSection title="Products">
          <div className={styles.item}>
            <div className={styles.itemHead}>
              <Shimmer className={catalog.productThumbHold} />
              <span className={styles.itemCopy}>
                <Shimmer width="52%" />
                <Shimmer width="72%" />
              </span>
            </div>
          </div>
        </BookingSection>
        <BookingSection title="Breakdown & Total">
          <div className={catalog.fields}>
            <Shimmer className={catalog.input} />
            <Shimmer className={catalog.input} />
          </div>
          <div className={styles.breakdown}>
            <p className={styles.breakdownDays}>
              <Shimmer width="4.5rem" />
            </p>
            <p className={styles.breakdownTotal}>
              <span>Total</span>
              <Shimmer width="5rem" />
            </p>
          </div>
        </BookingSection>
      </div>
    );
  }

  return (
    <div className={catalog.form}>
      <h2 className={catalog.formTitle}>{source === "cart" ? "New booking from cart" : "New offline booking"}</h2>
      {loadMessage ? <p className={catalog.note}>{loadMessage}</p> : null}

      <BookingSection title="Offer">
        <div className={catalog.fields}>
          <label className={catalog.label}>
            <span id={offerId}>Buy or rent</span>
            <OptionMenu
              labelledBy={offerId}
              value={offer === "buy" ? "Buy" : "Rent"}
              options={["Rent", "Buy"]}
              onChange={(value) => {
                const next: BookingOffer = value === "Buy" ? "buy" : "rent";
                setOffer(next);
                setLines([]);
                setCatalogHits([]);
                setCatalogQuery("");
              }}
            />
          </label>
        </div>
      </BookingSection>

      <BookingSection title="Customer">
      <div className={catalog.fields}>
        <div className={`${catalog.fieldsWide} ${styles.picker}`}>
          {customer ? (
            <div className={styles.chosen}>
              <div className={styles.identity}>
                <CustomerPhoto stored={customer.photo} />
                <div className={styles.itemCopy}>
                  <p className={styles.hitName}>{customer.billingName || "Unnamed customer"}</p>
                  <p className={styles.hitMeta}>
                    {customer.id} · {customer.phone}
                  </p>
                </div>
              </div>
              {source === "bookings" ? (
                <button type="button" className={catalog.ghost} onClick={() => setCustomer(null)}>
                  Change
                </button>
              ) : null}
            </div>
          ) : source === "cart" ? null : (
            <form className={styles.tools} onSubmit={(event) => void searchCustomers(event)}>
              <label className={styles.search} htmlFor="booking-customer-search">
                <span className={styles.sr}>Phone Number or Name</span>
                <input
                  id="booking-customer-search"
                  name="q"
                  type="text"
                  autoComplete="off"
                  placeholder="Phone Number or Name"
                  value={customerQuery}
                  onChange={(event) => setCustomerQuery(capitaliseFirstLetter(event.target.value))}
                />
              </label>
              <button type="submit" className={styles.toolButton} aria-label="Search">
                <Icon name="search" size={16} />
              </button>
              {customerQuery || customerHits.length > 0 ? (
                <button
                  type="button"
                  className={styles.toolButton}
                  aria-label="Cancel search"
                  onClick={() => {
                    setCustomerQuery("");
                    setCustomerHits([]);
                  }}
                >
                  <Icon name="close" size={16} />
                </button>
              ) : null}
            </form>
          )}
          {source !== "cart" && !customer && customerHits.length > 0 ? (
            <ul className={styles.hits}>
              {customerHits.map((hit) => (
                <li key={hit.id}>
                  <button
                    type="button"
                    className={`${styles.hit} ${styles.hitRow}`}
                    onClick={() => {
                      setCustomer(hit);
                      setCustomerHits([]);
                      setCustomerQuery("");
                    }}
                  >
                    <CustomerPhoto stored={hit.photo} />
                    <span className={styles.itemCopy}>
                      <span className={styles.hitName}>{hit.billingName || "Unnamed customer"}</span>
                      <span className={styles.hitMeta}>
                        {hit.id} · {hit.phone}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
      </BookingSection>

      <BookingSection title="Dates">
      <div className={styles.picker}>
        {offer === "buy" ? (
          <label className={catalog.label}>
            <span id={deliveryDateId}>Delivery</span>
            <DayPicker labelledBy={deliveryDateId} value={deliveryDate || null} onChange={setDeliveryDate} />
          </label>
        ) : (
          <BookingDates
            handover={handover}
            start={deliveryDate}
            end={pickupDate}
            onChange={(next) => {
              setDeliveryDate(next.start);
              setPickupDate(next.end);
            }}
          />
        )}
        <div className={styles.timeRow}>
          <label className={catalog.label}>
            <span id={deliveryTimeId}>Delivery Time</span>
            <BookingTimePicker labelledBy={deliveryTimeId} value={deliveryTime} onChange={setDeliveryTime} />
          </label>
          {offer === "buy" ? null : (
            <label className={catalog.label}>
              <span id={pickupTimeId}>Pickup Time</span>
              <BookingTimePicker labelledBy={pickupTimeId} value={pickupTime} onChange={setPickupTime} />
            </label>
          )}
        </div>
        {offer === "buy" ? null : (
          <div className={catalog.fields}>
            <label className={catalog.label}>
              Days
              <input className={catalog.input} inputMode="numeric" value={daysDraft} onChange={(event) => setDaysDraft(event.target.value)} />
            </label>
          </div>
        )}
      </div>
      </BookingSection>

      <BookingSection title="Products">
      <div className={styles.picker}>
          <form className={styles.tools} onSubmit={(event) => void searchCatalog(event)}>
            <label className={styles.search} htmlFor="booking-catalog-search">
              <span className={styles.sr}>Product or Combo name</span>
              <input
                id="booking-catalog-search"
                name="q"
                type="text"
                autoComplete="off"
                placeholder="Product or Combo name"
                value={catalogQuery}
                onChange={(event) => setCatalogQuery(capitaliseFirstLetter(event.target.value))}
              />
            </label>
            <button type="submit" className={styles.toolButton} aria-label="Search">
              <Icon name="search" size={16} />
            </button>
            {catalogQuery || catalogHits.length > 0 ? (
              <button
                type="button"
                className={styles.toolButton}
                aria-label="Cancel search"
                onClick={() => {
                  setCatalogQuery("");
                  setCatalogHits([]);
                }}
              >
                <Icon name="close" size={16} />
              </button>
            ) : null}
          </form>
          {catalogHits.length > 0 ? (
            <ul className={styles.hits}>
              {catalogHits.map((hit) => (
                <li key={`${hit.kind}:${hit.id}`}>
                  <button type="button" className={`${styles.hit} ${styles.hitRow}`} onClick={() => void addHit(hit)}>
                    <ProductThumb product={hit} />
                    <span className={styles.itemCopy}>
                      <span className={styles.hitName}>{hit.name}</span>
                      <span className={styles.hitMeta}>
                        {hit.kind} · {hit.id}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
      </div>

      <ul className={styles.items}>
        {lines.map((line) => (
          <li key={line.key} className={styles.item}>
            <div className={styles.itemHead}>
              <ProductThumb product={line} />
              <div className={styles.itemCopy}>
                <span className={styles.hitName}>{line.name}</span>
                <p className={styles.hitMeta}>
                  {line.kind} · {line.catalogId}
                  {offer === "rent" && line.securityOverride != null ? ` · override ${rupees(line.securityOverride)}` : ""}
                </p>
              </div>
              <div className={styles.itemActions}>
                <button
                  type="button"
                  className={styles.remove}
                  aria-label="Delete"
                  onClick={() => setLines((current) => current.filter((row) => row.key !== line.key))}
                >
                  <Icon name="delete" size={16} />
                </button>
                <div className={styles.qty}>
                  <span id={`${line.key}-qty`} className={styles.sr}>
                    Quantity
                  </span>
                  <div className={styles.stepper} role="group" aria-labelledby={`${line.key}-qty`}>
                    <button
                      type="button"
                      className={styles.step}
                      aria-label="Decrease quantity"
                      onClick={() => {
                        const next = Math.max(1, line.qty - 1);
                        if (next === line.qty) return;
                        setLines((current) => current.map((row) => (row.key === line.key ? { ...row, qty: next } : row)));
                      }}
                    >
                      <Icon name="minus" size={12} />
                    </button>
                    <span className={styles.qtyValue}>{line.qty}</span>
                    <button
                      type="button"
                      className={styles.step}
                      aria-label="Increase quantity"
                      onClick={() =>
                        setLines((current) => current.map((row) => (row.key === line.key ? { ...row, qty: row.qty + 1 } : row)))
                      }
                    >
                      <Icon name="plus" size={12} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
            {line.sizes.length > 0 || offer === "rent" ? (
              <div className={styles.itemFields}>
                {line.sizes.length > 0 ? (
                  <label className={catalog.label}>
                    <span id={`${line.key}-size`}>Size</span>
                    <OptionMenu
                      labelledBy={`${line.key}-size`}
                      value={line.size || line.sizes[0] || ""}
                      options={line.sizes}
                      onChange={(size) => setLines((current) => current.map((row) => (row.key === line.key ? { ...row, size } : row)))}
                    />
                  </label>
                ) : null}
                {offer === "rent" ? (
                  <label className={catalog.label}>
                    Security override
                    <input
                      className={catalog.input}
                      inputMode="numeric"
                      value={line.securityOverride == null ? "" : String(line.securityOverride)}
                      onChange={(event) => {
                        const raw = event.target.value.trim();
                        const next = raw === "" ? null : Number(raw);
                        setLines((current) =>
                          current.map((row) =>
                            row.key === line.key
                              ? { ...row, securityOverride: next != null && Number.isInteger(next) && next >= 0 ? next : row.securityOverride }
                              : row,
                          ),
                        );
                      }}
                    />
                  </label>
                ) : null}
              </div>
            ) : null}
          </li>
        ))}
      </ul>
      </BookingSection>

      <BookingSection title="Breakdown & Total">
        <div className={catalog.fields}>
          <label className={catalog.label}>
            {offer === "buy" ? "Sale" : "Rental"}
            <input className={catalog.input} inputMode="decimal" value={rentalDraft} onChange={(event) => setRentalDraft(event.target.value)} />
          </label>
          {offer === "buy" && lines.length > 0 && quotedSale(lines) == null ? (
            <p className={`${catalog.note} ${catalog.fieldsWide}`}>No buy price is set for these items.</p>
          ) : null}
          {offer === "rent" && lines.length > 0 && Number.isInteger(Number(daysDraft)) && Number(daysDraft) >= 1 && quotedRental(lines, Number(daysDraft)) == null ? (
            <p className={`${catalog.note} ${catalog.fieldsWide}`}>No rental price is set for these days.</p>
          ) : null}
          <label className={catalog.label}>
            <span id={handoverId}>Handover</span>
            <OptionMenu
              labelledBy={handoverId}
              value={handover}
              options={HANDOVER_OPTIONS}
              onChange={(value) => {
                const next = value as HandoverChoice;
                setHandover(next);
                if (isStorePickup(next)) {
                  setDeliveryCostDraft("0");
                  setPickupCostDraft("0");
                }
              }}
            />
          </label>
          {storePickup ? null : (
            <label className={catalog.label}>
              Delivery cost
              <input className={catalog.input} inputMode="decimal" value={deliveryCostDraft} onChange={(event) => setDeliveryCostDraft(event.target.value)} />
            </label>
          )}
          {offer === "buy" || storePickup ? null : (
            <label className={catalog.label}>
              Pickup cost
              <input className={catalog.input} inputMode="decimal" value={pickupCostDraft} onChange={(event) => setPickupCostDraft(event.target.value)} />
            </label>
          )}
          {offer === "buy" ? null : (
            <label className={catalog.label}>
              Security deposit
              <input className={catalog.input} inputMode="decimal" value={depositDraft} onChange={(event) => setDepositDraft(event.target.value)} />
            </label>
          )}
        </div>

        <div className={styles.breakdown}>
          <p className={styles.breakdownDays}>
            {offer === "buy"
              ? deliveryDate
                ? "Buy"
                : "Choose a delivery date."
              : daysOk
                ? `${daysCount} ${daysCount === 1 ? "day" : "days"}`
                : `Choose ${handoverStartName(handover).toLowerCase()} and ${handoverEndName(handover).toLowerCase()} dates.`}
          </p>
          {lines.length > 0 ? (
            <ul className={styles.breakdownList}>
              {lines.map((line) => {
                if (offer === "buy") {
                  const amount = lineSale(line);
                  const unit = line.buyPrice ? payableBuy(line.buyPrice) : null;
                  return (
                    <li key={line.key} className={styles.breakdownLine}>
                      <p className={styles.breakdownName}>{line.name}</p>
                      {unit != null && amount != null ? (
                        <p className={styles.hitMeta}>
                          {rupees(unit)} × {line.qty} = {rupees(amount)}
                        </p>
                      ) : (
                        <p className={styles.hitMeta}>Line total shows when the item has a buy price.</p>
                      )}
                    </li>
                  );
                }
                const amount = daysOk ? lineRental(line, daysCount) : null;
                const perDay = amount != null && line.qty > 0 ? amount / daysCount / line.qty : null;
                return (
                  <li key={line.key} className={styles.breakdownLine}>
                    <p className={styles.breakdownName}>{line.name}</p>
                    {perDay != null && amount != null ? (
                      <>
                        <p className={styles.hitMeta}>{rupees(perDay)} per day</p>
                        <p className={styles.hitMeta}>
                          {rupees(perDay)} × {daysCount} days × {line.qty} = {rupees(amount)}
                        </p>
                      </>
                    ) : (
                      <p className={styles.hitMeta}>Line total shows when the dates have a price.</p>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : null}
          <p className={styles.breakdownRow}>
            <span>{offer === "buy" ? "Sale" : "Rental"}</span>
            <span>{rentalParsed.ok ? rupees(rentalParsed.value) : "—"}</span>
          </p>
          {offer === "buy" ? null : (
            <p className={styles.breakdownRow}>
              <span>Security deposit</span>
              <span>{depositParsed.ok ? rupees(depositParsed.value) : "—"}</span>
            </p>
          )}
          <p className={styles.breakdownRow}>
            <span>GST</span>
            <span>{gstPreview != null ? rupees(gstPreview) : "—"}</span>
          </p>
          <p className={styles.breakdownRow}>
            <span>Delivery and Pickup</span>
            <span>
              {deliveryParsed.ok && pickupParsed.ok
                ? rupees(Math.round((deliveryParsed.value + pickupParsed.value) * 100) / 100)
                : "—"}
            </span>
          </p>
          <p className={styles.breakdownTotal}>
            <span>Total</span>
            <span>{totalPreview == null ? "—" : rupees(totalPreview)}</span>
          </p>
        </div>
      </BookingSection>

      {error ? (
        <p className={catalog.error} role="alert">
          {error}
        </p>
      ) : null}
      <div className={catalog.formActions}>
        <button type="button" className={catalog.primary} disabled={busy || !customer || items.length === 0} onClick={() => void onSubmit()}>
          {busy ? "Saving…" : "Create"}
        </button>
        <button type="button" className={catalog.ghost} disabled={busy} onClick={() => openAppPath(bookingsListPath())}>
          Cancel
        </button>
      </div>
    </div>
  );
}
