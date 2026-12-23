import type { BookingDoc, BookingItem } from "./types";
import { rupees } from "./parse";

export function bookingInvoicePath(bookingId: string): string {
  return `bookings/${bookingId}/invoice.pdf`;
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

/** Text PDF: booking id, date, phone, lines, dates, paid total, deposit. No GSTIN until config has one. */
export function offlineInvoicePdf(input: {
  booking: BookingDoc;
  billedAt: string;
  billingName: string;
  phone: string;
  address: string;
  lineNames: Record<string, string>;
}): Uint8Array {
  const { booking } = input;
  const lines = [
    "X-Dog Trekking  invoice",
    `Booking  ${booking.id}`,
    `Date  ${input.billedAt.slice(0, 10)}`,
    `Bill to  ${input.billingName || booking.customerId}`,
    input.phone ? `Phone  ${input.phone}` : "",
    input.address ? `Address  ${input.address}` : "",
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

  const content = ["BT", "/F1 11 Tf", "50 800 Td", "14 TL", ...lines.map((line) => `T* (${pdfEscape(line)}) Tj`), "ET"].join("\n");
  const objects = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj",
    `4 0 obj << /Length ${content.length} >> stream\n${content}\nendstream endobj`,
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj",
  ];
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
