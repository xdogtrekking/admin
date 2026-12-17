"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { displayPhone, nationalNumber, otpError, otpLength, phoneError } from "@/lib/phone";
import { sendPhoneOtp, verifyPhoneOtp } from "@/lib/phoneAuth";
import styles from "./PhoneLogin.module.css";

type Step = "phone" | "otp";

const otpLabels = ["Send OTP", "Sending…", "Verify", "Checking…"] as const;

function StableLabel({ label }: { label: string }) {
  return (
    <span className={styles.primaryLabel}>
      {otpLabels.map((text) => (
        <span key={text} className={styles.primarySizer} aria-hidden>
          {text}
        </span>
      ))}
      <span>{label}</span>
    </span>
  );
}

export function PhoneLogin() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [formError, setFormError] = useState("");
  const [pending, setPending] = useState(false);
  const stepRef = useRef<Step>("phone");

  useEffect(() => {
    const previous = stepRef.current;
    if (previous !== "otp" && step === "otp") document.getElementById("otp")?.focus();
    if (previous === "otp" && step === "phone") document.getElementById("phone")?.focus();
    stepRef.current = step;
  }, [step]);

  async function requestCode() {
    const message = phoneError(phone);
    if (message) {
      setFieldError(message);
      document.getElementById("phone")?.focus();
      return;
    }
    setPending(true);
    setFormError("");
    try {
      await sendPhoneOtp(`+91${phone}`);
      setCode("");
      setFieldError("");
      setStep("otp");
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Could not send the code.");
    } finally {
      setPending(false);
    }
  }

  async function onVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const digits = code.replace(/\D/g, "").slice(0, otpLength);
    const message = otpError(digits);
    if (message) {
      setFieldError(message);
      document.getElementById("otp")?.focus();
      return;
    }
    setPending(true);
    setFormError("");
    try {
      await verifyPhoneOtp(digits);
      setFieldError("");
      router.replace("/dashboard/");
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Could not verify the code.");
    } finally {
      setPending(false);
    }
  }

  const recaptchaHost = <div id="recaptcha-container" className={styles.recaptcha} aria-hidden />;

  if (step === "otp") {
    return (
      <div className={styles.card}>
        <form className={styles.form} onSubmit={onVerify} noValidate>
          {recaptchaHost}
          <h2 className={styles.title}>Enter the code</h2>
          <p className={styles.hint}>Sent to {displayPhone(phone)}.</p>
          <div className={styles.field} data-invalid={fieldError ? "true" : "false"}>
            <label htmlFor="otp">Code</label>
            <input
              id="otp"
              name="otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              aria-invalid={fieldError ? true : undefined}
              aria-describedby={fieldError ? "otp-error" : undefined}
              onChange={(event) => {
                setCode(event.target.value.replace(/\D/g, "").slice(0, otpLength));
                setFieldError("");
              }}
            />
            {fieldError ? (
              <p id="otp-error" className={styles.error}>
                {fieldError}
              </p>
            ) : null}
          </div>
          {formError ? (
            <p className={styles.error} role="alert">
              {formError}
            </p>
          ) : null}
          <div className={styles.actions}>
            <button type="submit" className={styles.primary} disabled={pending}>
              <StableLabel label={pending ? "Checking…" : "Verify"} />
            </button>
            <button
              type="button"
              className={styles.quiet}
              disabled={pending}
              onClick={() => {
                void requestCode();
              }}
            >
              Resend OTP
            </button>
            <button
              type="button"
              className={styles.quiet}
              disabled={pending}
              onClick={() => {
                setFormError("");
                setFieldError("");
                setCode("");
                setStep("phone");
              }}
            >
              Change phone number
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className={styles.card}>
      <form
        className={styles.form}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void requestCode();
        }}
      >
        {recaptchaHost}
        <h2 className={styles.title}>Sign in</h2>
        <p className={styles.hint}>Staff sign-in with phone OTP.</p>
        <div className={styles.field} data-invalid={fieldError ? "true" : "false"}>
          <label htmlFor="phone">Mobile</label>
          <div className={styles.phone}>
            <span className={styles.prefix} aria-hidden>
              +91
            </span>
            <input
              id="phone"
              name="phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              aria-label="Mobile, country code +91"
              value={phone}
              aria-invalid={fieldError ? true : undefined}
              aria-describedby={fieldError ? "phone-error" : undefined}
              onChange={(event) => {
                setPhone(nationalNumber(event.target.value));
                setFieldError("");
              }}
            />
          </div>
          {fieldError ? (
            <p id="phone-error" className={styles.error}>
              {fieldError}
            </p>
          ) : null}
        </div>
        {formError ? (
          <p className={styles.error} role="alert">
            {formError}
          </p>
        ) : null}
        <button type="submit" className={styles.primary} disabled={pending}>
          <StableLabel label={pending ? "Sending…" : "Send OTP"} />
        </button>
      </form>
    </div>
  );
}
