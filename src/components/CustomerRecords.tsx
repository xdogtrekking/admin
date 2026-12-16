"use client";

import { useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { getFirebaseFirestore, getFirebaseFunctions } from "@/lib/firebase";
import { useAuth } from "./AuthProvider";
import styles from "./CustomerRecords.module.css";

const labels: Record<string, string> = {
  aadhaar: "Aadhaar",
  pan: "PAN",
  voter_id: "Voter ID",
  college_id: "College ID",
};

type IdFile = { type: string; file: string };

type Customer = {
  id: string;
  billingName: string;
  phone: string;
  address: string;
  documents: IdFile[];
};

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

export function CustomerRecords() {
  const { user } = useAuth();
  const [status, setStatus] = useState<"loading" | "ready" | "denied" | "error">("loading");
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!user) return;
    const current = user;
    let cancelled = false;

    async function load() {
      try {
        const sync = httpsCallable(getFirebaseFunctions(), "syncRoleClaim");
        await sync();
        const token = await current.getIdTokenResult(true);
        const role = token.claims.role;
        if (role !== "ops" && role !== "editor" && role !== "admin") {
          if (!cancelled) {
            setStatus("denied");
            setMessage(
              "This phone is signed in as a customer. ops, editor, and admin can open this portal. Admin is set on the customer record, then this phone signs in again.",
            );
          }
          return;
        }
        const snap = await getDocs(collection(getFirebaseFirestore(), "customers"));
        const rows = snap.docs.map((item) => {
          const data = item.data() as Record<string, unknown>;
          return {
            id: text(data.id) || item.id,
            billingName: text(data.billingName),
            phone: text(data.phone),
            address: text(data.address),
            documents: asDocuments(data),
          };
        });
        rows.sort((a, b) => a.billingName.localeCompare(b.billingName));
        if (!cancelled) {
          setCustomers(rows);
          setStatus("ready");
        }
      } catch (error) {
        if (cancelled) return;
        const code =
          error && typeof error === "object" && "code" in error
            ? String((error as { code: unknown }).code)
            : "";
        if (code.includes("permission-denied")) {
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
    <ul className={styles.list}>
      {customers.map((customer) => (
        <li key={customer.id} className={styles.card}>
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
          </dl>
          <h3 className={styles.docsTitle}>Documents</h3>
          {customer.documents.length === 0 ? (
            <p className={styles.note}>No documents on this record.</p>
          ) : (
            <ul className={styles.docs}>
              {customer.documents.map((document) => (
                <li key={`${document.type}-${document.file}`}>
                  <p className={styles.docLabel}>{labels[document.type] ?? document.type}</p>
                  {isPdf(document.file) ? (
                    <iframe
                      title={labels[document.type] ?? document.type}
                      src={document.file}
                      className={styles.previewFrame}
                    />
                  ) : (
                    <img src={document.file} alt={labels[document.type] ?? document.type} className={styles.preview} />
                  )}
                  <a className={styles.open} href={document.file} target="_blank" rel="noreferrer">
                    Open {labels[document.type] ?? document.type}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}
