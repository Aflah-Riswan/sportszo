import { Bill, ShopSettings } from '../types';
import { formatDateTime } from './format';

const ESC = 0x1b;
const GS = 0x1d;

function sanitizeAscii(input: string): string {
  return input
    .replace(/₹/g, 'Rs.')
    .replace(/[—–]/g, '-')
    .replace(/[•·]/g, '-')
    .replace(/[×]/g, 'x')
    .replace(/[^\x20-\x7e\n]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatAmount(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `Rs.${Math.round(safe * 100) / 100}`;
}

function padRight(text: string, width: number): string {
  const clean = text.slice(0, width);
  return clean + ' '.repeat(Math.max(0, width - clean.length));
}

function padLeft(text: string, width: number): string {
  const clean = text.slice(0, width);
  return ' '.repeat(Math.max(0, width - clean.length)) + clean;
}

function twoColLine(left: string, right: string, cols: number): string {
  const r = sanitizeAscii(right);
  const maxLeft = Math.max(4, cols - r.length - 1);
  const l = sanitizeAscii(left).slice(0, maxLeft);
  const spaces = Math.max(1, cols - l.length - r.length);
  return `${l}${' '.repeat(spaces)}${r}`;
}

function wrapText(text: string, cols: number): string[] {
  const words = sanitizeAscii(text).split(' ').filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word.slice(0, cols);
    } else if (current.length + 1 + word.length <= cols) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word.slice(0, cols);
    }
  }
  if (current) lines.push(current);
  return lines;
}

class EscPosBuilder {
  private readonly chunks: number[] = [];

  private push(...bytes: number[]) {
    for (const b of bytes) this.chunks.push(b & 0xff);
    return this;
  }

  private pushAscii(text: string) {
    for (let i = 0; i < text.length; i++) {
      this.chunks.push(text.charCodeAt(i) & 0x7f);
    }
    return this;
  }

  init() {
    return this.push(ESC, 0x40);
  }

  align(mode: 'left' | 'center' | 'right') {
    const val = mode === 'center' ? 1 : mode === 'right' ? 2 : 0;
    return this.push(ESC, 0x61, val);
  }

  bold(on: boolean) {
    return this.push(ESC, 0x45, on ? 1 : 0);
  }

  size(widthScale = 1, heightScale = 1) {
    const w = Math.max(0, Math.min(7, widthScale - 1));
    const h = Math.max(0, Math.min(7, heightScale - 1));
    return this.push(GS, 0x21, (w << 4) | h);
  }

  line(text = '') {
    this.pushAscii(text);
    return this.push(0x0a);
  }

  divider(cols: number, char = '-') {
    return this.line(char.repeat(cols));
  }

  feed(lines = 3) {
    return this.push(ESC, 0x64, Math.max(1, Math.min(10, lines)));
  }

  cut() {
    return this.push(GS, 0x56, 66, 0);
  }

  toUint8Array(): Uint8Array {
    return new Uint8Array(this.chunks);
  }

  toBase64(): string {
    let binary = '';
    for (let i = 0; i < this.chunks.length; i++) {
      binary += String.fromCharCode(this.chunks[i]);
    }
    return window.btoa(binary);
  }
}

