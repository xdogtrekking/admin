"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent, type MouseEvent } from "react";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
  updateDoc,
  where,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { capitaliseFirstLetter, customerSearchQuery } from "@/lib/customerSearch";
import { openAppPath } from "@/lib/appPath";
import {
  bookingFromData,
  bookingTableWhen,
  bookingsCreatePath,
  bookingsDetailPath,
  rupees,
  type BookingDoc,
} from "@/lib/bookings";
import { customerDetailPath, openCustomer, type RecordSection } from "@/lib/customerRoute";
import { isCartConfigDoc, presentCartLines, type CartLineView } from "@/lib/customers/cartView";
import { evictCustomerDoc, rememberCustomerSnap } from "@/lib/customers/displayCache";
import { getFirebaseFirestore, storageDownloadUrl } from "@/lib/firebase";
import { formatStoredPhone, telHref } from "@/lib/phone";
import { useAuth } from "./AuthProvider";
import { Icon } from "./Icon";
import { OptionMenu } from "./OptionMenu";
import { Shimmer, shimmerClass } from "./Shimmer";
import { useStaffGate } from "./StaffShell";
import type { IconName } from "./icons";
import { CustomerPhoto } from "./customers/CustomerPhoto";
import styles from "./CustomerRecords.module.css";

/** Phone / alternate phone on the customer page — tap opens the device dialer. */
function PhoneDialLink({ phone, empty = "—" }: { phone: string; empty?: string }) {
  const href = telHref(phone);
  if (!href) return <>{phone.trim() ? formatStoredPhone(phone) : empty}</>;
  return (
    <a
      className={styles.phoneLink}
      href={href}
      // Mobile WebKit often selects phone-looking text instead of following tel:.
      // Force the dialer navigation on the same tap.
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        window.location.assign(href);
      }}
    >
      {formatStoredPhone(phone)}
    </a>
  );
}

const documentTypes = [
  { type: "aadhaar", label: "Aadhaar" },
  { type: "dl", label: "DL" },
  { type: "voter_id", label: "Voter ID" },
  { type: "college_id", label: "College ID" },
] as const;

type IdFile = { type: string; file: string };

const customerRoles = ["user", "ops", "editor", "admin", "rider"] as const;
/** Roles the customer and roles detail menus may assign. Admin is set only on the customer record. */
const assignableRoles = ["user", "ops", "editor", "rider"] as const;
const staffRoles = ["ops", "editor", "admin", "rider"] as const;
type CustomerRole = (typeof customerRoles)[number];
type AssignableRole = (typeof assignableRoles)[number];
type StaffRole = (typeof staffRoles)[number];

function isAssignableRole(role: string): role is AssignableRole {
  return (assignableRoles as readonly string[]).includes(role);
}

function roleLabel(role: string) {
  return role.charAt(0).toUpperCase() + role.slice(1);
}

function RoleTag({ role }: { role: StaffRole }) {
  return (
    <span className={styles.roleTag} data-role={role}>
      {roleLabel(role)}
    </span>
  );
}

type ConfirmAction = { kind: "enabled"; next: boolean } | { kind: "role"; next: AssignableRole };

function confirmCopy(name: string, action: ConfirmAction, currentRole: string) {
  if (action.kind === "enabled") {
    return action.next
      ? { title: `Enable ${name}?`, body: "They can sign in again.", label: "Enable" }
      : { title: `Disable ${name}?`, body: "They are signed out until this is turned on.", label: "Disable" };
  }
  return {
    title: `Change ${name} from ${currentRole} to ${action.next}?`,
    body: "The new role applies the next time they sign in.",
    label: "Change role",
  };
}

type Customer = {
  id: string;
  docId: string;
  billingName: string;
  phone: string;
  alternatePhone: string;
  address: string;
  enabled: boolean;
  role: CustomerRole;
  photo: string;
  documents: IdFile[];
};

function asRole(value: unknown): CustomerRole {
  return customerRoles.includes(value as CustomerRole) ? (value as CustomerRole) : "user";
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asDocuments(data: Record<string, unknown>): IdFile[] {
  const many = data.idDocuments;
  if (Array.isArray(many)) {
    return many.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const row = item as { type?: unknown; file?: unknown };
      if (typeof row.type !== "string" || typeof row.file !== "string") return [];
      return [{ type: row.type, file: row.file }];
    });
  }
  const one = data.idDocument;
  if (one && typeof one === "object") {
    const row = one as { type?: unknown; file?: unknown };
    if (typeof row.type === "string" && typeof row.file === "string") {
      return [{ type: row.type, file: row.file }];
    }
  }
  return [];
}

