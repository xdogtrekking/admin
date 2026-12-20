import { httpsCallable } from "firebase/functions";
import { getFirebaseFunctions } from "@/lib/firebase";
import { sanitizeDescriptionHtml } from "@/lib/catalog/descriptionHtml";

type GenerateProductDescriptionRequest = {
  name: string;
  description: string;
  categoryNames: string[];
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

/** Ask the staff callable for description HTML. The Gemini key stays on the function. */
export async function generateProductDescription(input: GenerateProductDescriptionRequest): Promise<string> {
  const call = httpsCallable<GenerateProductDescriptionRequest, GenerateProductDescriptionResponse>(
    getFirebaseFunctions(),
    "generateProductDescription",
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