export function buildEscPosReceipt(
  bill: Bill,
  settings: ShopSettings | null,
  widthMm: 58 | 80
): EscPosBuilder {
  const cols = widthMm === 58 ? 32 : 48;
  const shopName = sanitizeAscii(settings?.shopName || 'Sportzo').toUpperCase();
  const b = new EscPosBuilder();

  b.init().align('center').bold(true).size(2, 2).line(shopName).size(1, 1).bold(false);

  if (settings?.tagline) {
    wrapText(settings.tagline, cols).forEach((ln) => b.line(ln));
  }
  if (settings?.address) {
    wrapText(settings.address, cols).forEach((ln) => b.line(ln));
  }
  if (settings?.phone) {
    b.line(sanitizeAscii(`Tel: ${settings.phone}`));
  }

  b.align('left')
    .divider(cols)
    .line(twoColLine('Bill No:', bill.billNumber, cols))
    .line(twoColLine('Date:', formatDateTime(bill.createdAt), cols))
    .line(twoColLine('Billed By:', bill.createdByName, cols));

  if (bill.customerName) {
    b.line(twoColLine('Customer:', bill.customerName, cols));
  }

  b.divider(cols);

  const qtyW = 8;
  const amtW = 9;
  const nameW = Math.max(10, cols - qtyW - amtW);
  b.bold(true)
    .line(`${padRight('Item', nameW)}${padLeft('Qty', qtyW)}${padLeft('Amt', amtW)}`)
    .bold(false)
    .divider(cols);

  for (const item of bill.items) {
    const prodLines = wrapText(item.productName, cols);
    prodLines.forEach((ln) => b.line(ln));

    const variantMeta = sanitizeAscii(item.variantLabel);
    const qtyText = `${item.quantity}x${Math.round(item.unitPrice * 100) / 100}`;
    const amtText = formatAmount(item.lineTotal);
    const leftMeta = variantMeta.slice(0, Math.max(4, nameW - 1));
    b.line(`${padRight(leftMeta, nameW)}${padLeft(qtyText, qtyW)}${padLeft(amtText, amtW)}`);

    if (item.customNote) {
      wrapText(`Note: ${item.customNote}`, cols).forEach((ln) => b.line(ln));
    }
    if (item.itemDiscount > 0) {
      b.line(twoColLine('Item Disc:', `-${formatAmount(item.itemDiscount)}`, cols));
    }
  }

  b.divider(cols).line(twoColLine('Subtotal', formatAmount(bill.subtotal), cols));

  if (bill.billDiscount > 0) {
    b.line(twoColLine('Bill Discount', `-${formatAmount(bill.billDiscount)}`, cols));
  }

  b.bold(true)
    .size(1, 2)
    .line(twoColLine('TOTAL', formatAmount(bill.grandTotal), cols))
    .size(1, 1)
    .bold(false)
    .divider(cols);

  const modeLabel =
    bill.paymentMethod === 'CASH'
      ? 'Hand Cash'
      : bill.paymentMethod === 'UPI'
        ? 'QR Code'
        : bill.paymentMethod === 'SPLIT'
          ? 'Split (Cash+QR)'
          : `Care Of (${bill.careOfOwnerName || bill.createdByName})`;

  b.line(twoColLine('Payment Mode:', modeLabel, cols));
  if (bill.paymentBreakdown.cashAmount > 0) {
    b.line(twoColLine('Hand Cash Paid:', formatAmount(bill.paymentBreakdown.cashAmount), cols));
  }
  if (bill.paymentBreakdown.upiAmount > 0) {
    b.line(twoColLine('QR Code Paid:', formatAmount(bill.paymentBreakdown.upiAmount), cols));
  }
  if ((bill.paymentBreakdown.careOfAmount ?? 0) > 0) {
    b.line(
      twoColLine(
        'Care Of Pending:',
        formatAmount(bill.paymentBreakdown.careOfAmount),
        cols
      )
    );
  }
  if (bill.paymentBreakdown.referenceId) {
    b.line(twoColLine('Ref / UTR:', bill.paymentBreakdown.referenceId, cols));
  }

  if (bill.status === 'VOIDED') {
    b.align('center').bold(true).line('*** VOIDED BILL ***').bold(false);
  }

  b.divider(cols).align('center');
  const footer = settings?.receiptFooterNote || 'Thank you for shopping with us!';
  wrapText(footer, cols).forEach((ln) => b.line(ln));

  b.feed(4).cut();
  return b;
}

export function isAndroidDevice(): boolean {
  return typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);
}

/**
 * Triggers direct ESC/POS printing through RawBT on Android without leaving the current SPA page.
 */
export function sendEscPosViaRawBt(builder: EscPosBuilder): void {
  const base64 = builder.toBase64();
  const link = document.createElement('a');
  link.href = `rawbt:base64,${base64}`;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
