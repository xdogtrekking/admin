import { customAlphabet } from "nanoid";

/**
 * Same nanoid alphabet and length as customer ids from
 * docs `firebase/functions/custom-claims` (`reserveCustomerId`).
 * Letters and digits only; document name = stored `id`.
 */
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
const ID_LENGTH = 8;

const mintId = customAlphabet(ALPHABET, ID_LENGTH);

/** Same acceptance rule as admin customer routes / reserveCustomerId claims. */
const catalogIdPattern = /^[A-Za-z0-9]+$/;

/** Mint a record id (products and other catalogue docs). Length 8 today. */
export function newCatalogId(): string {
  return mintId();
}

/** Letters and digits only. Length is not fixed — same as customer id checks. */
export function isCatalogId(id: string): boolean {
  return catalogIdPattern.test(id);
}
