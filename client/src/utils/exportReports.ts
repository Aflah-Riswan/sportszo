import type ExcelJS from 'exceljs';
import { Bill, PaymentChannelSummary, ShopSettings } from '../types';
import { formatDateTime } from './format';

interface ExportSaleReportParams {
  bills: Bill[];
  summary: PaymentChannelSummary;
  settings: ShopSettings | null;
  startDate?: string;
  endDate?: string;
  paymentFilterLabel?: string;
}

function formatPdfRs(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `Rs. ${safe.toLocaleString('en-IN', {
    minimumFractionDigits: safe % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatModeLabel(bill: Bill): string {
  if (bill.paymentMethod === 'CASH') return 'Hand Cash';
  if (bill.paymentMethod === 'UPI') return 'QR Code';
  if (bill.paymentMethod === 'SPLIT') return 'Split (Cash + GPay)';
  if (bill.paymentMethod === 'CARE_OF') {
    return bill.careOfOwnerName ? `Care Of (${bill.careOfOwnerName})` : 'Care Of (Pay Later)';
  }
  return bill.paymentMethod;
}

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
  left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
  bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
  right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
};

export async function exportSalesToExcel({
  bills,
  summary,
  settings,
  startDate,
  endDate,
  paymentFilterLabel = 'All Funds',
}: ExportSaleReportParams): Promise<void> {
  const ExcelJSModule = await import('exceljs');
  const Excel = ExcelJSModule.default;

  const shopName = settings?.shopName || 'Sportzo';
  const periodText =
    startDate || endDate ? `${startDate || 'Start'} to ${endDate || 'Today'}` : 'All Dates';

  const workbook = new Excel.Workbook();
  workbook.creator = shopName;
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Sales Report', {
    views: [{ state: 'frozen', ySplit: 13 }],
  });

  sheet.mergeCells('A1:P1');
  const titleCell = sheet.getCell('A1');
  titleCell.value = `${shopName} — Sales & Profit Report`;
  titleCell.font = { name: 'Calibri', size: 15, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(1).height = 30;

  sheet.mergeCells('A2:P2');
  const subCell = sheet.getCell('A2');
  subCell.value = `Period: ${periodText}   |   Filter: ${paymentFilterLabel}   |   Generated: ${new Date().toLocaleString('en-IN')}`;
  subCell.font = { name: 'Calibri', size: 10, color: { argb: 'FF334155' } };
  subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
  subCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(2).height = 22;

  sheet.getRow(3).height = 10;

  const totalCostSummary = summary.totalCost ?? 0;
  const totalProfitSummary = summary.totalProfit ?? 0;

  const kpiPairs: Array<[string, number, boolean]> = [
    ['Completed Bills', summary.billCount, false],
    ['Total Sales', summary.grandTotal, true],
    ['Total Item Cost', totalCostSummary, true],
    ['Total Profit', totalProfitSummary, true],
    ['Hand Cash Received', summary.totalCash, true],
    ['QR Code Received', summary.totalUpi, true],
    ['Care Of (Pay Later)', summary.totalCareOf ?? 0, true],
  ];

  const sumHeaderRow = sheet.getRow(4);
  sumHeaderRow.getCell(1).value = 'Sales & Profit Summary';
  sumHeaderRow.getCell(2).value = 'Amount / Count';
  [1, 2].forEach((colIdx) => {
    const c = sumHeaderRow.getCell(colIdx);
    c.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4F46E5' } };
    c.alignment = {
      vertical: 'middle',
      horizontal: colIdx === 1 ? 'left' : 'right',
      indent: colIdx === 1 ? 1 : 0,
    };
    c.border = THIN_BORDER;
  });
  sumHeaderRow.height = 22;

  kpiPairs.forEach(([label, val, isCurrency], i) => {
    const r = sheet.getRow(5 + i);
    const labelCell = r.getCell(1);
    const valCell = r.getCell(2);
    const isProfitRow = label === 'Total Profit';

    labelCell.value = label;
    labelCell.font = {
      name: 'Calibri',
      size: 10,
      bold: true,
      color: { argb: isProfitRow ? 'FF065F46' : 'FF1E293B' },
    };
    labelCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    labelCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: isProfitRow ? 'FFECFDF5' : 'FFF8FAFC' },
    };
    labelCell.border = THIN_BORDER;

    valCell.value = val;
    valCell.font = {
      name: 'Calibri',
      size: 10,
      bold: true,
      color: { argb: isProfitRow ? 'FF065F46' : 'FF0F172A' },
    };
    valCell.alignment = { vertical: 'middle', horizontal: 'right' };
    valCell.numFmt = isCurrency ? '"₹"#,##0.00' : '#,##0';
    valCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: isProfitRow ? 'FFECFDF5' : 'FFFFFFFF' },
    };
    valCell.border = THIN_BORDER;
    r.height = 20;
  });

  const headers = [
    'Bill Number',
    'Date & Time',
    'Status',
    'Customer',
    'Items Sold',
    'Payment Mode',
    'UPI ID',
    'Hand Cash',
    'QR Code',
    'Care Of',
    'Discount',
    'Grand Total',
    'Cost',
    'Profit',
    'Handled By',
    'Notes',
  ];

  const headerRow = sheet.getRow(13);
  headerRow.height = 25;
  headers.forEach((h, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = h;
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: idx === 13 ? 'FF065F46' : 'FF1E293B' },
    };
    const isNumCol = idx >= 7 && idx <= 13;
    const isCenterCol = idx === 2 || idx === 5;
    cell.alignment = {
      vertical: 'middle',
      horizontal: isNumCol ? 'right' : isCenterCol ? 'center' : 'left',
    };
    cell.border = THIN_BORDER;
  });

  let sumCash = 0;
  let sumUpi = 0;
  let sumCareOf = 0;
  let sumDiscount = 0;
  let sumTotal = 0;
  let sumCost = 0;
  let sumProfit = 0;

  bills.forEach((b, rowIndex) => {
    const row = sheet.getRow(14 + rowIndex);
    const itemsText = b.items
      .map((it) => `${it.productName} (${it.variantLabel}) x${it.quantity}`)
      .join(', ');

    const billCost = b.totalCost ?? 0;
    const billProfit = b.totalProfit ?? 0;
    const isRealizedPaid = b.status === 'COMPLETED' && b.paymentMethod !== 'CARE_OF';

    if (isRealizedPaid) {
      sumCash += b.paymentBreakdown.cashAmount || 0;
      sumUpi += b.paymentBreakdown.upiAmount || 0;
      sumDiscount += b.billDiscount || 0;
      sumTotal += b.grandTotal || 0;
      sumCost += billCost;
      sumProfit += billProfit;
    } else if (b.status === 'COMPLETED') {
      sumCareOf += b.paymentBreakdown.careOfAmount || b.grandTotal || 0;
    }

    const values: Array<string | number> = [
      b.billNumber,
      formatDateTime(b.createdAt),
      b.paymentMethod === 'CARE_OF' && b.status === 'COMPLETED' ? 'CARE_OF_PENDING' : b.status,
      b.customerName || 'Walk-in',
      itemsText,
      formatModeLabel(b),
      b.paymentBreakdown.upiId || '-',
      b.paymentBreakdown.cashAmount || 0,
      b.paymentBreakdown.upiAmount || 0,
      b.paymentBreakdown.careOfAmount || 0,
      b.billDiscount || 0,
      isRealizedPaid ? b.grandTotal || 0 : 0,
      isRealizedPaid ? billCost : 0,
      isRealizedPaid ? billProfit : 0,
      b.createdByName,
      b.notes || '',
    ];

    const isAlt = rowIndex % 2 === 1;
    values.forEach((val, colIdx) => {
      const cell = row.getCell(colIdx + 1);
      cell.value = val;
      const isNumCol = colIdx >= 7 && colIdx <= 13;
      const isCenterCol = colIdx === 2 || colIdx === 5;
      const isProfitCol = colIdx === 13;

      cell.font = {
        name: 'Calibri',
        size: 10,
        bold: colIdx === 11 || colIdx === 13 || colIdx === 0,
        color: {
          argb:
            b.status === 'VOIDED'
              ? 'FF991B1B'
              : isProfitCol
                ? (billProfit >= 0 ? 'FF065F46' : 'FF991B1B')
                : 'FF0F172A',
        },
      };
      cell.alignment = {
        vertical: 'middle',
        horizontal: isNumCol ? 'right' : isCenterCol ? 'center' : 'left',
        wrapText: colIdx === 4,
      };
      if (isNumCol) {
        cell.numFmt = '"₹"#,##0.00';
      }
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: isAlt ? 'FFF8FAFC' : 'FFFFFFFF' },
      };
      cell.border = THIN_BORDER;
    });
    row.height = Math.max(22, Math.ceil(itemsText.length / 42) * 15);
  });

  // Totals Footer Row on Sales Report
  const totalsRow = sheet.getRow(14 + bills.length);
  totalsRow.height = 24;
  const totalsValues: Array<string | number> = [
    'TOTAL (COMPLETED)',
    '',
    '',
    '',
    `${summary.billCount} completed bill(s)`,
    '',
    '',
    sumCash,
    sumUpi,
    sumCareOf,
    sumDiscount,
    sumTotal,
    sumCost,
    sumProfit,
    '',
    '',
  ];
  totalsValues.forEach((val, colIdx) => {
    const cell = totalsRow.getCell(colIdx + 1);
    cell.value = val;
    const isNumCol = colIdx >= 7 && colIdx <= 13;
    cell.font = {
      name: 'Calibri',
      size: 10,
      bold: true,
      color: { argb: colIdx === 13 ? 'FF065F46' : 'FF0F172A' },
    };
    cell.alignment = {
      vertical: 'middle',
      horizontal: isNumCol ? 'right' : 'left',
    };
    if (isNumCol) {
      cell.numFmt = '"₹"#,##0.00';
    }
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: colIdx === 13 ? 'FFD1FAE5' : 'FFE2E8F0' },
    };
    cell.border = THIN_BORDER;
  });

  const colWidths = [22, 22, 13, 18, 42, 22, 24, 14, 14, 14, 13, 15, 14, 15, 18, 26];
  colWidths.forEach((w, i) => {
    sheet.getColumn(i + 1).width = w;
  });

  const itemSheet = workbook.addWorksheet('Items Sold', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  const itemHeaders = [
    'Bill Number',
    'Date & Time',
    'Status',
    'Product Name',
    'Variant',
    'SKU',
    'Qty',
    'Unit Price',
    'Unit Cost',
    'Discount',
    'Line Total',
    'Line Cost',
    'Profit',
    'Custom Note',
  ];

  const itemHeaderRow = itemSheet.getRow(1);
  itemHeaderRow.height = 24;
  itemHeaders.forEach((h, idx) => {
    const cell = itemHeaderRow.getCell(idx + 1);
    cell.value = h;
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: idx === 12 ? 'FF065F46' : 'FF4F46E5' },
    };
    const isNumCol = idx >= 6 && idx <= 12;
    cell.alignment = {
      vertical: 'middle',
      horizontal: isNumCol ? 'right' : idx === 2 ? 'center' : 'left',
    };
    cell.border = THIN_BORDER;
  });

  let itemRowIdx = 2;
  bills.forEach((b) => {
    b.items.forEach((it) => {
      const r = itemSheet.getRow(itemRowIdx);
      const unitCost = it.costPrice ?? 0;
      const lineCost = it.lineCost ?? unitCost * it.quantity;
      const lineProfit = it.lineProfit ?? it.lineTotal - lineCost;

      const vals: Array<string | number> = [
        b.billNumber,
        formatDateTime(b.createdAt),
        b.status,
        it.productName,
        it.variantLabel,
        it.sku || '-',
        it.quantity,
        it.unitPrice,
        unitCost,
        it.itemDiscount || 0,
        it.lineTotal,
        lineCost,
        b.status === 'VOIDED' ? 0 : lineProfit,
        it.customNote || '',
      ];
      const isAlt = itemRowIdx % 2 === 1;
      vals.forEach((v, colIdx) => {
        const cell = r.getCell(colIdx + 1);
        cell.value = v;
        const isNumCol = colIdx >= 6 && colIdx <= 12;
        cell.font = {
          name: 'Calibri',
          size: 10,
          bold: colIdx === 10 || colIdx === 12,
          color: { argb: colIdx === 12 ? 'FF065F46' : 'FF0F172A' },
        };
        cell.alignment = {
          vertical: 'middle',
          horizontal: isNumCol ? 'right' : colIdx === 2 ? 'center' : 'left',
        };
        if (colIdx >= 7 && colIdx <= 12) {
          cell.numFmt = '"₹"#,##0.00';
        } else if (colIdx === 6) {
          cell.numFmt = '#,##0';
        }
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: isAlt ? 'FFF8FAFC' : 'FFFFFFFF' },
        };
        cell.border = THIN_BORDER;
      });
      r.height = 20;
      itemRowIdx++;
    });
  });

  [20, 22, 13, 26, 22, 18, 9, 14, 14, 13, 15, 14, 15, 24].forEach((w, i) => {
    itemSheet.getColumn(i + 1).width = w;
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateTag = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `Sale-Report-${dateTag}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function exportSalesToPdf({
  bills,
  summary,
  settings,
  startDate,
  endDate,
  paymentFilterLabel = 'All Payment Modes',
}: ExportSaleReportParams): Promise<void> {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const shopName = settings?.shopName || 'Sportzo';
  const periodText =
    startDate || endDate
      ? `${startDate || 'Start'} to ${endDate || 'Today'}`
      : 'All Dates';

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 297, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text(`${shopName} - Sales Report`, 14, 12);

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `Period: ${periodText}   |   Filter: ${paymentFilterLabel}   |   Generated: ${new Date().toLocaleString('en-IN')}`,
    14,
    20
  );

  const boxes = [
    { label: 'Total Sales', val: formatPdfRs(summary.grandTotal), sub: `${summary.billCount} completed bills` },
    { label: 'Total Profit', val: formatPdfRs(summary.totalProfit ?? 0), sub: `Cost: ${formatPdfRs(summary.totalCost ?? 0)}` },
    { label: 'Hand Cash', val: formatPdfRs(summary.totalCash), sub: `${summary.cashBillCount} cash bills` },
    { label: 'QR Code', val: formatPdfRs(summary.totalUpi), sub: `${summary.upiBillCount} QR bills` },
    { label: 'Care Of (Pending)', val: formatPdfRs(summary.totalCareOf ?? 0), sub: `${summary.careOfBillCount ?? 0} pending bills` },
  ];

  boxes.forEach((b, i) => {
    const x = 14 + i * 54.5;
    doc.setFillColor(i === 1 ? 236 : 248, i === 1 ? 253 : 250, i === 1 ? 245 : 252);
    doc.setDrawColor(i === 1 ? 167 : 226, i === 1 ? 243 : 232, i === 1 ? 208 : 240);
    doc.roundedRect(x, 32, 51.5, 19, 2, 2, 'FD');

    doc.setTextColor(i === 1 ? 6 : 100, i === 1 ? 95 : 116, i === 1 ? 70 : 139);
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'bold');
    doc.text(b.label.toUpperCase(), x + 3, 38);

    doc.setTextColor(i === 1 ? 6 : 15, i === 1 ? 95 : 23, i === 1 ? 70 : 42);
    doc.setFontSize(11);
    doc.text(b.val, x + 3, 44.5);

    doc.setTextColor(100, 116, 139);
    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.text(b.sub, x + 3, 49);
  });

  autoTable(doc, {
    startY: 56,
    head: [
      [
        'Bill #',
        'Date & Time',
        'Customer',
        'Items',
        'Mode',
        'UPI ID',
        'Cash',
        'QR',
        'Care Of',
        'Total',
        'Profit',
        'By',
      ],
    ],
    body: bills.map((b) => {
      const isRealizedPaid = b.status === 'COMPLETED' && b.paymentMethod !== 'CARE_OF';
      return [
        b.status === 'VOIDED'
          ? `${b.billNumber} (VOID)`
          : b.paymentMethod === 'CARE_OF'
            ? `${b.billNumber} (C/O)`
            : b.billNumber,
        formatDateTime(b.createdAt),
        b.customerName || 'Walk-in',
        b.items.map((it) => `${it.productName} (${it.variantLabel}) x${it.quantity}`).join(', '),
        formatModeLabel(b),
        b.paymentBreakdown.upiId || '-',
        b.paymentBreakdown.cashAmount > 0 ? formatPdfRs(b.paymentBreakdown.cashAmount) : '-',
        b.paymentBreakdown.upiAmount > 0 ? formatPdfRs(b.paymentBreakdown.upiAmount) : '-',
        (b.paymentBreakdown.careOfAmount ?? 0) > 0
          ? formatPdfRs(b.paymentBreakdown.careOfAmount)
          : '-',
        isRealizedPaid ? formatPdfRs(b.grandTotal) : 'Pending',
        isRealizedPaid ? formatPdfRs(b.totalProfit ?? 0) : '-',
        b.createdByName,
      ];
    }),
    foot: [
      [
        'TOTAL (COMPLETED)',
        '',
        '',
        `${summary.billCount} completed bill(s)`,
        '',
        '',
        formatPdfRs(summary.totalCash),
        formatPdfRs(summary.totalUpi),
        formatPdfRs(summary.totalCareOf ?? 0),
        formatPdfRs(summary.grandTotal),
        formatPdfRs(summary.totalProfit ?? 0),
        '',
      ],
    ],
    styles: {
      fontSize: 7.2,
      cellPadding: 2,
      valign: 'middle',
    },
    headStyles: {
      fillColor: [79, 70, 229],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    footStyles: {
      fillColor: [236, 253, 245],
      textColor: [6, 95, 70],
      fontStyle: 'bold',
    },
    columnStyles: {
      3: { cellWidth: 46 },
      9: { fontStyle: 'bold', halign: 'right' },
      10: { fontStyle: 'bold', halign: 'right', textColor: [6, 95, 70] },
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
  });

  const dateTag = new Date().toISOString().slice(0, 10);
  doc.save(`Sale-Report-${dateTag}.pdf`);
}
