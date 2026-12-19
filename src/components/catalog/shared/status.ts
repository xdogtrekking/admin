export function readError(error: unknown): "denied" | "other" {
  const code = error && typeof error === "object" && "code" in error ? String((error as { code: unknown }).code) : "";
  return code.includes("permission-denied") ? "denied" : "other";
}

export function nowIso(): string {
  return new Date().toISOString();
}

export const statusOptions = ["draft", "published"] as const;
