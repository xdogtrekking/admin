"use client";

import { useEffect, useState, type MouseEvent } from "react";
import { collection, doc, getDoc, getDocs, updateDoc } from "firebase/firestore";
import { customerDetailPath, openCustomer } from "@/lib/customerRoute";
import { getFirebaseFirestore, storageDownloadUrl } from "@/lib/firebase";
import { useAuth } from "./AuthProvider";
import { Icon } from "./Icon";
import type { IconName } from "./icons";
import styles from "./CustomerRecords.module.css";

const documentTypes = [
  { type: "aadhaar", label: "Aadhaar" },
  { type: "pan", label: "PAN" },
  { type: "voter_id", label: "Voter ID" },
  { type: "college_id", label: "College ID" },
] as const;

type IdFile = { type: string; file: string };

const customerRoles = ["user", "ops", "editor", "admin", "rider"] as const;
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
  const [phase, setPhase] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [src, setSrc] = useState("");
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

  async function load() {
    if (phase === "loading" || phase === "ready") return;
    setPhase("loading");
    try {
      setSrc(await storageDownloadUrl(stored));
      setPhase("ready");
    } catch {
      setPhase("error");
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
      {phase === "loading" ? <p className={styles.docStatus}>Loading…</p> : null}
      {phase === "error" ? (
        <p className={`${styles.docStatus} ${styles.docStatusError}`} role="alert">
          Could not load this document.
        </p>
      ) : null}
      {phase === "ready" && src ? (
        <div className={styles.previewWrap}>
          {isPdf(src) ? (
            <iframe title={`${label} preview`} src={`${src}#toolbar=0&navpanes=0&view=Fit`} className={styles.previewFrame} />
          ) : (
            <img src={src} alt="" className={styles.previewImg} />
          )}
        </div>
      ) : null}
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
  );
}

const documentIcons: Record<string, IconName> = {
  aadhaar: "aadhaar",
  pan: "pan",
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
    <div className={styles.table}>
      <div className={styles.head}>
        <span>Name</span>
        <span>ID</span>
        <span>Phone</span>
        <span>Enabled</span>
        <span>Role</span>
      </div>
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
              <span><span className={styles.cellLabel}>ID</span>{customer.id}</span>
              <span><span className={styles.cellLabel}>Phone</span>{customer.phone}</span>
              <span><span className={styles.cellLabel}>Enabled</span>{customer.enabled ? "true" : "false"}</span>
              <span><span className={styles.cellLabel}>Role</span>{customer.role}</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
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
    if (!customer || customer.role === "admin") return;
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

  const enabledLocked = customer.role === "admin";

  return (
    <div className={styles.card}>
      <div className={styles.titleRow}>
        <h2 className={styles.name}>{customer.billingName || "Unnamed customer"}</h2>
        <button
          type="button"
          role="switch"
          className={styles.switch}
          aria-checked={customer.enabled}
          aria-label="Enabled"
          disabled={enabledLocked || pending !== null}
          data-pending={pending === "enabled" ? "true" : "false"}
          onClick={() => {
            void setEnabled(!customer.enabled);
          }}
        >
          <span className={styles.switchKnob} />
        </button>
      </div>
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
      {canEditRole ? (
        <div className={styles.controls}>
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
      {rowError ? (
        <p className={styles.error} role="alert">
          {rowError}
        </p>
      ) : null}
    </div>
  );
}
