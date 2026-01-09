import * as XLSX from 'xlsx';
import type { QuoteData, LineItemRow, HeadingRow, SubheadingRow, QuoteRow } from '@/types/quote';

// Helper to get safe image URL (skip base64 data URLs which exceed Excel cell limits)
function getSafeImageUrl(value: string | undefined): string {
  if (!value) return '';
  // Only include actual URLs, not base64 data URLs
  if (value.startsWith('http://') || value.startsWith('https://')) {
    return value;
  }
  // Skip base64 data URLs - they can be 100KB+ and exceed Excel's 32767 char limit
  return '';
}

// Types for export context
interface ExportContext {
  clientName: string;
  projectName: string;
  fcName: string; // Furniture Consultant name
  jobNumber: string;
  jobName: string;
  clientDeliveryDate: string | null;
  subsidiaryName: string;
  supplierLookup: Map<string, { name: string; netsuiteId: string | null }>;
}

// NetSuite Excel column headers (54 columns)
const NETSUITE_HEADERS = [
  '(Reserved)',
  'Internal Id',
  'Entity',
  'Opportunity',
  'Project Owner',
  'TFP Job Number',
  'TFP Quote Reference',
  'Quote Contact',
  'Job Description',
  'Currency',
  'Subsidiary',
  'Admin Fixed Cost',
  'Client Delivery Date',
  'Item List: Line',
  'Item List: Item',
  'Item List: Line Description',
  'Item List: PO Vendor',
  'Item List: Product Code',
  'Item List: Divider 1',
  'Item List: Heading',
  'Item List: Quantity',
  'Item List: List Price Foreign',
  'Item List: List Price Discount %',
  'Item List: PO Currency',
  'Item List: PO Cost Rate',
  'Item List: Foreign Delivery Cost',
  'Item List: PO Delivery Cost',
  'Item List: Margin %',
  'Item List: Rate',
  'Item List: Amount',
  'Item List: Total Cost Amount',
  'Item List: Margin',
  'Item List: Ops admin Percentage',
  'Item List: Admin Cost',
  'Item List: Description',
  'Item List: Ops Item Description',
  'Item List: PO Foreign Rate',
  'Item List: GPA %',
  'Item List: GPA Value',
  'Item List: Total Profit (Line)',
  'Item List: Total Profit % (Line)',
  'Item List: Origin',
  'Item List: Commodity Code',
  'Item List: Intrastat Net Weight',
  'Item List: Intrastat Gross Weight',
  'Item List: PO Package Count',
  'Item List: FSC Mix field name',
  'Item List: FSC Product Type field name',
  'Quotemaster Upload',
  'Item List: Gen PO',
  'Item List: Image URL',
  'Item List: Fabric Image URL',
  'Item List: NL Warehouse',
  'Item List: UK Warehouse',
];

// Convert JavaScript Date to Excel serial date number
function dateToExcelSerial(dateStr: string | null): number | '' {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return '';
  // Excel epoch is December 30, 1899
  const excelEpoch = new Date('1899-12-30');
  const msPerDay = 86400000;
  return Math.floor((date.getTime() - excelEpoch.getTime()) / msPerDay);
}

// Format description with line breaks for multi-line cells
function formatDescription(item: LineItemRow): string {
  const parts: string[] = [];

  if (item.productName) {
    parts.push(item.productName);
  }
  if (item.vendor) {
    parts.push(`Supplier: ${item.vendor}`);
  }
  if (item.productCode) {
    parts.push(`Product Code: ${item.productCode}`);
  }

  return parts.join('\n');
}

// Get vendor NetSuite ID format "V:XXX Name"
function formatVendorNetsuiteId(
  vendorName: string,
  supplierLookup: Map<string, { name: string; netsuiteId: string | null }>
): string {
  const supplier = supplierLookup.get(vendorName);
  if (supplier?.netsuiteId) {
    return `${supplier.netsuiteId} ${supplier.name}`;
  }
  return vendorName;
}

