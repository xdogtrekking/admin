export function readError(error: unknown): "denied" | "other" {
  const code = error && typeof error === "object" && "code" in error ? String((error as { code: unknown }).code) : "";
  return code.includes("permission-denied") ? "denied" : "other";
}

export function nowIso(): string {
  return new Date().toISOString();
}

export const statusOptions = ["draft", "published", "deleted"] as const;

/** Off hides deleted records. On keeps them in the same list. */
export function visibleInList(status: string, showDeleted: boolean): boolean {
  return showDeleted || status !== "deleted";
}
