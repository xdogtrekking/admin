import QRCode from "qrcode";
import type { BookingDoc, BookingItem } from "./types";
import { rupees } from "./parse";

export function bookingInvoicePath(bookingId: string): string {
  return `bookings/${bookingId}/invoice.pdf`;
}

export type InvoiceLatLng = { lat: number; lng: number };

/** Firestore GeoPoint, or a plain { latitude, longitude } map. */
export function latLngFrom(value: unknown): InvoiceLatLng | null {
  if (!value || typeof value !== "object") return null;
  const point = value as { latitude?: unknown; longitude?: unknown };
  if (typeof point.latitude !== "number" || typeof point.longitude !== "number") return null;
  if (!Number.isFinite(point.latitude) || !Number.isFinite(point.longitude)) return null;
  if (point.latitude < -90 || point.latitude > 90 || point.longitude < -180 || point.longitude > 180) return null;
  return { lat: point.latitude, lng: point.longitude };
}

/** Opens the pin in Google Maps on phone scan or tap. */
export function mapsGoogleUrl(point: InvoiceLatLng): string {
  return `https://maps.google.com/?q=${point.lat},${point.lng}`;
}

function pdfEscape(value: string): string {
  return Array.from(value)
    .map((ch) => {
      if (ch === "\\" || ch === "(" || ch === ")") return `\\${ch}`;
      const code = ch.charCodeAt(0);
      if (code >= 32 && code <= 126) return ch;
      return "?";
    })
    .join("");
}

function moneyLine(label: string, amount: number): string {
  return `${label}  ${rupees(amount).replace("₹", "INR ")}`;
}

function itemLabel(item: BookingItem, names: Record<string, string>): string {
  const id = item.productId || item.comboId || "";
  const name = names[id] || id;
  const size = item.size ? ` ${item.size}` : "";
  return `${name}${size}  x${item.qty}`;
}

function qrHexImage(url: string): { width: number; hex: string } | null {
  try {
    const qr = QRCode.create(url, { errorCorrectionLevel: "M" });
    const n = qr.modules.size;
    const quiet = 4;
    const w = n + quiet * 2;
    const rowBytes = Math.ceil(w / 8);
    let hex = "";
    for (let y = 0; y < w; y += 1) {
      for (let byteIndex = 0; byteIndex < rowBytes; byteIndex += 1) {
        let byte = 0;
        for (let bit = 0; bit < 8; bit += 1) {
          const x = byteIndex * 8 + bit;
          const mx = x - quiet;
          const my = y - quiet;
          const dark = x < w && mx >= 0 && my >= 0 && mx < n && my < n && qr.modules.get(mx, my);
          byte = (byte << 1) | (dark ? 0 : 1);
        }
        hex += byte.toString(16).padStart(2, "0");
      }
      hex += "\n";
    }
    return { width: w, hex: `${hex}>` };
  } catch {
    return null;
  }
}

function pdfFromObjects(objects: string[]): Uint8Array {
  let body = "%PDF-1.4\n";
  const offsets = [0];
  for (const object of objects) {
    offsets.push(body.length);
    body += `${object}\n`;
  }
  const xrefAt = body.length;
  const xref = ["xref", `0 ${objects.length + 1}`, "0000000000 65535 f "];
  for (let i = 1; i < offsets.length; i += 1) {
    xref.push(`${String(offsets[i]).padStart(10, "0")} 00000 n `);
  }
  body += `${xref.join("\n")}\n`;
  body += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\n`;
  body += `startxref\n${xrefAt}\n%%EOF\n`;
  return new TextEncoder().encode(body);
}

/**
 * Offline invoice PDF. Bill-to is the live customer at generate:
 * name, phone, alternate phone, email, address, map URL, and a QR of that Maps pin.
 * No GSTIN until config has one.
 */
export function offlineInvoicePdf(input: {
  booking: BookingDoc;
  billedAt: string;
  billingName: string;
  phone: string;
  alternatePhone?: string;
  email?: string;
  address: string;
  mapUrl?: string;
  lineNames: Record<string, string>;
}): Uint8Array {
  const { booking } = input;
  const mapUrl = input.mapUrl?.trim() ?? "";
  const qr = mapUrl ? qrHexImage(mapUrl) : null;
  const lines = [
    "X-Dog Trekking  invoice",
    `Booking  ${booking.id}`,
    `Date  ${input.billedAt.slice(0, 10)}`,
    `Bill to  ${input.billingName || booking.customerId}`,
    input.phone ? `Phone  ${input.phone}` : "",
    input.alternatePhone ? `Alternate phone  ${input.alternatePhone}` : "",
    input.email ? `Email  ${input.email}` : "",
    input.address ? `Address  ${input.address}` : "",
    mapUrl ? `Map  ${mapUrl}` : "",
    qr ? "Scan the QR for this map pin." : "",
    "",
    `Delivery  ${booking.deliveryDate.slice(0, 10)}`,
    `Pickup  ${booking.pickupDate.slice(0, 10)}`,
    `Days  ${booking.days}`,
    "",
    "Lines",
    ...booking.items.map((item) => itemLabel(item, input.lineNames)),
    "",
    moneyLine("Rental", booking.totalPrices.rental),
    moneyLine("Delivery", booking.totalPrices.delivery),
    moneyLine("Pickup", booking.totalPrices.pickup),
    moneyLine("Security deposit", booking.totalPrices.security),
    moneyLine("Amount paid", booking.totalPrices.amount),
    "",
    "Security deposit is included in the amount paid.",
  ].filter((row) => row !== "");

  const text = ["BT", "/F1 11 Tf", "50 800 Td", "14 TL", ...lines.map((line) => `T* (${pdfEscape(line)}) Tj`), "ET"].join(
    "\n",
  );
  const qrDraw = qr ? "\nq\n108 0 0 108 437 704 cm\n/QR Do\nQ" : "";
  const content = `${text}${qrDraw}`;
  const pageResources = qr
    ? "/Resources << /Font << /F1 5 0 R >> /XObject << /QR 6 0 R >> >>"
    : "/Resources << /Font << /F1 5 0 R >> >>";
  const objects = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
    `3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R ${pageResources} >> endobj`,
    `4 0 obj << /Length ${content.length} >> stream\n${content}\nendstream endobj`,
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj",
  ];
  if (qr) {
    objects.push(
      `6 0 obj << /Type /XObject /Subtype /Image /Width ${qr.width} /Height ${qr.width} /ColorSpace /DeviceGray /BitsPerComponent 1 /Filter /ASCIIHexDecode /Length ${qr.hex.length} >> stream\n${qr.hex}\nendstream endobj`,
    );
  }
  return pdfFromObjects(objects);
}