// Calculate line item values
function calculateLineItemValues(item: LineItemRow) {
  const netPrice = item.listPrice * (1 - item.discount / 100);
  const netCost = netPrice * item.exchangeRate;
  const totalCost = netCost * item.quantity;
  const marginValue = item.unitPrice * item.quantity * (item.margin / 100);
  const gpaValue = item.unitPrice * item.quantity * (item.gpa / 100);
  const opsAdminValue = item.unitPrice * item.quantity * (item.opsAdminPercent / 100);
  const lineTotal = item.unitPrice * item.quantity;
  const totalProfit = marginValue + gpaValue - opsAdminValue;
  const totalProfitPercent = lineTotal > 0 ? (totalProfit / lineTotal) * 100 : 0;
  const supplierDeliveryCostGbp = item.supplierDeliveryCost * item.exchangeRate;

  return {
    netPrice,
    netCost,
    totalCost,
    marginValue,
    gpaValue,
    opsAdminValue,
    lineTotal,
    totalProfit,
    totalProfitPercent,
    supplierDeliveryCostGbp,
  };
}

// Build a standard row for a line item
function buildStandardRow(
  item: LineItemRow,
  sortOrder: number,
  quote: QuoteData,
  context: ExportContext
): (string | number | boolean)[] {
  const description = formatDescription(item);
  const vendorId = formatVendorNetsuiteId(item.vendor, context.supplierLookup);
  const calcs = calculateLineItemValues(item);

  return [
    '', // (Reserved)
    '', // Internal Id
    context.clientName, // Entity
    context.projectName, // Opportunity
    context.fcName, // Project Owner
    item.jobNumber || context.jobNumber, // TFP Job Number
    quote.referenceNumber, // TFP Quote Reference
    quote.quoteContact, // Quote Contact
    context.jobName, // Job Description
    quote.sellingCurrency, // Currency
    context.subsidiaryName, // Subsidiary
    quote.adminFixedCost, // Admin Fixed Cost
    dateToExcelSerial(context.clientDeliveryDate), // Client Delivery Date
    sortOrder, // Item List: Line
    item.category, // Item List: Item
    description, // Item List: Line Description
    vendorId, // Item List: PO Vendor
    item.productCode, // Item List: Product Code
    '', // Item List: Divider 1 (not a heading)
    '', // Item List: Heading (not a subheading)
    item.quantity, // Item List: Quantity
    item.listPrice, // Item List: List Price Foreign
    item.discount, // Item List: List Price Discount %
    item.purchasingCurrency, // Item List: PO Currency
    calcs.netCost, // Item List: PO Cost Rate
    item.supplierDeliveryCost, // Item List: Foreign Delivery Cost
    calcs.supplierDeliveryCostGbp, // Item List: PO Delivery Cost
    item.margin, // Item List: Margin %
    item.unitPrice, // Item List: Rate
    calcs.lineTotal, // Item List: Amount
    calcs.totalCost, // Item List: Total Cost Amount
    calcs.marginValue, // Item List: Margin
    item.opsAdminPercent, // Item List: Ops admin Percentage
    calcs.opsAdminValue, // Item List: Admin Cost
    description, // Item List: Description
    description, // Item List: Ops Item Description
    calcs.netPrice, // Item List: PO Foreign Rate
    item.gpa, // Item List: GPA %
    calcs.gpaValue, // Item List: GPA Value
    calcs.totalProfit, // Item List: Total Profit (Line)
    calcs.totalProfitPercent, // Item List: Total Profit % (Line)
    item.originCountry || '', // Item List: Origin
    item.commodityCode || '', // Item List: Commodity Code
    item.intrastatNetWeight || '', // Item List: Intrastat Net Weight
    item.intrastatGrossWeight || '', // Item List: Intrastat Gross Weight
    item.poPackageCount || '', // Item List: PO Package Count
    item.fscMix || '', // Item List: FSC Mix field name
    item.fscProductType || '', // Item List: FSC Product Type field name
    'True', // Quotemaster Upload
    'True', // Item List: Gen PO
    getSafeImageUrl(item.image), // Item List: Image URL
    getSafeImageUrl(item.fabricImage), // Item List: Fabric Image URL
    quote.nlWarehouse, // Item List: NL Warehouse
    quote.ukWarehouse, // Item List: UK Warehouse
  ];
}

