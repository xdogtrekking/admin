"use client";

import { useEffect, useState } from "react";

const customerIdPattern = /^[A-Za-z0-9]+$/;

export type RecordSection = "customers" | "roles";

function sectionRoot(section: RecordSection): string {
  const path = window.location.pathname;
  const marker = `/${section}`;
  const at = path.indexOf(marker);
  const base = at === -1 ? "" : path.slice(0, at);
  return `${base}${marker}/`;
}

export function recordIdInPath(pathname: string, section: RecordSection): string | null {
  const path = pathname.replace(/\/+$/, "");
  const match = path.match(new RegExp(`/${section}/([^/]+)$`));
  if (!match) return null;
  let id = match[1];
  try {
    id = decodeURIComponent(id);
  } catch {
    return null;
  }
  return customerIdPattern.test(id) ? id : null;
}

export function customerIdInPath(pathname: string): string | null {
  return recordIdInPath(pathname, "customers");
}

export function readCustomerId(section: RecordSection = "customers"): string | null {
  const query = new URLSearchParams(window.location.search).get("id");
  if (query && customerIdPattern.test(query)) return query;
  return recordIdInPath(window.location.pathname, section);
}

export function customerDetailPath(id: string, section: RecordSection = "customers"): string {
  return `${sectionRoot(section)}${encodeURIComponent(id)}/`;
}

export function openCustomer(id: string, section: RecordSection = "customers") {
  window.history.pushState(null, "", customerDetailPath(id, section));
  window.dispatchEvent(new PopStateEvent("popstate"));
}

function asSection(value: unknown, fallback: RecordSection): RecordSection {
  return value === "customers" || value === "roles" ? value : fallback;
}

export function openCustomerList(section: RecordSection = "customers") {
  window.history.pushState(null, "", sectionRoot(asSection(section, "customers")));
  window.dispatchEvent(new PopStateEvent("popstate"));
}

export function useCustomerRoute(section: RecordSection = "customers"): { ready: boolean; id: string | null } {
  const [ready, setReady] = useState(false);
  const [id, setId] = useState<string | null>(null);

  useEffect(() => {
    const query = new URLSearchParams(window.location.search).get("id");
    if (query && customerIdPattern.test(query)) {
      window.history.replaceState(null, "", customerDetailPath(query, section));
    }
    const read = () => setId(readCustomerId(section));
    read();
    setReady(true);
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, [section]);

  return { ready, id };
}
