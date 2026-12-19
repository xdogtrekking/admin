/** Letters and digits only — matches plan.md / products-firestore.md record ids. */
const alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

/** Nanoid-style id; document name = stored `id`. Length 10 keeps collisions rare. */
export function newCatalogId(size = 10): string {
  const bytes = new Uint8Array(size);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < size; i++) {
    out += alphabet[bytes[i]! % alphabet.length];
  }
  return out;
}
