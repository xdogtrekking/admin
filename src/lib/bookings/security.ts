/** Charged rent security from the rental-total table. Inclusive INR, whole rupees. */
export function tableSecurity(rental: number): number {
  if (rental >= 6000) return 2000;
  if (rental >= 3000) return 1000;
  if (rental >= 1000) return 300;
  return 0;
}

export type SecurityLine = {
  rental: number | null;
  securityOverride?: number;
};

/**
 * Table input is rental of lines without `securityOverride`.
 * Charged security is that table amount plus the override amounts.
 * Null when a table line has no rental yet.
 */
export function chargedSecurity(lines: SecurityLine[]): number | null {
  let tableRental = 0;
  let overrides = 0;
  for (const line of lines) {
    if (line.securityOverride != null) {
      overrides += line.securityOverride;
      continue;
    }
    if (line.rental == null) return null;
    tableRental += line.rental;
  }
  return tableSecurity(tableRental) + overrides;
}
