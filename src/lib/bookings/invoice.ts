import QRCode from "qrcode";
import { siteConfig } from "@/config/site";
import { gstOnAmount, rentalAmountForDays } from "@/lib/catalog";
import { formatStoredPhone } from "@/lib/phone";
import { bookingWhen } from "./dates";
import { handoverEndName, handoverStartName } from "./handover";
import { isBuyBooking, type BookingDoc, type BookingItem, type BookingStatus, type RefundChoice } from "./types";

export type InvoiceRefund = {
  refundType: RefundChoice;
  refundAmount?: number;
  externalId?: string;
};

/** Completed deposit refund for the invoice. None when the booking has no refund row. */
export function invoiceRefundFromBooking(booking: BookingDoc): InvoiceRefund | undefined {
  if (booking.status !== "completed" && !booking.refund) return undefined;
  if (!booking.refund) return { refundType: "none" };
  const slice = isBuyBooking(booking) ? booking.payment?.amount ?? booking.totalPrices.amount : booking.totalPrices.security;
  return {
    refundType: slice > 0 && booking.refund.amount === slice ? "full" : "partial",
    refundAmount: booking.refund.amount,
    externalId: booking.refund.externalId,
  };
}

export function bookingInvoicePath(bookingId: string): string {
  return `bookings/${bookingId}/invoice.pdf`;
}

