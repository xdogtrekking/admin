"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

/** Path without the GitHub Pages `/admin` prefix. Trailing slash kept only for `/`. */
export function appPath(pathname: string): string {
  let path = pathname.split("?")[0] ?? pathname;
  if (path === "/admin" || path.startsWith("/admin/")) path = path.slice("/admin".length) || "/";
  if (!path.startsWith("/")) path = `/${path}`;
  if (path.length > 1) path = path.replace(/\/+$/, "");
  return path || "/";
}

export function withBasePath(path: string): string {
  const here = window.location.pathname;
  const base = here === "/admin" || here.startsWith("/admin/") ? "/admin" : "";
  return `${base}${path}`;
}

/** Browser path. Updates on Next navigation, back, and in-app pushState. */
export function useAppPath(): string {
  const nextPath = usePathname() || "/";
  const [path, setPath] = useState(() => appPath(nextPath));

  useEffect(() => {
    const read = () => setPath(appPath(window.location.pathname));
    read();
    window.addEventListener("popstate", read);
    window.addEventListener("xdog-route", read);
    return () => {
      window.removeEventListener("popstate", read);
      window.removeEventListener("xdog-route", read);
    };
  }, [nextPath]);

  return path;
}

export function openAppPath(path: string) {
  window.history.pushState(null, "", withBasePath(path));
  window.dispatchEvent(new Event("xdog-route"));
  window.dispatchEvent(new PopStateEvent("popstate"));
}

export function replaceAppPath(path: string) {
  window.history.replaceState(null, "", withBasePath(path));
  window.dispatchEvent(new Event("xdog-route"));
  window.dispatchEvent(new PopStateEvent("popstate"));
}
