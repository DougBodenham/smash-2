import * as XLSX from 'xlsx';
import type { QuoteData, LineItemRow, HeadingRow, SubheadingRow, QuoteRow } from '@/types/quote';

// Types for schedule export context
interface ScheduleExportContext {
  projectName: string;
  clientName: string;
  clientAddress: string;
  projectAddress: string;
  tfpContactName: string;
  tfpContactTel: string;
  tfpContactEmail: string;
  clientContactName: string;
  projectContactName: string;
  currency: string;
  currencySymbol: string;
  jobs: JobSummary[];
}

interface JobSummary {
  jobNumber: string;
  quoteReference: string;
  jobDescription: string;
  installCommenceDate: string;
  installCompletedDate: string;
  productTotal: number;
  deliveryInstallation: number;
  total: number;
  invoiceNo: string;
}

// Standard T&Cs content
const STANDARD_CONSIDERATIONS = [
  'All prices are in {currency} and are exclusive of VAT',
  'Costs may vary according to final quantities, layout and specification',
  'Delivery and installation is based on our full use of passenger/goods lift during normal working hours',
  '4 Weeks notice will be required on any start date delays',
  'The Furniture Practice terms and conditions apply',
  'Standard payment terms: 70% deposit on order, 30% balance 14 days from the date of invoice',
  'For quotes below £3,000, 100% deposit will apply',
  'This quotation is valid for 30 days from date of quotation.',
  'E & OE.'
];

// Helper to get safe image URL (skip base64 data URLs)
function getSafeImageUrl(value: string | undefined): string {
  if (!value) return '';
  if (value.startsWith('http://') || value.startsWith('https://')) {
    return value;
  }
  return '';
}

// Format date for display
function formatDate(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  });
}

// Format date for filename
function formatDateForFilename(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toISOString().split('T')[0];
}

// Get currency symbol
function getCurrencySymbol(currency: string): string {
  const symbols: Record<string, string> = {
    'GBP': '£',
    'USD': '$',
    'EUR': '€',
    'INR': '₹',
  };
  return symbols[currency] || currency;
}

// Build the header section (rows 1-21+)
function buildHeaderSection(
  quote: QuoteData,
  context: ScheduleExportContext,
  totalExVat: number
): (string | number)[][] {
  const rows: (string | number)[][] = [];

  // Row 1: Empty
  rows.push(['']);

  // Row 2: Project Name (bold, large)
  rows.push([context.projectName]);

  // Row 3: Date
  rows.push([`Date: ${formatDate(quote.quoteDate)}`]);

  // Row 4-5: Empty
  rows.push(['']);
  rows.push(['']);

  // Row 6: Section headers
  rows.push(['Client Address', '', 'Project Address', '', 'TFP Contact']);

  // Row 7: Address content (multiline addresses handled via wrap text)
  const clientAddr = quote.invoiceAddress;
  const deliveryAddr = quote.deliveryAddress;
  const clientAddressText = [
    clientAddr.contactName,
    clientAddr.addressLine1,
    clientAddr.addressLine2,
    `${clientAddr.city} ${clientAddr.postcode}`,
    clientAddr.country
  ].filter(Boolean).join('\n');

  const projectAddressText = [
    deliveryAddr.contactName,
    deliveryAddr.addressLine1,
    deliveryAddr.addressLine2,
    `${deliveryAddr.city} ${deliveryAddr.postcode}`,
    deliveryAddr.country
  ].filter(Boolean).join('\n');

  const tfpContactText = [
    context.tfpContactName,
    context.tfpContactTel,
    context.tfpContactEmail
  ].filter(Boolean).join('\n');

  rows.push([clientAddressText, '', projectAddressText, '', tfpContactText]);

  // Row 8: Empty
  rows.push(['']);

  // Row 9: Attention lines
  rows.push([
    `Attn: ${context.clientContactName || clientAddr.contactName}`,
    '',
    `Attn: ${context.projectContactName || deliveryAddr.contactName}`
  ]);

  // Row 10: Empty
  rows.push(['']);

  // Row 11: Job summary table headers
  rows.push([
    'Job Number',
    'Quote Reference',
    'Job Description',
    'Install Commence',
    'Install Completed',
    'Product Total',
    'Delivery & Installation',
    'Total',
    'Invoice No.'
  ]);

  // Rows 12+: Job summary data
  for (const job of context.jobs) {
    rows.push([
      job.jobNumber,
      job.quoteReference,
      job.jobDescription,
      job.installCommenceDate,
      job.installCompletedDate,
      job.productTotal,
      job.deliveryInstallation,
      job.total,
      job.invoiceNo
    ]);
  }

  // Empty row after jobs
  rows.push(['']);

  // Total row
  rows.push([
    '',
    '',
    '',
    '',
    `Total (ex VAT):`,
    '',
    '',
    totalExVat,
    ''
  ]);

  // Two empty rows before line items
  rows.push(['']);
  rows.push(['']);

  return rows;
}