// Build a heading row
function buildHeadingRow(
  item: HeadingRow,
  sortOrder: number,
  quote: QuoteData,
  context: ExportContext
): (string | number | boolean)[] {
  return [
    '', // (Reserved)
    '', // Internal Id
    context.clientName, // Entity
    context.projectName, // Opportunity
    context.fcName, // Project Owner
    item.jobNumber || context.jobNumber, // TFP Job Number
    quote.referenceNumber, // TFP Quote Reference
    quote.quoteContact, // Quote Contact
    context.jobName, // Job Description
    quote.sellingCurrency, // Currency
    context.subsidiaryName, // Subsidiary
    quote.adminFixedCost, // Admin Fixed Cost
    dateToExcelSerial(context.clientDeliveryDate), // Client Delivery Date
    sortOrder, // Item List: Line
    '', // Item List: Item
    item.title, // Item List: Line Description
    '', // Item List: PO Vendor
    '', // Item List: Product Code
    'TRUE', // Item List: Divider 1 (IS a heading)
    '', // Item List: Heading (not a subheading)
    '', // Item List: Quantity
    '', // Item List: List Price Foreign
    '', // Item List: List Price Discount %
    '', // Item List: PO Currency
    '', // Item List: PO Cost Rate
    '', // Item List: Foreign Delivery Cost
    '', // Item List: PO Delivery Cost
    '', // Item List: Margin %
    '', // Item List: Rate
    '', // Item List: Amount
    '', // Item List: Total Cost Amount
    '', // Item List: Margin
    '', // Item List: Ops admin Percentage
    '', // Item List: Admin Cost
    item.title, // Item List: Description
    item.title, // Item List: Ops Item Description
    '', // Item List: PO Foreign Rate
    '', // Item List: GPA %
    '', // Item List: GPA Value
    '', // Item List: Total Profit (Line)
    '', // Item List: Total Profit % (Line)
    '', // Item List: Origin
    '', // Item List: Commodity Code
    '', // Item List: Intrastat Net Weight
    '', // Item List: Intrastat Gross Weight
    '', // Item List: PO Package Count
    '', // Item List: FSC Mix field name
    '', // Item List: FSC Product Type field name
    'True', // Quotemaster Upload
    '', // Item List: Gen PO
    '', // Item List: Image URL
    '', // Item List: Fabric Image URL
    quote.nlWarehouse, // Item List: NL Warehouse
    quote.ukWarehouse, // Item List: UK Warehouse
  ];
}

// Build a subheading row
function buildSubheadingRow(
  item: SubheadingRow,
  sortOrder: number,
  quote: QuoteData,
  context: ExportContext
): (string | number | boolean)[] {
  return [
    '', // (Reserved)
    '', // Internal Id
    context.clientName, // Entity
    context.projectName, // Opportunity
    context.fcName, // Project Owner
    context.jobNumber, // TFP Job Number
    quote.referenceNumber, // TFP Quote Reference
    quote.quoteContact, // Quote Contact
    context.jobName, // Job Description
    quote.sellingCurrency, // Currency
    context.subsidiaryName, // Subsidiary
    quote.adminFixedCost, // Admin Fixed Cost
    dateToExcelSerial(context.clientDeliveryDate), // Client Delivery Date
    sortOrder, // Item List: Line
    '', // Item List: Item
    item.title, // Item List: Line Description
    '', // Item List: PO Vendor
    '', // Item List: Product Code
    '', // Item List: Divider 1 (not a heading)
    'TRUE', // Item List: Heading (IS a subheading)
    '', // Item List: Quantity
    '', // Item List: List Price Foreign
    '', // Item List: List Price Discount %
    '', // Item List: PO Currency
    '', // Item List: PO Cost Rate
    '', // Item List: Foreign Delivery Cost
    '', // Item List: PO Delivery Cost
    '', // Item List: Margin %
    '', // Item List: Rate
    '', // Item List: Amount
    '', // Item List: Total Cost Amount
    '', // Item List: Margin
    '', // Item List: Ops admin Percentage
    '', // Item List: Admin Cost
    item.title, // Item List: Description
    item.title, // Item List: Ops Item Description
    '', // Item List: PO Foreign Rate
    '', // Item List: GPA %
    '', // Item List: GPA Value
    '', // Item List: Total Profit (Line)
    '', // Item List: Total Profit % (Line)
    '', // Item List: Origin
    '', // Item List: Commodity Code
    '', // Item List: Intrastat Net Weight
    '', // Item List: Intrastat Gross Weight
    '', // Item List: PO Package Count
    '', // Item List: FSC Mix field name
    '', // Item List: FSC Product Type field name
    'True', // Quotemaster Upload
    '', // Item List: Gen PO
    '', // Item List: Image URL
    '', // Item List: Fabric Image URL
    quote.nlWarehouse, // Item List: NL Warehouse
    quote.ukWarehouse, // Item List: UK Warehouse
  ];
}

