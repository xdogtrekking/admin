/** Versioned, minimal signed-in hint for the navbar. Not a token. */
export const AUTH_HINT_KEY = "xdog-admin-signed-in:v1";

/** Runs before first paint so the header never flashes Log in before profile. */
export const AUTH_HINT_SCRIPT = `(function(){try{var v=localStorage.getItem("${AUTH_HINT_KEY}");if(v==="1"||v==="0")document.documentElement.setAttribute("data-signed-in",v);}catch(e){}})();`;

export function persistAuthHint(signedIn: boolean): void {
  const value = signedIn ? "1" : "0";
  try {
    localStorage.setItem(AUTH_HINT_KEY, value);
  } catch {
    /* private mode, quota, or disabled storage */
  }
  document.documentElement.setAttribute("data-signed-in", value);
}