/** Invoice.pdf exists only from confirmed onward. Pending and requested have no object. */
export function bookingInvoiceReady(status: BookingStatus): boolean {
  return status === "confirmed" || status === "delivered" || status === "returned" || status === "completed";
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

const PAGE_W = 595;
const PAGE_H = 842;
const MARGIN = 48;
const INK = "0.075 0.106 0.110";
const MUTED = "0.333 0.384 0.392";
const TEAL = "0.055 0.435 0.451";
const RULE = "0.875 0.902 0.902";
const HEAD = "0.961 0.973 0.973";

function pdfEscape(value: string): string {
  return Array.from(value)
    .map((ch) => {
      if (ch === "\\" || ch === "(" || ch === ")") return `\\${ch}`;
      const code = ch.charCodeAt(0);
      if (code >= 32 && code <= 126) return ch;
      return "";
    })
    .join("");
}

function money(amount: number): string {
  return `Rs. ${amount.toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

/** Helvetica / Helvetica-Bold widths for WinAnsi 32–126, in 1000-unit ems. */
const HELVETICA = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];
const HELVETICA_BOLD = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
];

function textWidth(value: string, size: number, bold = false): number {
  const widths = bold ? HELVETICA_BOLD : HELVETICA;
  let units = 0;
  for (const ch of pdfEscape(value)) {
    const code = ch.charCodeAt(0);
    units += code >= 32 && code <= 126 ? widths[code - 32] : 500;
  }
  return (units * size) / 1000;
}

function clip(value: string, max: number): string {
  const text = value.trim();
  if (text.length <= max) return text;
  return `${text.slice(0, Math.max(0, max - 1))}.`;
}

function itemName(item: BookingItem, names: Record<string, string>): string {
  const id = item.productId || item.comboId || "";
  return names[id] || id;
}

function lineRental(item: BookingItem, days: number): number {
  const unit = item.dayPrices && item.dayPrices.length > 0 ? rentalAmountForDays(item.dayPrices, days) : null;
  if (unit == null) return 0;
  return Math.round(unit * item.qty * 100) / 100;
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

function text(x: number, y: number, size: number, value: string, color = INK, bold = false): string {
  return `BT /${bold ? "F2" : "F1"} ${size} Tf ${color} rg ${x.toFixed(1)} ${y.toFixed(1)} Td (${pdfEscape(value)}) Tj ET`;
}

function textRight(right: number, y: number, size: number, value: string, color = INK, bold = false): string {
  return text(right - textWidth(value, size, bold), y, size, value, color, bold);
}

function rule(y: number): string {
  return `${RULE} RG 0.6 w ${MARGIN} ${y.toFixed(1)} m ${PAGE_W - MARGIN} ${y.toFixed(1)} l S`;
}

function fillRect(x: number, y: number, w: number, h: number, color: string): string {
  return `${color} rg ${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re f`;
}

function logoPt(originX: number, originY: number, size: number, sx: number, sy: number): string {
  const px = originX + (sx / 260) * size;
  const py = originY + size - (sy / 260) * size;
  return `${px.toFixed(1)} ${py.toFixed(1)}`;
}

function logoCircle(originX: number, originY: number, size: number, sx: number, sy: number, sr: number): string {
  const k = 0.55228475;
  const cx = originX + (sx / 260) * size;
  const cy = originY + size - (sy / 260) * size;
  const r = (sr / 260) * size;
  const ox = r * k;
  return [
    `${(cx + r).toFixed(1)} ${cy.toFixed(1)} m`,
    `${(cx + r).toFixed(1)} ${(cy + ox).toFixed(1)} ${(cx + ox).toFixed(1)} ${(cy + r).toFixed(1)} ${cx.toFixed(1)} ${(cy + r).toFixed(1)} c`,
    `${(cx - ox).toFixed(1)} ${(cy + r).toFixed(1)} ${(cx - r).toFixed(1)} ${(cy + ox).toFixed(1)} ${(cx - r).toFixed(1)} ${cy.toFixed(1)} c`,
    `${(cx - r).toFixed(1)} ${(cy - ox).toFixed(1)} ${(cx - ox).toFixed(1)} ${(cy - r).toFixed(1)} ${cx.toFixed(1)} ${(cy - r).toFixed(1)} c`,
    `${(cx + ox).toFixed(1)} ${(cy - r).toFixed(1)} ${(cx + r).toFixed(1)} ${(cy - ox).toFixed(1)} ${(cx + r).toFixed(1)} ${cy.toFixed(1)} c`,
  ].join(" ");
}

function xdLogo(x: number, y: number, size: number): string {
  const p = (sx: number, sy: number) => logoPt(x, y, size, sx, sy);
  return [
    `${TEAL} rg`,
    `${logoCircle(x, y, size, 130, 130, 103)}`,
    `${logoCircle(x, y, size, 130, 130, 88)} f*`,
    `${logoCircle(x, y, size, 123, 102, 12.5)} f`,
    `${logoCircle(x, y, size, 138, 82, 8)} f`,
    `${logoCircle(x, y, size, 121, 73, 4.3)} f`,
    `${INK} rg`,
    `${p(67, 102)} m`,
    `${p(87, 102)} l`,
    `${p(99, 118.9)} l`,
    `${p(107, 107.7)} l`,
    `${p(119.2, 118.6)} l`,
    `${p(109, 133)} l`,
    `${p(120.7, 149.5)} l`,
    `${p(160, 149.5)} l`,
    `${p(173, 149.5)} ${p(181, 143)} ${p(181, 133)} c`,
    `${p(181, 123)} ${p(173, 116.5)} ${p(160, 116.5)} c`,
    `${p(131.9, 116.5)} l`,
    `${p(140, 102)} l`,
    `${p(160, 102)} l`,
    `${p(184, 102)} ${p(198, 114)} ${p(198, 133)} c`,
    `${p(198, 152)} ${p(184, 164)} ${p(160, 164)} c`,
    `${p(111, 164)} l`,
    `${p(99, 147.1)} l`,
    `${p(87, 164)} l`,
    `${p(67, 164)} l`,
    `${p(89, 133)} l h f`,
  ].join("\n");
}

type InvoiceLine = {
  name: string;
  size: string;
  qty: string;
  days: string;
  amount: number;
};

/**
 * Offline invoice PDF. Company details come from site config, beside the live customer:
 * name, phone, alternate phone, email, address, map URL, and a QR of that Maps pin.
 * GSTIN stays off until config has one. GST uses each catalogue GST percent.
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
  lineGst?: Record<string, number | null>;
  refund?: InvoiceRefund;
}): Uint8Array {
  const { booking } = input;
  const mapUrl = input.mapUrl?.trim() ?? "";
  const qr = mapUrl ? qrHexImage(mapUrl) : null;
  const billedDate = input.billedAt.slice(0, 10);
  const buy = isBuyBooking(booking);
  const lines: InvoiceLine[] = booking.items.map((item) => ({
    name: itemName(item, input.lineNames),
    size: item.size || "",
    qty: String(item.qty),
    days: buy ? "" : String(booking.days),
    amount: buy ? 0 : lineRental(item, booking.days),
  }));
  if (buy) {
    lines.push({ name: "Sale", size: "", qty: "", days: "", amount: booking.totalPrices.sale });
  }
  if (booking.totalPrices.delivery > 0) {
    lines.push({ name: "Delivery", size: "", qty: "", days: "", amount: booking.totalPrices.delivery });
  }
  if (!buy && booking.totalPrices.pickup > 0) {
    lines.push({ name: "Pickup", size: "", qty: "", days: "", amount: booking.totalPrices.pickup });
  }

  const gstPercents = new Set<number>();
  let gst = 0;
  if (buy) {
    const percents = booking.items.map((item) => {
      const id = item.productId || item.comboId || "";
      return input.lineGst?.[id] ?? null;
    });
    const shared = percents.every((percent) => percent === percents[0]) ? percents[0] : null;
    gst = gstOnAmount(booking.totalPrices.sale, shared);
    if (typeof shared === "number" && shared > 0) gstPercents.add(shared);
  } else {
    for (const item of booking.items) {
      const id = item.productId || item.comboId || "";
      const percent = input.lineGst?.[id] ?? null;
      const rental = lineRental(item, booking.days);
      const lineGst = gstOnAmount(rental, percent);
      gst += lineGst;
      if (typeof percent === "number" && percent > 0) gstPercents.add(percent);
    }
  }
  gst = Math.round(gst * 100) / 100;
  const deposit = buy ? 0 : booking.totalPrices.security;
  const subtotal = Math.round((booking.totalPrices.amount - deposit) * 100) / 100;
  const total = Math.round((subtotal + gst + deposit) * 100) / 100;
  const gstLabel = gstPercents.size === 1 ? `GST (${[...gstPercents][0]}%)` : "GST";

  const ops: string[] = [];
  ops.push(xdLogo(MARGIN, PAGE_H - MARGIN - 52, 52));
  ops.push(textRight(PAGE_W - MARGIN, PAGE_H - MARGIN - 14, 10, `Invoice for ${booking.id}`, MUTED));
  const billedMax = qr ? 24 : 34;
  const companyX = MARGIN;
  const billedX = 268;
  const companyName = siteConfig.brand.name;
  const companyAddress = siteConfig.contact.addressLines.filter((line) => line.trim() && line.trim() !== companyName);

  let y = PAGE_H - MARGIN - 78;
  ops.push(rule(y + 16));
  ops.push(text(companyX, y, 9, "COMPANY", MUTED, true));
  ops.push(text(billedX, y, 9, "BILLED TO", MUTED, true));
  y -= 18;
  ops.push(text(companyX, y, 13, clip(companyName, 24), INK, true));
  ops.push(text(billedX, y, 13, clip(input.billingName || booking.customerId, billedMax), INK, true));
  y -= 16;
  let companyY = y;
  let billedY = y;
  for (const line of companyAddress) {
    ops.push(text(companyX, companyY, 9, clip(line, 28), MUTED));
    companyY -= 13;
  }
  if (siteConfig.contact.phoneDisplay.trim()) {
    ops.push(text(companyX, companyY, 9, siteConfig.contact.phoneDisplay, MUTED));
    companyY -= 13;
  }
  if (siteConfig.contact.email.trim()) {
    ops.push(text(companyX, companyY, 9, clip(siteConfig.contact.email, 28), MUTED));
    companyY -= 13;
  }
  if (input.address.trim()) {
    ops.push(text(billedX, billedY, 9, clip(input.address, billedMax), MUTED));
    billedY -= 13;
  }
  if (input.phone.trim()) {
    ops.push(text(billedX, billedY, 9, formatStoredPhone(input.phone), MUTED));
    billedY -= 13;
  }
  if (input.alternatePhone?.trim()) {
    ops.push(text(billedX, billedY, 9, `Alternate  ${formatStoredPhone(input.alternatePhone)}`, MUTED));
    billedY -= 13;
  }
  if (input.email?.trim()) {
    ops.push(text(billedX, billedY, 9, clip(input.email, billedMax), MUTED));
    billedY -= 13;
  }
  if (mapUrl) {
    ops.push(text(billedX, billedY, 9, clip(mapUrl, billedMax), MUTED));
    billedY -= 13;
  }
  y = Math.min(companyY, billedY) - 6;
  ops.push(text(MARGIN, y, 10, `Invoice #: ${booking.id}`, INK, true));
  y -= 14;
  ops.push(text(MARGIN, y, 10, `Invoice Date: ${billedDate}`, INK));
  y -= 14;
  ops.push(
    text(
      MARGIN,
      y,
      9,
      buy
        ? `${handoverStartName(booking.handover)} ${bookingWhen(booking.deliveryDate)}`
        : `${handoverStartName(booking.handover)} ${bookingWhen(booking.deliveryDate)}   ${handoverEndName(booking.handover)} ${bookingWhen(booking.pickupDate)}   Days ${booking.days}`,
      MUTED,
    ),
  );

  if (qr) {
    ops.push(`q 72 0 0 72 ${PAGE_W - MARGIN - 72} ${PAGE_H - MARGIN - 168} cm /QR Do Q`);
  }

  y -= 28;
  ops.push(rule(y + 16));
  ops.push(text(MARGIN, y, 9, "BREAKDOWN", MUTED, true));
  y -= 22;
  const tableW = PAGE_W - MARGIN * 2;
  const labelX = MARGIN + 8;
  const amountRight = PAGE_W - MARGIN - 8;
  ops.push(fillRect(MARGIN, y - 6, tableW, 20, HEAD));
  const cols = [labelX, MARGIN + 248, MARGIN + 318, MARGIN + 378, amountRight];
  const headerY = y - 1;
  ops.push(text(cols[0], headerY, 8, "ITEM", MUTED, true));
  ops.push(text(cols[1], headerY, 8, "SIZE", MUTED, true));
  ops.push(text(cols[2], headerY, 8, "QTY", MUTED, true));
  ops.push(text(cols[3], headerY, 8, "DAYS", MUTED, true));
  ops.push(textRight(cols[4], headerY, 8, "AMOUNT", MUTED, true));
  y -= 20;
  for (const line of lines) {
    ops.push(text(cols[0], y, 9, clip(line.name, 36), INK));
    ops.push(text(cols[1], y, 9, clip(line.size, 8), INK));
    ops.push(text(cols[2], y, 9, line.qty, INK));
    ops.push(text(cols[3], y, 9, line.days, INK));
    ops.push(textRight(cols[4], y, 9, money(line.amount), INK));
    y -= 16;
  }

  y -= 8;
  ops.push(rule(y + 12));
  ops.push(text(labelX, y, 10, "Subtotal", INK));
  ops.push(textRight(amountRight, y, 10, money(subtotal), INK));
  y -= 16;
  ops.push(text(labelX, y, 10, gstLabel, INK));
  ops.push(textRight(amountRight, y, 10, money(gst), INK));
  if (deposit > 0) {
    y -= 16;
    ops.push(text(labelX, y, 10, "Security deposit", INK));
    ops.push(textRight(amountRight, y, 10, money(deposit), INK));
  }
  y -= 10;
  ops.push(rule(y));
  y -= 18;
  ops.push(text(labelX, y, 12, "Total", INK, true));
  ops.push(textRight(amountRight, y, 12, money(total), INK, true));

  if (input.refund) {
    y -= 28;
    ops.push(rule(y + 16));
    ops.push(text(labelX, y, 9, "REFUND", MUTED, true));
    y -= 16;
    ops.push(text(labelX, y, 10, "Type", INK));
    ops.push(textRight(amountRight, y, 10, input.refund.refundType, INK));
    y -= 14;
    ops.push(text(labelX, y, 10, "Amount", INK));
    if (input.refund.refundType === "none" || input.refund.refundAmount == null) {
      ops.push(textRight(amountRight, y, 10, "none", INK));
    } else {
      ops.push(textRight(amountRight, y, 10, money(input.refund.refundAmount), INK));
    }
    if (input.refund.externalId?.trim()) {
      y -= 14;
      ops.push(text(labelX, y, 9, clip(input.refund.externalId, 62), MUTED));
    }
  }

  y -= 36;
  ops.push(text(MARGIN, y, 9, "OUR DETAILS", MUTED, true));
  y -= 14;
  ops.push(text(MARGIN, y, 9, companyName, INK));
  for (const line of companyAddress) {
    y -= 13;
    ops.push(text(MARGIN, y, 9, line, MUTED));
  }
  y -= 13;
  ops.push(text(MARGIN, y, 9, `${siteConfig.contact.phoneDisplay}  ${siteConfig.contact.email}`, MUTED));
  if (qr) {
    y -= 13;
    ops.push(text(MARGIN, y, 8, "Scan the QR for the billed map pin.", MUTED));
  }

  const content = ops.join("\n");
  const pageResources = qr
    ? "/Resources << /Font << /F1 5 0 R /F2 6 0 R >> /XObject << /QR 7 0 R >> >>"
    : "/Resources << /Font << /F1 5 0 R /F2 6 0 R >> >>";
  const objects = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
    `3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Contents 4 0 R ${pageResources} >> endobj`,
    `4 0 obj << /Length ${content.length} >> stream\n${content}\nendstream endobj`,
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj",
    "6 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj",
  ];
  if (qr) {
    objects.push(
      `7 0 obj << /Type /XObject /Subtype /Image /Width ${qr.width} /Height ${qr.width} /ColorSpace /DeviceGray /BitsPerComponent 1 /Filter /ASCIIHexDecode /Length ${qr.hex.length} >> stream\n${qr.hex}\nendstream endobj`,
    );
  }
  return pdfFromObjects(objects);
}
