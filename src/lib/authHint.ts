/** Versioned, minimal signed-in hint for the navbar. Not a token. */
export const AUTH_HINT_KEY = "xdog-admin-signed-in:v1";

/** Runs before first paint. Defaults to signed-out so Log in is visible without a flash. */
export const AUTH_HINT_SCRIPT = `(function(){try{var v=localStorage.getItem("${AUTH_HINT_KEY}");document.documentElement.setAttribute("data-signed-in",v==="1"?"1":"0");}catch(e){document.documentElement.setAttribute("data-signed-in","0");}})();`;

export function persistAuthHint(signedIn: boolean): void {
  const value = signedIn ? "1" : "0";
  try {
    localStorage.setItem(AUTH_HINT_KEY, value);
  } catch {
    /* private mode, quota, or disabled storage */
  }
  document.documentElement.setAttribute("data-signed-in", value);
}
