"use client";

import { useEffect, useRef, useState } from "react";
import { collection, doc, getDoc, getDocs, updateDoc } from "firebase/firestore";
import { customerDetailPath, openCustomer } from "@/lib/customerRoute";
import { getFirebaseFirestore } from "@/lib/firebase";
import { useAuth } from "./AuthProvider";
import styles from "./CustomerRecords.module.css";

const documentTypes = [
  { type: "aadhaar", label: "Aadhaar" },
  { type: "pan", label: "PAN" },
  { type: "voter_id", label: "Voter ID" },
  { type: "college_id", label: "College ID" },
] as const;

type IdFile = { type: string; file: string };

const customerRoles = ["user", "ops", "editor", "admin"] as const;
type CustomerRole = (typeof customerRoles)[number];

type Customer = {
  id: string;
  docId: string;
  billingName: string;
  phone: string;
  address: string;
  enabled: boolean;
  role: CustomerRole;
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

function DocumentBox({ type, label, file }: { type: string; label: string; file?: string }) {
  const [loaded, setLoaded] = useState(false);
  const [large, setLarge] = useState(false);
  const previewRef = useRef<HTMLButtonElement>(null);
  const pdf = file ? isPdf(file) : false;
  const heading = (
    <>
      <span className={styles.docIcon} aria-hidden>
        <DocIcon type={type} />
      </span>
      <span className={styles.docLabel}>{label}</span>
    </>
  );

  useEffect(() => {
    if (loaded) previewRef.current?.focus();
  }, [loaded]);

  if (!file) {
    return (
      <div className={styles.docBox} data-selected="false">
        <div className={styles.docHead}>{heading}</div>
      </div>
    );
  }

  return (
    <div className={styles.docBox} data-selected="true">
      {loaded ? (
        <div className={styles.docHead}>{heading}</div>
      ) : (
        <button type="button" className={styles.docHead} onClick={() => setLoaded(true)}>
          {heading}
        </button>
      )}
      {loaded ? (
        <div className={styles.previewWrap}>
          <button
            ref={previewRef}
            type="button"
            className={styles.previewOpen}
            aria-label={`Expand ${label}`}
            onClick={() => setLarge(true)}
          >
            {pdf ? <span className={styles.previewPdf}>PDF</span> : <img src={file} alt="" className={styles.previewImg} />}
          </button>
        </div>
      ) : null}
      {large ? <FilePreviewDialog label={label} url={file} pdf={pdf} onClose={() => setLarge(false)} /> : null}
    </div>
  );
}

function FilePreviewDialog({
  label,
  url,
  pdf,
  onClose,
}: {
  label: string;
  url: string;
  pdf: boolean;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  return (
    <dialog ref={dialogRef} className={styles.lightbox} aria-label={`${label} preview`} onClose={onClose}>
      {pdf ? (
        <iframe title={label} src={url} className={styles.lightboxFrame} />
      ) : (
        <img src={url} alt={label} className={styles.lightboxImg} />
      )}
      <button type="button" className={styles.close} onClick={onClose}>
        Close
      </button>
    </dialog>
  );
}

function DocIcon({ type }: { type: string }) {
  const common = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  return (
    <svg width="22" height="22" viewBox="0 0 28 28" aria-hidden>
      {type === "aadhaar" ? (
        <>
          <rect x="5" y="7" width="18" height="14" rx="2" {...common} />
          <circle cx="11" cy="14" r="2" {...common} />
          <path d="M16 12h4M16 16h4" {...common} />
        </>
      ) : null}
      {type === "pan" ? (
        <>
          <path d="M8 6h8l5 5v11a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z" {...common} />
          <path d="M16 6v5h5M10 16h8M10 19h5" {...common} />
        </>
      ) : null}
      {type === "voter_id" ? (
        <>
          <rect x="6" y="7" width="16" height="14" rx="2" {...common} />
          <path d="M11 14.5l2 2 4.5-4.5" {...common} />
        </>
      ) : null}
      {type === "college_id" ? (
        <>
          <path d="M4 12l10-5 10 5-10 5z" {...common} />
          <path d="M8 14.5V19c2.2 1.6 9.8 1.6 12 0v-4.5" {...common} />
        </>
      ) : null}
    </svg>
  );
}

function customerFromData(docId: string, data: Record<string, unknown>): Customer {
  return {
    id: text(data.id) || docId,
    docId,
    billingName: text(data.billingName),
    phone: text(data.phone),
    address: text(data.address),
    enabled: data.enabled !== false,
    role: asRole(data.role),
    documents: asDocuments(data),
  };
}

function readError(error: unknown): "denied" | "error" {
  const code =
    error && typeof error === "object" && "code" in error ? String((error as { code: unknown }).code) : "";
  return code.includes("permission-denied") ? "denied" : "error";
}

export function CustomerList() {
  const { user } = useAuth();
  const [status, setStatus] = useState<"loading" | "ready" | "denied" | "error">("loading");
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    async function load() {
      try {
        const snap = await getDocs(collection(getFirebaseFirestore(), "customers"));
        const rows = snap.docs.map((item) => customerFromData(item.id, item.data() as Record<string, unknown>));
        rows.sort((a, b) => a.billingName.localeCompare(b.billingName));
        if (!cancelled) {
          setCustomers(rows);
          setStatus("ready");
        }
      } catch (error) {
        if (cancelled) return;
        if (readError(error) === "denied") {
          setStatus("denied");
          setMessage("This phone cannot read customers.");
        } else {
          setStatus("error");
          setMessage("Could not load customers.");
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [user]);

  if (status === "loading") return <p className={styles.note}>Loading customers…</p>;
  if (status === "denied" || status === "error") {
    return (
      <p className={status === "error" ? styles.error : styles.note} role={status === "error" ? "alert" : "status"}>
        {message}
      </p>
    );
  }
  if (customers.length === 0) return <p className={styles.note}>No customers yet.</p>;

  return (
    <ul className={styles.rows}>
      {customers.map((customer) => (
        <li key={customer.docId}>
          <a
            className={styles.row}
            href={customerDetailPath(customer.docId)}
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
              event.preventDefault();
              openCustomer(customer.docId);
            }}
          >
            <span className={styles.rowName}>{customer.billingName || "Unnamed customer"}</span>
            <span className={styles.rowMeta}>
              {customer.id} · {customer.phone} · Enabled {customer.enabled ? "true" : "false"} · {customer.role}
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}

export function CustomerDetail({ id }: { id: string }) {
  const { user } = useAuth();
  const [status, setStatus] = useState<"loading" | "ready" | "missing" | "denied" | "error">("loading");
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState<"enabled" | "role" | null>(null);
  const [actorRole, setActorRole] = useState("");
  const [rowError, setRowError] = useState("");
  const isAdmin = actorRole === "admin";
  const canEditRole = isAdmin && customer?.role !== "admin";

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    async function load() {
      try {
        const snap = await getDoc(doc(getFirebaseFirestore(), "customers", id));
        if (cancelled) return;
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
  }, [user, id]);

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

  async function setEnabled(enabled: boolean) {
    if (!customer) return;
    setPending("enabled");
    setRowError("");
    try {
      await updateDoc(doc(getFirebaseFirestore(), "customers", customer.docId), { enabled });
      setCustomer({ ...customer, enabled });
    } catch {
      setRowError(`Could not update ${customer.billingName || customer.id}.`);
    } finally {
      setPending(null);
    }
  }

  async function setRole(role: string) {
    if (!customer || customer.role === "admin" || !isAdmin || !customerRoles.includes(role as CustomerRole) || role === customer.role) return;
    const next = role as CustomerRole;
    setPending("role");
    setRowError("");
    try {
      await updateDoc(doc(getFirebaseFirestore(), "customers", customer.docId), { role: next });
      setCustomer({ ...customer, role: next });
    } catch {
      setRowError(`Could not update ${customer.billingName || customer.id}.`);
    } finally {
      setPending(null);
    }
  }

  if (status === "loading") return <p className={styles.note}>Loading customer…</p>;
  if (status !== "ready" || !customer) {
    return (
      <p className={status === "error" ? styles.error : styles.note} role={status === "error" ? "alert" : "status"}>
        {message}
      </p>
    );
  }

  return (
    <div className={styles.card}>
      <h2 className={styles.name}>{customer.billingName || "Unnamed customer"}</h2>
      <dl className={styles.facts}>
        <div>
          <dt>Customer ID</dt>
          <dd>{customer.id}</dd>
        </div>
        <div>
          <dt>Phone</dt>
          <dd>{customer.phone}</dd>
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
      <div className={styles.controls}>
        <button
          type="button"
          role="switch"
          className={styles.toggle}
          aria-checked={customer.enabled}
          aria-label="Enabled"
          disabled={pending !== null}
          onClick={() => {
            void setEnabled(!customer.enabled);
          }}
        >
          <span>Enabled</span>
          <span className={styles.toggleValue}>
            {pending === "enabled" ? "…" : customer.enabled ? "true" : "false"}
          </span>
        </button>
        {canEditRole ? (
          <label className={styles.role}>
            Role
            <select
              value={customer.role}
              disabled={pending !== null}
              aria-label={`Role for ${customer.billingName || customer.id}`}
              onChange={(event) => {
                void setRole(event.target.value);
              }}
            >
              {customerRoles.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>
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
      {rowError ? (
        <p className={styles.error} role="alert">
          {rowError}
        </p>
      ) : null}
    </div>
  );
}