// Build line items header row
function buildLineItemsHeader(): (string | number)[] {
  return [
    'Item Number',
    'Heading',
    'Sub Heading\n(location)',
    'Description',
    'Item Image',
    'Finish\nImage',
    'Supplier Name',
    'Lead Time',
    'Qty',
    'Unit £',
    'Total £',
    'Comments'
  ];
}

// Build a line item row
function buildLineItemRow(
  item: LineItemRow,
  itemNumber: number,
  currentHeading: string,
  currentSubheading: string,
  context: ScheduleExportContext
): (string | number)[] {
  // Format description with product details
  const descriptionParts: string[] = [];
  if (item.productName) descriptionParts.push(item.productName);
  if (item.productCode) descriptionParts.push(`Code: ${item.productCode}`);
  const description = descriptionParts.join('\n');

  // Format vendor with NetSuite ID if available
  const vendorName = item.vendor || '';

  return [
    itemNumber,
    currentHeading,
    currentSubheading,
    description,
    getSafeImageUrl(item.image),
    getSafeImageUrl(item.fabricImage),
    vendorName,
    '', // Lead Time - not currently tracked
    item.quantity,
    item.unitPrice,
    item.quantity * item.unitPrice,
    '' // Comments
  ];
}

// Build job separator row
function buildJobSeparatorRow(jobNumber: string): (string | number)[] {
  return [`Job number: ${jobNumber}`, '', '', '', '', '', '', '', '', '', '', ''];
}

// Build heading row (for structure, not displayed as line item)
function buildHeadingDisplayRow(heading: HeadingRow): (string | number)[] {
  return ['', heading.title, '', '', '', '', '', '', '', '', '', ''];
}

// Build subheading row (for structure, not displayed as line item)
function buildSubheadingDisplayRow(subheading: SubheadingRow): (string | number)[] {
  return ['', '', subheading.title, '', '', '', '', '', '', '', '', ''];
}

// Build T&Cs section
function buildTCsSection(currency: string): (string | number)[][] {
  const rows: (string | number)[][] = [];

  // Empty rows before T&Cs
  rows.push(['']);
  rows.push(['']);
  rows.push(['']);

  // Standard Considerations header
  rows.push(['Standard Considerations']);
  rows.push(['']);

  // T&C bullet points
  for (const tc of STANDARD_CONSIDERATIONS) {
    const formattedTC = tc.replace('{currency}', currency);
    rows.push([`• ${formattedTC}`]);
  }

  return rows;
}

// Calculate totals from quote data
function calculateQuoteTotals(quote: QuoteData): { productTotal: number; totalExVat: number } {
  let productTotal = 0;

  for (const row of quote.rows) {
    if (row.type === 'lineItem') {
      productTotal += row.quantity * row.unitPrice;
    }
  }

  const totalExVat = productTotal + quote.adminFixedCost;

  return { productTotal, totalExVat };
}

// Group rows by job number
function groupRowsByJob(rows: QuoteRow[]): Map<string, QuoteRow[]> {
  const jobGroups = new Map<string, QuoteRow[]>();
  let currentJobNumber = '';

  for (const row of rows) {
    if (row.type === 'heading') {
      currentJobNumber = row.jobNumber || 'Unknown';
    }

    if (!jobGroups.has(currentJobNumber)) {
      jobGroups.set(currentJobNumber, []);
    }
    jobGroups.get(currentJobNumber)!.push(row);
  }

  return jobGroups;
}

