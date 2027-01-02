import {
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signOut,
  type ConfirmationResult,
  type User,
} from "firebase/auth";
import { clearCustomerDocCache } from "@/lib/customers/displayCache";
import { getFirebaseAuth } from "@/lib/firebase";

export class PhoneAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PhoneAuthError";
  }
}

const RECAPTCHA_ELEMENT_ID = "recaptcha-container";

let confirmation: ConfirmationResult | null = null;
let recaptcha: RecaptchaVerifier | null = null;

function mapAuthError(error: unknown, fallback: string): PhoneAuthError {
  const code =
    error && typeof error === "object" && "code" in error && typeof (error as { code: unknown }).code === "string"
      ? (error as { code: string }).code
      : "";

  switch (code) {
    case "auth/invalid-verification-code":
    case "auth/code-expired":
      return new PhoneAuthError("That code is invalid or has expired. Request a new one.");
    case "auth/too-many-requests":
      return new PhoneAuthError("Too many attempts. Wait a bit, then try again.");
    case "auth/network-request-failed":
      return new PhoneAuthError("Network error. Check your connection and try again.");
    case "auth/invalid-phone-number":
      return new PhoneAuthError("That mobile number is not valid.");
    case "auth/missing-phone-number":
      return new PhoneAuthError("Enter the 10-digit mobile number.");
    case "auth/captcha-check-failed":
      return new PhoneAuthError("Security check failed. Refresh the page and try again.");
    case "auth/quota-exceeded":
      return new PhoneAuthError("SMS quota exceeded. Try again later.");
    default:
      return new PhoneAuthError(fallback);
  }
}

function ensureRecaptchaContainer(): HTMLElement {
  let el = document.getElementById(RECAPTCHA_ELEMENT_ID);
  if (!el) {
    el = document.createElement("div");
    el.id = RECAPTCHA_ELEMENT_ID;
    el.setAttribute("aria-hidden", "true");
    document.body.appendChild(el);
  }
  return el;
}

async function resetRecaptcha(): Promise<void> {
  if (recaptcha) {
    try {
      recaptcha.clear();
    } catch {
      /* already cleared */
    }
    recaptcha = null;
  }
  const el = ensureRecaptchaContainer();
  el.replaceChildren();
}

async function getInvisibleRecaptcha(): Promise<RecaptchaVerifier> {
  await resetRecaptcha();
  ensureRecaptchaContainer();
  const auth = getFirebaseAuth();
  recaptcha = new RecaptchaVerifier(auth, RECAPTCHA_ELEMENT_ID, { size: "invisible" });
  return recaptcha;
}

export async function sendPhoneOtp(e164Phone: string): Promise<void> {
  try {
    const auth = getFirebaseAuth();
    const verifier = await getInvisibleRecaptcha();
    confirmation = await signInWithPhoneNumber(auth, e164Phone, verifier);
  } catch (error) {
    confirmation = null;
    await resetRecaptcha();
    throw mapAuthError(error, "Could not send the code. Try again.");
  }
}

export async function verifyPhoneOtp(code: string): Promise<User> {
  if (!confirmation) {
    throw new PhoneAuthError("Request a new code, then enter it.");
  }
  try {
    const result = await confirmation.confirm(code);
    confirmation = null;
    await resetRecaptcha();
    return result.user;
  } catch (error) {
    throw mapAuthError(error, "Could not verify the code.");
  }
}

export async function signOutUser(): Promise<void> {
  confirmation = null;
  clearCustomerDocCache();
  await resetRecaptcha();
  await signOut(getFirebaseAuth());
}