// Build intercompany main selling row (uses revised figures)
function buildIntercompanyMainRow(
  item: LineItemRow,
  sortOrder: number,
  quote: QuoteData,
  context: ExportContext
): (string | number | boolean)[] {
  const description = formatDescription(item);
  const vendorId = formatVendorNetsuiteId(item.vendor, context.supplierLookup);

  // For IC main row, cost is the IC sales rate (what we pay the IC subsidiary)
  const icSalesRate = item.icMarkupPercent !== undefined
    ? calculateICSalesRate(item)
    : item.unitPrice;

  const lineTotal = item.unitPrice * item.quantity;
  const revisedMarginPercent = lineTotal > 0
    ? ((item.unitPrice - icSalesRate) / item.unitPrice) * 100
    : 0;
  const revisedProfit = (item.unitPrice - icSalesRate) * item.quantity;
  const gpaValue = item.unitPrice * item.quantity * (item.gpa / 100);
  const revisedProfitWithGpa = revisedProfit + gpaValue;
  const revisedMarginWithGpaPercent = lineTotal > 0
    ? (revisedProfitWithGpa / lineTotal) * 100
    : 0;

  return [
    '', // (Reserved)
    '', // Internal Id
    context.clientName, // Entity
    context.projectName, // Opportunity
    context.fcName, // Project Owner
    item.jobNumber || context.jobNumber, // TFP Job Number (main job)
    quote.referenceNumber, // TFP Quote Reference
    quote.quoteContact, // Quote Contact
    context.jobName, // Job Description
    quote.sellingCurrency, // Currency
    context.subsidiaryName, // Subsidiary (main)
    quote.adminFixedCost, // Admin Fixed Cost
    dateToExcelSerial(context.clientDeliveryDate), // Client Delivery Date
    sortOrder, // Item List: Line
    item.category, // Item List: Item
    description, // Item List: Line Description
    vendorId, // Item List: PO Vendor
    item.productCode, // Item List: Product Code
    '', // Item List: Divider 1
    '', // Item List: Heading
    item.quantity, // Item List: Quantity
    item.listPrice, // Item List: List Price Foreign
    item.discount, // Item List: List Price Discount %
    item.purchasingCurrency, // Item List: PO Currency
    icSalesRate, // Item List: PO Cost Rate (IC sales rate as cost)
    0, // Item List: Foreign Delivery Cost (IC handles delivery)
    0, // Item List: PO Delivery Cost
    revisedMarginPercent, // Item List: Margin % (revised)
    item.unitPrice, // Item List: Rate
    lineTotal, // Item List: Amount
    icSalesRate * item.quantity, // Item List: Total Cost Amount
    revisedProfit, // Item List: Margin (revised profit)
    0, // Item List: Ops admin Percentage (IC handles ops)
    0, // Item List: Admin Cost
    description, // Item List: Description
    description, // Item List: Ops Item Description
    icSalesRate, // Item List: PO Foreign Rate
    item.gpa, // Item List: GPA %
    gpaValue, // Item List: GPA Value
    revisedProfitWithGpa, // Item List: Total Profit (Line)
    revisedMarginWithGpaPercent, // Item List: Total Profit % (Line)
    item.originCountry || '', // Item List: Origin
    item.commodityCode || '', // Item List: Commodity Code
    item.intrastatNetWeight || '', // Item List: Intrastat Net Weight
    item.intrastatGrossWeight || '', // Item List: Intrastat Gross Weight
    item.poPackageCount || '', // Item List: PO Package Count
    item.fscMix || '', // Item List: FSC Mix field name
    item.fscProductType || '', // Item List: FSC Product Type field name
    'True', // Quotemaster Upload
    '', // Item List: Gen PO (IC main doesn't generate PO)
    getSafeImageUrl(item.image), // Item List: Image URL
    getSafeImageUrl(item.fabricImage), // Item List: Fabric Image URL
    quote.nlWarehouse, // Item List: NL Warehouse
    quote.ukWarehouse, // Item List: UK Warehouse
  ];
}