// Main export function
export function generateScheduleExcel(
  quote: QuoteData,
  context: ScheduleExportContext
): Blob {
  const { productTotal, totalExVat } = calculateQuoteTotals(quote);

  // Update job summary with calculated totals if not provided
  if (context.jobs.length === 0) {
    // Create a default job summary from quote data
    const firstHeading = quote.rows.find((r): r is HeadingRow => r.type === 'heading');
    context.jobs.push({
      jobNumber: firstHeading?.jobNumber || '',
      quoteReference: quote.referenceNumber,
      jobDescription: firstHeading?.title || '',
      installCommenceDate: '',
      installCompletedDate: '',
      productTotal: productTotal,
      deliveryInstallation: 0,
      total: totalExVat,
      invoiceNo: ''
    });
  }

  // Build all rows
  const allRows: (string | number)[][] = [];

  // 1. Header section
  const headerRows = buildHeaderSection(quote, context, totalExVat);
  allRows.push(...headerRows);

  // 2. Line items header
  allRows.push(buildLineItemsHeader());

  // 3. Line items grouped by job
  const jobGroups = groupRowsByJob(quote.rows);
  let itemNumber = 1;
  let currentHeading = '';
  let currentSubheading = '';

  for (const [jobNumber, jobRows] of jobGroups) {
    // Add job separator
    if (jobNumber) {
      allRows.push(buildJobSeparatorRow(jobNumber));
    }

    // Process rows for this job
    for (const row of jobRows) {
      if (row.type === 'heading') {
        currentHeading = row.title;
        currentSubheading = ''; // Reset subheading on new heading
        // Optionally display heading row
        allRows.push(buildHeadingDisplayRow(row));
      } else if (row.type === 'subheading') {
        currentSubheading = row.title;
        // Optionally display subheading row
        allRows.push(buildSubheadingDisplayRow(row));
      } else if (row.type === 'lineItem') {
        allRows.push(buildLineItemRow(row, itemNumber, currentHeading, currentSubheading, context));
        itemNumber++;
      }
    }
  }

  // 4. T&Cs section
  const tcsRows = buildTCsSection(context.currency);
  allRows.push(...tcsRows);

  // Create workbook
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(allRows);

  // Set column widths
  ws['!cols'] = [
    { wch: 12 },  // Item Number
    { wch: 20 },  // Heading
    { wch: 20 },  // Sub Heading
    { wch: 40 },  // Description
    { wch: 30 },  // Item Image
    { wch: 30 },  // Finish Image
    { wch: 25 },  // Supplier Name
    { wch: 12 },  // Lead Time
    { wch: 8 },   // Qty
    { wch: 12 },  // Unit £
    { wch: 12 },  // Total £
    { wch: 20 },  // Comments
  ];

  // Set row heights for wrapped text (approximate)
  ws['!rows'] = allRows.map(() => ({ hpt: 20 }));

  XLSX.utils.book_append_sheet(wb, ws, 'Schedule');

  // Generate blob
  const wbout = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  return new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

// Helper to trigger download
export function downloadScheduleExcel(
  quote: QuoteData,
  context: ScheduleExportContext
): void {
  const blob = generateScheduleExcel(quote, context);
  const projectNameClean = context.projectName.replace(/[^a-zA-Z0-9]/g, '_') || 'Project';
  const dateStr = formatDateForFilename(quote.quoteDate);
  const filename = `${projectNameClean}_Schedule_${dateStr}.xlsx`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// Puppeteer-based PDF export (server-side rendering)
export interface SchedulePDFExportData {
  projectName: string;
  clientName: string;
  clientAddress: string;
  clientContact: string;
  projectAddress: string;
  projectContact: string;
  tfpContactName: string;
  tfpContactEmail: string;
  tfpContactTel: string;
  currency: string;
  jobSummaries: {
    jobNumber: string;
    quoteReference: string;
    description: string;
    installCommence: string;
    installComplete: string;
    productTotal: number;
    diTotal: number;
    total: number;
    lineItems: {
      itemNumber: number;
      heading: string;
      location: string;
      description: string;
      productImageUrl: string | null;
      fabricImageUrl: string | null;
      supplierName: string;
      leadTime: string;
      quantity: number;
      unitPrice: number;
      lineTotal: number;
    }[];
  }[];
  grandProductTotal: number;
  grandDITotal: number;
  grandTotal: number;
}

export async function downloadSchedulePDFPuppeteer(
  quote: QuoteData,
  context: ScheduleExportContext
): Promise<void> {
  const { productTotal, totalExVat } = calculateQuoteTotals(quote);

  // Build job summaries with line items
  const jobGroups = groupRowsByJob(quote.rows);
  const jobSummaries: SchedulePDFExportData['jobSummaries'] = [];
  let itemNumber = 1;

  for (const [jobNumber, rows] of jobGroups) {
    if (!jobNumber) continue;

    const firstHeading = rows.find((r): r is HeadingRow => r.type === 'heading');
    const jobProductTotal = rows.reduce((sum, row) => {
      if (row.type === 'lineItem') {
        return sum + (row.quantity * row.unitPrice);
      }
      return sum;
    }, 0);

    let currentHeading = '';
    let currentSubheading = '';
    const lineItems: SchedulePDFExportData['jobSummaries'][0]['lineItems'] = [];

    for (const row of rows) {
      if (row.type === 'heading') {
        currentHeading = row.title;
        currentSubheading = '';
      } else if (row.type === 'subheading') {
        currentSubheading = row.title;
      } else if (row.type === 'lineItem') {
        lineItems.push({
          itemNumber: itemNumber++,
          heading: currentHeading,
          location: currentSubheading,
          description: row.productName || '',
          productImageUrl: getSafeImageUrl(row.image || undefined),
          fabricImageUrl: getSafeImageUrl(row.fabricImage || undefined),
          supplierName: row.vendor || '',
          leadTime: '',
          quantity: row.quantity,
          unitPrice: row.unitPrice,
          lineTotal: row.quantity * row.unitPrice,
        });
      }
    }

    jobSummaries.push({
      jobNumber,
      quoteReference: quote.referenceNumber,
      description: firstHeading?.title || '',
      installCommence: '',
      installComplete: '',
      productTotal: jobProductTotal,
      diTotal: 0,
      total: jobProductTotal,
      lineItems,
    });
  }

  // If no jobs, create default
  if (jobSummaries.length === 0) {
    let currentHeading = '';
    let currentSubheading = '';
    const lineItems: SchedulePDFExportData['jobSummaries'][0]['lineItems'] = [];

    for (const row of quote.rows) {
      if (row.type === 'heading') {
        currentHeading = row.title;
        currentSubheading = '';
      } else if (row.type === 'subheading') {
        currentSubheading = row.title;
      } else if (row.type === 'lineItem') {
        lineItems.push({
          itemNumber: itemNumber++,
          heading: currentHeading,
          location: currentSubheading,
          description: row.productName || '',
          productImageUrl: getSafeImageUrl(row.image || undefined),
          fabricImageUrl: getSafeImageUrl(row.fabricImage || undefined),
          supplierName: row.vendor || '',
          leadTime: '',
          quantity: row.quantity,
          unitPrice: row.unitPrice,
          lineTotal: row.quantity * row.unitPrice,
        });
      }
    }

    jobSummaries.push({
      jobNumber: context.jobs[0]?.jobNumber || '-',
      quoteReference: quote.referenceNumber,
      description: context.jobs[0]?.jobDescription || '-',
      installCommence: '',
      installComplete: '',
      productTotal,
      diTotal: 0,
      total: productTotal,
      lineItems,
    });
  }

  // Build export data
  const exportData: SchedulePDFExportData = {
    projectName: context.projectName,
    clientName: context.clientName,
    clientAddress: [
      quote.invoiceAddress.addressLine1,
      quote.invoiceAddress.addressLine2,
      `${quote.invoiceAddress.city} ${quote.invoiceAddress.postcode}`,
      quote.invoiceAddress.country,
    ].filter(Boolean).join('\n'),
    clientContact: quote.invoiceAddress.contactName || '',
    projectAddress: [
      quote.deliveryAddress.addressLine1,
      quote.deliveryAddress.addressLine2,
      `${quote.deliveryAddress.city} ${quote.deliveryAddress.postcode}`,
      quote.deliveryAddress.country,
    ].filter(Boolean).join('\n'),
    projectContact: quote.deliveryAddress.contactName || '',
    tfpContactName: context.tfpContactName,
    tfpContactEmail: context.tfpContactEmail,
    tfpContactTel: context.tfpContactTel,
    currency: context.currency,
    jobSummaries,
    grandProductTotal: productTotal,
    grandDITotal: 0,
    grandTotal: totalExVat,
  };

  // Call API to generate PDF
  const response = await fetch('/api/export/schedule-pdf', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(exportData),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || 'Failed to generate PDF');
  }

  const blob = await response.blob();
  const projectNameClean = context.projectName.replace(/[^a-zA-Z0-9]/g, '_') || 'Schedule';
  const dateStr = formatDateForFilename(quote.quoteDate);
  const filename = `${projectNameClean}_Schedule_${dateStr}.pdf`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// Export types
export type { ScheduleExportContext, JobSummary };
