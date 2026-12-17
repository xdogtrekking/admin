"use client";

import { useEffect, useState } from "react";

const customerIdPattern = /^[A-Za-z0-9]+$/;

function customersRoot(): string {
  const path = window.location.pathname;
  const at = path.indexOf("/customers");
  const base = at === -1 ? "" : path.slice(0, at);
  return `${base}/customers/`;
}

export function customerIdInPath(pathname: string): string | null {
  const path = pathname.replace(/\/+$/, "");
  const match = path.match(/\/customers\/([^/]+)$/);
  if (!match) return null;
  let id = match[1];
  try {
    id = decodeURIComponent(id);
  } catch {
    return null;
  }
  return customerIdPattern.test(id) ? id : null;
}

export function readCustomerId(): string | null {
  const query = new URLSearchParams(window.location.search).get("id");
  if (query && customerIdPattern.test(query)) return query;
  return customerIdInPath(window.location.pathname);
}

export function customerDetailPath(id: string): string {
  return `${customersRoot()}${encodeURIComponent(id)}/`;
}

export function openCustomer(id: string) {
  window.history.pushState(null, "", customerDetailPath(id));
  window.dispatchEvent(new PopStateEvent("popstate"));
}

export function openCustomerList() {
  window.history.pushState(null, "", customersRoot());
  window.dispatchEvent(new PopStateEvent("popstate"));
}

export function useCustomerRoute(): { ready: boolean; id: string | null } {
  const [ready, setReady] = useState(false);
  const [id, setId] = useState<string | null>(null);

  useEffect(() => {
    const query = new URLSearchParams(window.location.search).get("id");
    if (query && customerIdPattern.test(query)) {
      window.history.replaceState(null, "", customerDetailPath(query));
    }
    const read = () => setId(readCustomerId());
    read();
    setReady(true);
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);

  return { ready, id };
}