function isPdf(url: string): boolean {
  const path = decodeURIComponent(url.split("?")[0] ?? "").toLowerCase();
  return path.endsWith(".pdf");
}

async function previewFile(blob: Blob, stored: string): Promise<{ pdf: boolean; blob: Blob }> {
  const bytes = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
  const head = String.fromCharCode(...bytes.slice(0, 4));
  const type = blob.type.toLowerCase();
  const unnamed = type === "" || type === "application/octet-stream";
  const pdf = type === "application/pdf" || head === "%PDF" || (unnamed && isPdf(stored));
  if (pdf) {
    return { pdf: true, blob: type === "application/pdf" ? blob : new Blob([blob], { type: "application/pdf" }) };
  }
  let image = type.startsWith("image/") ? type : "";
  if (!image) {
    if (bytes[0] === 0xff && bytes[1] === 0xd8) image = "image/jpeg";
    else if (bytes[0] === 0x89 && bytes[1] === 0x50) image = "image/png";
    else if (head === "GIF8") image = "image/gif";
    else if (head === "RIFF") image = "image/webp";
    else image = "image/jpeg";
  }
  return { pdf: false, blob: type === image ? blob : new Blob([blob], { type: image }) };
}

function DocumentBox({ type, label, file }: { type: string; label: string; file?: string }) {
  const [phase, setPhase] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [src, setSrc] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [pdf, setPdf] = useState(false);
  const previewUrlRef = useRef("");
  const alive = useRef(true);

  useEffect(() => {
    return () => {
      alive.current = false;
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);
  const heading = (
    <>
      <span className={styles.docIcon} aria-hidden>
        <DocIcon type={type} />
      </span>
      <span className={styles.docLabel}>{label}</span>
    </>
  );

  if (!file) {
    return (
      <div className={styles.docBox} data-selected="false">
        <div className={styles.docHead}>{heading}</div>
      </div>
    );
  }

  const stored = file;
  const openHref = src || (/^https?:\/\//i.test(stored) ? stored : "");

  function rememberPreview(url: string) {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = url;
    setPreviewUrl(url);
  }

  async function load() {
    if (phase === "loading" || phase === "ready") return;
    setPhase("loading");
    try {
      const href = await storageDownloadUrl(stored);
      const response = await fetch(href);
      if (!response.ok) throw new Error("Could not load this document.");
      const fileBlob = await previewFile(await response.blob(), stored);
      const url = URL.createObjectURL(fileBlob.blob);
      if (!alive.current) {
        URL.revokeObjectURL(url);
        return;
      }
      setSrc(href);
      setPdf(fileBlob.pdf);
      rememberPreview(url);
      setPhase("ready");
    } catch {
      if (alive.current) setPhase("error");
    }
  }

  function openFile(event: MouseEvent<HTMLAnchorElement>) {
    if (openHref) return;
    event.preventDefault();
    const tab = window.open("", "_blank");
    if (tab) tab.opener = null;
    void storageDownloadUrl(stored)
      .then((next) => {
        setSrc(next);
        if (tab) tab.location.replace(next);
      })
      .catch(() => {
        tab?.close();
        setPhase("error");
      });
  }

  return (
    <div className={styles.docBox} data-selected="true" aria-busy={phase === "loading"}>
      <button
        type="button"
        className={styles.docHead}
        aria-expanded={phase === "ready"}
        aria-label={phase === "ready" ? label : `Load ${label}`}
        onClick={() => {
          void load();
        }}
      >
        {heading}
      </button>
      {phase === "loading" ? <Shimmer className={shimmerClass.preview} /> : null}
      {phase === "error" ? (
        <p className={`${styles.docStatus} ${styles.docStatusError}`} role="alert">
          Could not load this document.
        </p>
      ) : null}
      {phase === "ready" && previewUrl ? (
        <div className={styles.previewWrap}>
          {pdf ? (
            <iframe title={`${label} preview`} src={`${previewUrl}#toolbar=0&navpanes=0&view=Fit`} className={styles.previewFrame} />
          ) : (
            <img src={previewUrl} alt="" className={styles.previewImg} />
          )}
          <a
            className={styles.docOpen}
            href={openHref || "#"}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${label} in a new tab`}
            onClick={openFile}
          >
            <Icon name="open" size={16} />
          </a>
        </div>
      ) : null}
    </div>
  );
}

const documentIcons: Record<string, IconName> = {
  aadhaar: "aadhaar",
  dl: "dl",
  voter_id: "voter-id",
  college_id: "college-id",
};

function DocIcon({ type }: { type: string }) {
  const name = documentIcons[type];
  if (!name) return null;
  return <Icon name={name} size={22} />;
}

function customerFromData(docId: string, data: Record<string, unknown>): Customer {
  return {
    id: text(data.id) || docId,
    docId,
    billingName: text(data.billingName),
    phone: text(data.phone),
    alternatePhone: text(data.alternatePhone),
    address: text(data.address),
    photo: text(data.photo),
    enabled: data.enabled !== false,
    role: asRole(data.role),
    documents: asDocuments(data),
  };
}

function readError(error: unknown): "denied" | "index" | "error" {
  const code =
    error && typeof error === "object" && "code" in error ? String((error as { code: unknown }).code) : "";
  if (code.includes("permission-denied")) return "denied";
  if (code.includes("failed-precondition")) return "index";
  return "error";
}

function cartText(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function cartLineFromData(
  docId: string,
  data: Record<string, unknown>,
): Omit<CartLineView, "name" | "image" | "collectionName" | "pageUrl" | "members"> {
  return {
    docId,
    id: cartText(data.id) || docId,
    customerId: cartText(data.customerId),
    productId: cartText(data.productId),
    comboId: cartText(data.comboId),
    quantity: typeof data.quantity === "number" && Number.isFinite(data.quantity) ? data.quantity : null,
    size: cartText(data.size),
    collectionId: cartText(data.collectionId),
    updatedAt: cartText(data.updatedAt),
  };
}

function CartThumb({ src, name }: { src: string; name: string }) {
  const [status, setStatus] = useState<"loading" | "ready" | "empty">(src ? "loading" : "empty");

  useEffect(() => {
    setStatus(src ? "loading" : "empty");
  }, [src]);

  return (
    <span className={styles.cartThumb}>
      {status === "loading" ? <Shimmer className={styles.cartThumbShimmer} /> : null}
      {src ? (
        <img
          className={styles.cartThumbImg}
          src={src}
          alt={name}
          hidden={status !== "ready"}
          onLoad={() => setStatus("ready")}
          onError={() => setStatus("empty")}
        />
      ) : null}
    </span>
  );
}

function CartOpenLink({ href, name }: { href: string; name: string }) {
  return (
    <a
      className={styles.cartOpen}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Open ${name} in a new tab`}
    >
      <Icon name="open" size={16} />
    </a>
  );
}

function CartLineRow({ line }: { line: CartLineView }) {
  const [open, setOpen] = useState(false);
  const isCombo = Boolean(line.comboId);
  const expandId = `${line.docId}-members`;

  return (
    <li className={styles.cartLineStack}>
      <div className={styles.cartLine}>
        <CartThumb src={line.image} name={line.name} />
        <div className={styles.cartBody}>
          <span className={styles.cartName}>{line.name}</span>
          <span>Quantity {line.quantity == null ? "—" : line.quantity}</span>
          {line.size ? <span>Size {line.size}</span> : null}
          {line.collectionId ? <span>Collection {line.collectionName || line.collectionId}</span> : null}
        </div>
        {isCombo ? (
          <button
            type="button"
            className={styles.cartExpand}
            aria-expanded={open}
            aria-controls={expandId}
            onClick={() => setOpen((current) => !current)}
          >
            <Icon name={open ? "chevron-down" : "chevron-right"} size={16} />
            {open ? "Hide products" : "Show products"}
          </button>
        ) : null}
        {line.pageUrl ? <CartOpenLink href={line.pageUrl} name={line.name} /> : null}
      </div>
      {isCombo && open ? (
        <ul id={expandId} className={styles.cartMembers}>
          {line.members.length === 0 ? (
            <li className={styles.cartMember}>
              <div className={styles.cartBody}>
                <span className={styles.cartName}>No member products on this combo.</span>
              </div>
            </li>
          ) : (
            line.members.map((member) => (
              <li key={member.id} className={styles.cartMember}>
                <CartThumb src={member.image} name={member.name} />
                <div className={styles.cartBody}>
                  <span className={styles.cartName}>{member.name}</span>
                </div>
                {member.pageUrl ? <CartOpenLink href={member.pageUrl} name={member.name} /> : null}
              </li>
            ))
          )}
        </ul>
      ) : null}
    </li>
  );
}

const pageSize = 25;
const shimmerRows = 6;

export function CustomerList({
  section = "customers",
  rolesOnly = false,
}: {
  section?: RecordSection;
  rolesOnly?: boolean;
}) {
  const { user } = useAuth();
  const gate = useStaffGate();
  const [status, setStatus] = useState<"loading" | "ready" | "denied" | "index" | "error">("loading");
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [message, setMessage] = useState("");
  const [queryText, setQueryText] = useState("");
  const [namePrefix, setNamePrefix] = useState("");
  const [mode, setMode] = useState<"page" | "phone" | "name">("page");
  const [hasNext, setHasNext] = useState(false);
  const [pending, setPending] = useState(false);
  const lastDoc = useRef<QueryDocumentSnapshot | null>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const request = useRef(0);

  async function loadBatch(prefix: string | undefined, append: boolean) {
    const ticket = ++request.current;
    setPending(true);
    if (!append) setStatus("loading");
    try {
      const start = rolesOnly || !append ? null : lastDoc.current;
      const listQuery = query(
        collection(getFirebaseFirestore(), "customers"),
        ...(rolesOnly ? [where("role", "in", [...staffRoles])] : []),
        orderBy("billingName"),
        ...(rolesOnly
          ? []
          : [
              ...(prefix
                ? [where("billingName", ">=", prefix), where("billingName", "<=", `${prefix}\uf8ff`)]
                : []),
              ...(start ? [startAfter(start)] : []),
              limit(pageSize + 1),
            ]),
      );
      const snap = await getDocs(listQuery);
      if (ticket !== request.current) return;
      const more = !rolesOnly && snap.docs.length > pageSize;
      const docs = more ? snap.docs.slice(0, pageSize) : snap.docs;
      lastDoc.current = docs.at(-1) ?? null;
      const rows = docs.map((item) => {
        rememberCustomerSnap(item);
        return customerFromData(item.id, item.data() as Record<string, unknown>);
      });
      setCustomers((current) => (append ? [...current, ...rows] : rows));
      setHasNext(more);
      setNamePrefix(prefix ?? "");
      setMode(prefix ? "name" : "page");
      setMessage(
        !append && docs.length === 0
          ? rolesOnly
            ? "No one holds a role other than user."
            : prefix
              ? "No customer with that name."
              : "No customers yet."
          : "",
      );
      setStatus("ready");
    } catch (error) {
      if (ticket !== request.current) return;
      const kind = readError(error);
      if (append) {
        setHasNext(false);
        setMessage(kind === "denied" ? "This phone cannot read customers." : "Could not load customers.");
      } else if (kind === "denied") {
        setStatus("denied");
        setMessage("This phone cannot read customers.");
      } else if (kind === "index" && rolesOnly) {
        setStatus("index");
        setMessage("The roles list is not ready yet.");
      } else {
        setStatus("error");
        setMessage(rolesOnly ? "Could not load roles." : "Could not load customers.");
      }
    } finally {
      if (ticket === request.current) setPending(false);
    }
  }

  async function searchCustomers(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (gate !== "ready") return;
    const typed = capitaliseFirstLetter(queryText);
    if (typed !== queryText) setQueryText(typed);
    const parsed = customerSearchQuery(typed);
    if (parsed.kind === "list") {
      void loadBatch(undefined, false);
      return;
    }
    if (parsed.kind === "prefix") {
      void loadBatch(parsed.prefix, false);
      return;
    }
    const ticket = ++request.current;
    setPending(true);
    setStatus("loading");
    try {
      const snap = await getDocs(
        query(collection(getFirebaseFirestore(), "customers"), where("phone", "==", `+91${parsed.phone}`)),
      );
      if (ticket !== request.current) return;
      const found = snap.docs.map((item) => {
        rememberCustomerSnap(item);
        return customerFromData(item.id, item.data() as Record<string, unknown>);
      });
      setCustomers(found);
      setNamePrefix("");
      setMode("phone");
      setHasNext(false);
      lastDoc.current = null;
      setMessage(found.length === 0 ? "No customer with that phone." : "");
      setStatus("ready");
    } catch (error) {
      if (ticket !== request.current) return;
      const kind = readError(error);
      if (kind === "denied") {
        setStatus("denied");
        setMessage("This phone cannot read customers.");
      } else {
        setStatus("error");
        setMessage("Could not load customers.");
      }
    } finally {
      if (ticket === request.current) setPending(false);
    }
  }

  useEffect(() => {
    if (gate !== "ready" || !user) return;
    void loadBatch(undefined, false);
    // The list loads once this phone is allowed in. Later batches load when the end is in view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gate, user]);

  useEffect(() => {
    if (rolesOnly || !hasNext || status !== "ready" || pending) return;
    const node = sentinel.current;
    if (!node) return;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      void loadBatch(mode === "name" ? namePrefix : undefined, true);
    });
    observer.observe(node);
    return () => observer.disconnect();
    // loadBatch reads the latest cursor from lastDoc.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasNext, status, pending, rolesOnly, mode, namePrefix]);

  return (
    <div className={styles.list}>
      {rolesOnly ? null : (
      <form className={styles.tools} onSubmit={(event) => void searchCustomers(event)}>
        <label className={styles.search} htmlFor="customer-search">
          <span className={styles.sr}>Phone Number or Name</span>
          <input
            id="customer-search"
            name="q"
            type="text"
            autoComplete="off"
            placeholder="Phone Number or Name"
            value={queryText}
            onChange={(event) => setQueryText(capitaliseFirstLetter(event.target.value))}
          />
        </label>
        <button type="submit" className={styles.toolButton} aria-label="Search" disabled={pending || gate !== "ready"}>
          <Icon name="search" size={16} />
        </button>
        {mode !== "page" ? (
          <button
            type="button"
            className={styles.toolButton}
            aria-label="Cancel search"
            disabled={pending}
            onClick={() => {
              setQueryText("");
              void loadBatch(undefined, false);
            }}
          >
            <Icon name="close" size={16} />
          </button>
        ) : null}
      </form>
      )}
      {status === "index" ? <p className={styles.note}>{message}</p> : null}
      {status === "denied" || status === "error" ? (
        <p className={status === "error" ? styles.error : styles.note} role={status === "error" ? "alert" : "status"}>
          {message}
        </p>
      ) : null}
      {status === "ready" && message ? <p className={styles.note}>{message}</p> : null}
      {status === "loading" || customers.length > 0 ? (
    <div className={styles.table} aria-busy={status === "loading"}>
      <div className={styles.head}>
        <span>Name</span>
        <span>ID</span>
        <span>Phone</span>
        <span>Enabled</span>
        <span>Role</span>
      </div>
      <ul className={styles.rows}>
        {status === "loading"
          ? Array.from({ length: shimmerRows }, (_, index) => (
              <li key={index}>
                <div className={styles.row}>
                  <div className={styles.identity}>
                    <Shimmer className={shimmerClass.photo} />
                    <Shimmer width="9rem" />
                  </div>
                  <Shimmer width="48%" />
                  <Shimmer width="64%" />
                  <Shimmer width="36%" />
                  <Shimmer width="40%" />
                </div>
              </li>
            ))
          : customers.map((customer) => (
          <li key={customer.docId}>
            <a
              className={styles.row}
              href={customerDetailPath(customer.docId, section)}
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
                event.preventDefault();
                openCustomer(customer.docId, section);
              }}
            >
              <span className={styles.identity}>
                <CustomerPhoto stored={customer.photo} />
                <span className={styles.rowName}>{customer.billingName || "Unnamed customer"}</span>
              </span>
              <span><span className={styles.cellLabel}>ID</span>{customer.id}</span>
              <span><span className={styles.cellLabel}>Phone</span>{customer.phone}</span>
              <span><span className={styles.cellLabel}>Enabled</span>{customer.enabled ? "true" : "false"}</span>
              <span className={styles.roleCell}>
                {customer.role === "user" ? null : (
                  <>
                    <span className={styles.sr}>Role</span>
                    <RoleTag role={customer.role} />
                  </>
                )}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </div>
      ) : null}
      {!rolesOnly && status === "ready" && hasNext ? (
        <div ref={sentinel} className={styles.sentinel} aria-hidden="true">
          <Shimmer className={styles.hold} />
        </div>
      ) : null}
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className={styles.card} aria-busy="true">
      <div className={styles.titleRow}>
        <div className={styles.identity}>
          <Shimmer className={shimmerClass.photoDetail} />
          <Shimmer width="46%" />
        </div>
        <Shimmer className={shimmerClass.switch} />
      </div>
      <dl className={styles.facts}>
        {["Customer ID", "Phone", "Delivery Address", "Role"].map((label) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
              <Shimmer width="55%" />
            </dd>
          </div>
        ))}
      </dl>
      <h3 className={styles.docsTitle}>Documents</h3>
      <div className={styles.docs}>
        {documentTypes.map((item) => (
          <div key={item.type} className={styles.docBox} data-selected="false">
            <div className={styles.docHead}>
              <span className={styles.docIcon} aria-hidden>
                <DocIcon type={item.type} />
              </span>
              <span className={styles.docLabel}>{item.label}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CustomerDetail({ id }: { id: string }) {
  const { user } = useAuth();
  const gate = useStaffGate();
  const [status, setStatus] = useState<"loading" | "ready" | "missing" | "denied" | "error">("loading");
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState<"enabled" | "role" | null>(null);
  const [actorRole, setActorRole] = useState("");
  const [rowError, setRowError] = useState("");
  const [confirm, setConfirm] = useState<ConfirmAction | null>(null);
  const [cartStatus, setCartStatus] = useState<"idle" | "loading" | "ready" | "denied" | "error">("idle");
  const [cartLines, setCartLines] = useState<CartLineView[]>([]);
  const [cartMessage, setCartMessage] = useState("");
  const [bookingStatus, setBookingStatus] = useState<"idle" | "loading" | "ready" | "denied" | "index" | "error">("idle");
  const [bookings, setBookings] = useState<BookingDoc[]>([]);
  const [bookingMessage, setBookingMessage] = useState("");
  const roleLabelId = useId();
  const confirmTitleId = useId();
  const confirmBodyId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const cartRequest = useRef(0);
  const bookingRequest = useRef(0);
  const isAdmin = actorRole === "admin";
  const canEditRole = isAdmin && customer?.role !== "admin";

  useEffect(() => {
    cartRequest.current += 1;
    bookingRequest.current += 1;
    setCartStatus("idle");
    setCartLines([]);
    setCartMessage("");
    setBookingStatus("idle");
    setBookings([]);
    setBookingMessage("");
  }, [id]);

  async function viewCart() {
    if (!customer) return;
    const ticket = ++cartRequest.current;
    setCartStatus("loading");
    setCartLines([]);
    setCartMessage("");
    try {
      const snap = await getDocs(collection(getFirebaseFirestore(), "customers", customer.docId, "cart"));
      if (ticket !== cartRequest.current) return;
      const lines = snap.docs
        .filter((item) => !isCartConfigDoc(item.id))
        .map((item) => cartLineFromData(item.id, item.data() as Record<string, unknown>));
      const presented = await presentCartLines(lines);
      if (ticket !== cartRequest.current) return;
      setCartLines(presented);
      setCartStatus("ready");
    } catch (error) {
      if (ticket !== cartRequest.current) return;
      const kind = readError(error);
      setCartStatus(kind === "denied" ? "denied" : "error");
      setCartMessage(kind === "denied" ? "This phone cannot read that cart." : "Could not load that cart.");
    }
    void viewBookings();
  }

  async function viewBookings() {
    if (!customer) return;
    const ticket = ++bookingRequest.current;
    setBookingStatus("loading");
    setBookings([]);
    setBookingMessage("");
    try {
      const snap = await getDocs(
        query(
          collection(getFirebaseFirestore(), "bookings"),
          where("customerId", "==", customer.docId),
          orderBy("createdAt", "desc"),
        ),
      );
      if (ticket !== bookingRequest.current) return;
      const next = snap.docs.flatMap((row) => {
        const booking = bookingFromData(row.id, row.data() as Record<string, unknown>);
        return booking ? [booking] : [];
      });
      setBookings(next);
      setBookingStatus("ready");
    } catch (error) {
      if (ticket !== bookingRequest.current) return;
      const kind = readError(error);
      setBookingStatus(kind);
      setBookingMessage(
        kind === "denied"
          ? "This phone cannot read those bookings."
          : kind === "index"
            ? "The bookings list is not ready yet."
            : "Could not load those bookings.",
      );
    }
  }

  useEffect(() => {
    if (gate !== "ready" || !user) return;
    let cancelled = false;

    async function load() {
      try {
        const snap = await getDoc(doc(getFirebaseFirestore(), "customers", id));
        if (cancelled) return;
        rememberCustomerSnap(snap);
        if (!snap.exists()) {
          setStatus("missing");
          setMessage("No customer with that id.");
          return;
        }
        setCustomer(customerFromData(snap.id, snap.data() as Record<string, unknown>));
        setStatus("ready");
      } catch (error) {
        if (cancelled) return;
        if (readError(error) === "denied") {
          setStatus("denied");
          setMessage("This phone cannot read customers.");
        } else {
          setStatus("error");
          setMessage("Could not load this customer.");
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [gate, user, id]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    void user.getIdTokenResult().then((token) => {
      if (cancelled) return;
      setActorRole(typeof token.claims.role === "string" ? token.claims.role : "");
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (!confirm) return;
    cancelRef.current?.focus();
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") setConfirm(null);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [confirm]);

  function askEnabled() {
    if (!customer || customer.role === "admin" || pending) return;
    setConfirm({ kind: "enabled", next: !customer.enabled });
  }

  function askRole(role: string) {
    if (!customer || customer.role === "admin" || !isAdmin || !isAssignableRole(role) || role === customer.role) return;
    setConfirm({ kind: "role", next: role });
  }

  function acceptConfirm() {
    if (!confirm) return;
    const action = confirm;
    setConfirm(null);
    if (action.kind === "enabled") void setEnabled(action.next);
    else void setRole(action.next);
  }

  function trapConfirmKeys(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Tab") return;
    const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>("button");
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    if (!first || !last) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  async function setEnabled(enabled: boolean) {
    if (!customer || customer.role === "admin") return;
    setPending("enabled");
    setRowError("");
    try {
      await updateDoc(doc(getFirebaseFirestore(), "customers", customer.docId), { enabled });
      evictCustomerDoc(customer.docId);
      setCustomer({ ...customer, enabled });
    } catch {
      setRowError(`Could not update ${customer.billingName || customer.id}.`);
    } finally {
      setPending(null);
    }
  }

  async function setRole(role: string) {
    if (!customer || customer.role === "admin" || !isAdmin || !isAssignableRole(role) || role === customer.role) return;
    const next = role;
    setPending("role");
    setRowError("");
    try {
      await updateDoc(doc(getFirebaseFirestore(), "customers", customer.docId), { role: next });
      evictCustomerDoc(customer.docId);
      setCustomer({ ...customer, role: next });
    } catch {
      setRowError(`Could not update ${customer.billingName || customer.id}.`);
    } finally {
      setPending(null);
    }
  }

  if (status === "loading") return <DetailSkeleton />;
  if (status !== "ready" || !customer) {
    return (
      <p className={status === "error" ? styles.error : styles.note} role={status === "error" ? "alert" : "status"}>
        {message}
      </p>
    );
  }

  const enabledLocked = customer.role === "admin";
  const busy = pending !== null || confirm !== null;
  const prompt = confirm
    ? confirmCopy(customer.billingName.trim() || "this customer", confirm, customer.role)
    : null;

  return (
    <div className={styles.card}>
      <div className={styles.titleRow}>
        <div className={styles.identity}>
          <CustomerPhoto stored={customer.photo} detail />
          <h2 className={styles.name}>{customer.billingName || "Unnamed customer"}</h2>
        </div>
        <div className={styles.titleActions}>
          {customer.role === "user" ? null : <RoleTag role={customer.role} />}
          <button
            type="button"
            role="switch"
            className={styles.switch}
            aria-checked={customer.enabled}
            aria-label="Enabled"
            disabled={enabledLocked || busy}
            data-locked={enabledLocked ? "true" : "false"}
            data-pending={pending === "enabled" ? "true" : "false"}
            onClick={askEnabled}
          >
            <span className={styles.switchKnob} />
          </button>
        </div>
      </div>
      <dl className={styles.facts}>
        <div>
          <dt>Customer ID</dt>
          <dd>{customer.id}</dd>
        </div>
        <div>
          <dt>Phone</dt>
          <dd>
            <PhoneDialLink phone={customer.phone} />
          </dd>
        </div>
        <div>
          <dt>Alternate Phone</dt>
          <dd>
            <PhoneDialLink phone={customer.alternatePhone} />
          </dd>
        </div>
        <div>
          <dt>Delivery Address</dt>
          <dd className={styles.address}>{customer.address}</dd>
        </div>
        {canEditRole ? null : (
          <div>
            <dt>Role</dt>
            <dd>{customer.role}</dd>
          </div>
        )}
      </dl>
      {canEditRole ? (
        <div className={styles.controls}>
          <div className={styles.role}>
            <span id={roleLabelId}>Role</span>
            <OptionMenu
              labelledBy={roleLabelId}
              value={customer.role}
              options={assignableRoles}
              disabled={busy}
              onChange={askRole}
            />
          </div>
        </div>
      ) : null}
      <h3 className={styles.docsTitle}>Documents</h3>
      <div className={styles.docs}>
        {documentTypes.map((item) => (
          <DocumentBox
            key={item.type}
            type={item.type}
            label={item.label}
            file={customer.documents.find((document) => document.type === item.type)?.file}
          />
        ))}
      </div>
      <div className={styles.cartTools}>
        <button
          type="button"
          className={styles.cartButton}
          onClick={() => void viewCart()}
        >
          View cart
        </button>
        <button
          type="button"
          className={styles.cartButton}
          onClick={() => void viewBookings()}
        >
          Previous bookings
        </button>
        <button
          type="button"
          className={styles.cartButton}
          onClick={() => openAppPath(bookingsCreatePath("cart", customer.docId))}
        >
          New booking
        </button>
      </div>
      {cartStatus !== "idle" ? (
        <div className={styles.cartPanel} aria-live="polite" aria-busy={cartStatus === "loading" ? "true" : undefined}>
          {cartStatus === "loading" ? (
            <div className={styles.cartLines}>
              <div className={styles.cartLine}>
                <span className={styles.cartThumb}>
                  <Shimmer className={styles.cartThumbShimmer} />
                </span>
                <div className={styles.cartBody}>
                  <Shimmer width="40%" />
                  <Shimmer width="64%" />
                  <Shimmer width="48%" />
                </div>
              </div>
            </div>
          ) : null}
          {cartStatus === "denied" || cartStatus === "error" ? (
            <p className={cartStatus === "error" ? styles.error : styles.note} role={cartStatus === "error" ? "alert" : "status"}>
              {cartMessage}
            </p>
          ) : null}
          {cartStatus === "ready" && cartLines.length === 0 ? <p className={styles.note}>This cart is empty.</p> : null}
          {cartStatus === "ready" && cartLines.length > 0 ? (
            <ul className={styles.cartLines}>
              {cartLines.map((line) => (
                <CartLineRow key={line.docId} line={line} />
              ))}
            </ul>
          ) : null}
          {cartStatus === "ready" ? (
            <button
              type="button"
              className={styles.cartButton}
              onClick={() => openAppPath(bookingsCreatePath("cart", customer.docId))}
            >
              New booking
            </button>
          ) : null}
        </div>
      ) : null}
      {bookingStatus !== "idle" ? (
        <div className={styles.cartPanel} aria-live="polite" aria-busy={bookingStatus === "loading" ? "true" : undefined}>
          <h3 className={styles.docsTitle}>Previous bookings</h3>
          {bookingStatus === "loading" ? (
            <div className={styles.cartLines}>
              <div className={styles.cartLine}>
                <div className={styles.cartBody}>
                  <Shimmer width="40%" />
                  <Shimmer width="64%" />
                  <Shimmer width="48%" />
                </div>
              </div>
            </div>
          ) : null}
          {bookingStatus === "denied" || bookingStatus === "index" || bookingStatus === "error" ? (
            <p className={bookingStatus === "denied" || bookingStatus === "index" ? styles.note : styles.error} role={bookingStatus === "error" ? "alert" : "status"}>
              {bookingMessage}
            </p>
          ) : null}
          {bookingStatus === "ready" && bookings.length === 0 ? <p className={styles.note}>No bookings for this customer.</p> : null}
          {bookingStatus === "ready" && bookings.length > 0 ? (
            <ul className={styles.cartLines}>
              {bookings.map((booking) => (
                <li key={booking.id}>
                  <button
                    type="button"
                    className={styles.bookingRow}
                    onClick={() => openAppPath(bookingsDetailPath(booking.id))}
                  >
                    <span className={styles.cartName}>{booking.id}</span>
                    <span className={styles.bookingMeta}>
                      {booking.type} · {booking.status}
                    </span>
                    <span className={`${styles.bookingMeta} ${styles.bookingWhen}`}>
                      {booking.offer === "buy"
                        ? bookingTableWhen(booking.deliveryDate)
                        : `${bookingTableWhen(booking.deliveryDate)} → ${bookingTableWhen(booking.pickupDate)}`}
                    </span>
                    <span className={styles.bookingMeta}>{rupees(booking.totalPrices.amount)}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
      {rowError ? (
        <p className={styles.error} role="alert">
          {rowError}
        </p>
      ) : null}
      {prompt ? (
        <div
          className={styles.confirmScrim}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setConfirm(null);
          }}
        >
          <div
            className={styles.confirm}
            role="dialog"
            aria-modal="true"
            aria-labelledby={confirmTitleId}
            aria-describedby={confirmBodyId}
            onKeyDown={trapConfirmKeys}
          >
            <h2 id={confirmTitleId} className={styles.confirmTitle}>
              {prompt.title}
            </h2>
            <p id={confirmBodyId} className={styles.confirmBody}>
              {prompt.body}
            </p>
            <div className={styles.confirmActions}>
              <button ref={cancelRef} type="button" className={styles.confirmCancel} onClick={() => setConfirm(null)}>
                Cancel
              </button>
              <button type="button" className={styles.confirmGo} onClick={acceptConfirm}>
                {prompt.label}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