// Build intercompany subsidiary row (uses original cost figures)
function buildIntercompanySubRow(
  item: LineItemRow,
  sortOrder: number,
  quote: QuoteData,
  context: ExportContext,
  icSubsidiaryName: string
): (string | number | boolean)[] {
  const description = formatDescription(item);
  const vendorId = formatVendorNetsuiteId(item.vendor, context.supplierLookup);
  const calcs = calculateLineItemValues(item);

  // IC subsidiary sells at IC sales rate
  const icSalesRate = calculateICSalesRate(item);
  const icLineTotal = icSalesRate * item.quantity;
  const icMarginPercent = icSalesRate > 0
    ? ((icSalesRate - calcs.netCost) / icSalesRate) * 100
    : 0;
  const icProfit = (icSalesRate - calcs.netCost) * item.quantity - calcs.supplierDeliveryCostGbp;

  return [
    '', // (Reserved)
    '', // Internal Id
    context.clientName, // Entity
    context.projectName, // Opportunity
    context.fcName, // Project Owner
    item.icJobNumber || '', // TFP Job Number (IC job)
    quote.referenceNumber, // TFP Quote Reference
    quote.quoteContact, // Quote Contact
    context.jobName, // Job Description
    quote.sellingCurrency, // Currency (IC uses same selling currency)
    icSubsidiaryName, // Subsidiary (IC subsidiary)
    0, // Admin Fixed Cost (only on main)
    dateToExcelSerial(context.clientDeliveryDate), // Client Delivery Date
    sortOrder, // Item List: Line
    item.category, // Item List: Item
    description, // Item List: Line Description
    vendorId, // Item List: PO Vendor
    item.productCode, // Item List: Product Code
    '', // Item List: Divider 1
    '', // Item List: Heading
    item.quantity, // Item List: Quantity
    item.listPrice, // Item List: List Price Foreign
    item.discount, // Item List: List Price Discount %
    item.purchasingCurrency, // Item List: PO Currency
    calcs.netCost, // Item List: PO Cost Rate (original cost)
    item.supplierDeliveryCost, // Item List: Foreign Delivery Cost
    calcs.supplierDeliveryCostGbp, // Item List: PO Delivery Cost
    icMarginPercent, // Item List: Margin %
    icSalesRate, // Item List: Rate (IC sells at IC rate)
    icLineTotal, // Item List: Amount
    calcs.totalCost, // Item List: Total Cost Amount
    icProfit, // Item List: Margin
    item.opsAdminPercent, // Item List: Ops admin Percentage
    calcs.opsAdminValue, // Item List: Admin Cost
    description, // Item List: Description
    description, // Item List: Ops Item Description
    calcs.netPrice, // Item List: PO Foreign Rate
    0, // Item List: GPA % (GPA on main job only)
    0, // Item List: GPA Value
    icProfit, // Item List: Total Profit (Line)
    icMarginPercent, // Item List: Total Profit % (Line)
    item.originCountry || '', // Item List: Origin
    item.commodityCode || '', // Item List: Commodity Code
    item.intrastatNetWeight || '', // Item List: Intrastat Net Weight
    item.intrastatGrossWeight || '', // Item List: Intrastat Gross Weight
    item.poPackageCount || '', // Item List: PO Package Count
    item.fscMix || '', // Item List: FSC Mix field name
    item.fscProductType || '', // Item List: FSC Product Type field name
    'True', // Quotemaster Upload
    'True', // Item List: Gen PO (IC sub generates PO)
    getSafeImageUrl(item.image), // Item List: Image URL
    getSafeImageUrl(item.fabricImage), // Item List: Fabric Image URL
    quote.nlWarehouse, // Item List: NL Warehouse
    quote.ukWarehouse, // Item List: UK Warehouse
  ];
}

