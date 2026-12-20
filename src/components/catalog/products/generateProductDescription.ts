import { httpsCallable } from "firebase/functions";
import { getFirebaseFunctions } from "@/lib/firebase";
import { sanitizeDescriptionHtml } from "@/lib/catalog/descriptionHtml";
import { slugifyPageSlug, type DayPrice, type DayPriceDraft } from "@/lib/catalog";

export type GenerateProductDescriptionRequest = {
  name: string;
  description: string;
  slug: string;
  dayPrices: DayPrice[];
  categoryNames: string[];
  tagNames: string[];
  collectionNames: string[];
};

type GenerateProductDescriptionResponse = {
  html?: unknown;
};

function callableCode(error: unknown): string {
  if (!error || typeof error !== "object" || !("code" in error)) return "";
  return String((error as { code: unknown }).code);
}

function callableMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim()) return error.message.trim();
  return "";
}

/** Names of the catalogue rows currently selected on the product. */
export function selectedCatalogNames(
  items: { id: string; name: string; pageSlug: string }[],
  ids: string[],
): string[] {
  const selected = new Set(ids);
  return items
    .filter((item) => selected.has(item.id))
    .map((item) => item.name.trim() || item.pageSlug.trim())
    .filter(Boolean);
}

/** Price rows that already have a day count and a price. Blank drafts stay off the request. */
export function generationDayPrices(rows: DayPriceDraft[]): DayPrice[] {
  const dayPrices: DayPrice[] = [];
  for (const row of rows) {
    const days = Number(row.days);
    if (!Number.isFinite(days) || days <= 0 || !row.price.trim()) continue;
    const price = Number(row.price);
    if (!Number.isFinite(price) || price < 0) continue;
    const entry: DayPrice = { days, price: Math.round(price) };
    if (row.discountedPrice.trim()) {
      const discounted = Number(row.discountedPrice);
      if (Number.isFinite(discounted) && discounted >= 0) entry.discountedPrice = Math.round(discounted);
    }
    dayPrices.push(entry);
  }
  return dayPrices;
}

/** The slug on the form, or the slug the name would save as when the field is still empty. */
export function generationSlug(pageSlug: string, name: string): string {
  return slugifyPageSlug(pageSlug || name);
}

/** Ask the staff callable for description HTML. The Gemini key stays on the function. */
export async function generateProductDescription(input: GenerateProductDescriptionRequest): Promise<string> {
  const call = httpsCallable<GenerateProductDescriptionRequest, GenerateProductDescriptionResponse>(
    getFirebaseFunctions(),
    "geminiAi",
  );
  try {
    const result = await call(input);
    const html = typeof result.data?.html === "string" ? sanitizeDescriptionHtml(result.data.html) : "";
    if (!html) throw new Error("Description generation returned no usable HTML.");
    return html;
  } catch (error) {
    const code = callableCode(error);
    if (code.includes("not-found")) {
      throw new Error("Description generation is not available yet.");
    }
    const message = callableMessage(error);
    if (message && !message.startsWith("Firebase:")) throw new Error(message);
    throw new Error("Could not generate a description.");
  }
}