// Calculate IC sales rate
function calculateICSalesRate(item: LineItemRow): number {
  const netPrice = item.listPrice * (1 - item.discount / 100);
  const netCost = netPrice * item.exchangeRate;
  const markupMultiplier = 1 + ((item.icMarkupPercent ?? 10) / 100);
  return netCost * markupMultiplier;
}

// Get IC subsidiary name from the item
function getICSubsidiaryName(item: LineItemRow): string {
  return item.icSubsidiary || 'TFP Limited';
}

// Main export function
export function generateNetSuiteExcel(
  quote: QuoteData,
  context: ExportContext
): Blob {
  // Build Celigo header row (row 0)
  const celigoRow = ['celigo >>', ...Array(53).fill('')];

  // Build data rows - separate main rows from IC subsidiary rows
  // Main rows include: headings, subheadings, standard items, and IC main selling rows
  // IC sub rows: the subsidiary rows for intercompany items
  const mainRows: (string | number | boolean)[][] = [];
  const icSubRows: { row: (string | number | boolean)[]; icJobNumber: string }[] = [];
  let sortOrder = 1;

  // First pass: collect all main rows and IC sub rows
  for (const row of quote.rows) {
    if (row.type === 'heading') {
      mainRows.push(buildHeadingRow(row, sortOrder, quote, context));
      sortOrder++;
    } else if (row.type === 'subheading') {
      mainRows.push(buildSubheadingRow(row, sortOrder, quote, context));
      sortOrder++;
    } else if (row.type === 'lineItem') {
      if (row.isIntercompany) {
        // Add main selling row with revised figures
        mainRows.push(buildIntercompanyMainRow(row, sortOrder, quote, context));
        sortOrder++;
        // Collect IC sub row for later (will be added at end, grouped by IC job number)
        const icSubsidiaryName = getICSubsidiaryName(row);
        icSubRows.push({
          row: buildIntercompanySubRow(row, sortOrder, quote, context, icSubsidiaryName),
          icJobNumber: row.icJobNumber || '',
        });
        sortOrder++;
      } else {
        mainRows.push(buildStandardRow(row, sortOrder, quote, context));
        sortOrder++;
      }
    }
  }

  // Sort IC sub rows by IC job number (keep them together by job)
  icSubRows.sort((a, b) => a.icJobNumber.localeCompare(b.icJobNumber));

  // Combine: main rows first, then IC sub rows at the end
  const dataRows = [...mainRows, ...icSubRows.map(ic => ic.row)];

  // Create workbook
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([celigoRow, NETSUITE_HEADERS, ...dataRows]);

  // Set column widths for better readability
  const colWidths = NETSUITE_HEADERS.map((header) => ({
    wch: Math.max(header.length, 12),
  }));
  ws['!cols'] = colWidths;

  XLSX.utils.book_append_sheet(wb, ws, 'Quote Export');

  // Generate blob
  const wbout = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  return new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

// Helper to trigger download
export function downloadNetSuiteExcel(
  quote: QuoteData,
  context: ExportContext
): void {
  const blob = generateNetSuiteExcel(quote, context);
  const filename = `${quote.referenceNumber || 'quote'}_netsuite.xlsx`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// Export types for use in components
export type { ExportContext };
