import * as XLSX from 'xlsx';
import type { Budget, BudgetSection, BudgetItem } from '@/types/budget';
import { calculateBudgetTotals, calculateSectionTotals, calculateFloorTotalQuantity } from '@/types/budget';

// Currency symbols
const currencySymbols: Record<string, string> = { GBP: '£', USD: '$', EUR: '€' };

// Format currency for display
function formatCurrency(value: number, currency: string): string {
  return `${currencySymbols[currency] || '£'}${value.toLocaleString('en-GB', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

// Get column letter from index (A, B, C, ... AA, AB, etc.)
function getColumnLetter(index: number): string {
  let letter = '';
  while (index >= 0) {
    letter = String.fromCharCode(65 + (index % 26)) + letter;
    index = Math.floor(index / 26) - 1;
  }
  return letter;
}

// Export budget to Excel with formulas
export function exportBudgetToExcel(
  budget: Budget,
  projectName?: string,
  clientName?: string
): void {
  const workbook = XLSX.utils.book_new();
  const isMultiFloor = budget.type === 'multi-floor';
  const symbol = currencySymbols[budget.currency] || '£';

  // ============================================
  // SUMMARY SHEET
  // ============================================
  const summaryData: (string | number)[][] = [];
  const totals = calculateBudgetTotals(budget);

  // Header
  summaryData.push(['Budget Summary']);
  summaryData.push([]);
  summaryData.push(['Budget Title:', budget.title]);
  summaryData.push(['Status:', budget.status.charAt(0).toUpperCase() + budget.status.slice(1)]);
  summaryData.push(['Type:', isMultiFloor ? 'Multi-Floor' : 'Standard']);
  summaryData.push(['Currency:', budget.currency]);
  summaryData.push([]);
  summaryData.push(['Project:', projectName || 'N/A']);
  summaryData.push(['Client:', clientName || 'N/A']);
  summaryData.push(['Head Count:', budget.headCount]);
  summaryData.push(['Area (Sq Ft):', budget.areaSqFt]);
  summaryData.push([]);

  // Summary table
  summaryData.push(['Tier Comparison', 'Bronze', 'Silver', 'Gold', 'Hybrid']);
  summaryData.push([
    'Furniture Total',
    totals.bronze.furnitureTotal,
    totals.silver.furnitureTotal,
    totals.gold.furnitureTotal,
    totals.hybrid.furnitureTotal,
  ]);
  summaryData.push([
    'Delivery & Installation',
    totals.bronze.deliveryInstallation,
    totals.silver.deliveryInstallation,
    totals.gold.deliveryInstallation,
    totals.hybrid.deliveryInstallation,
  ]);
  summaryData.push([
    'Consultancy',
    totals.bronze.consultancy,
    totals.silver.consultancy,
    totals.gold.consultancy,
    totals.hybrid.consultancy,
  ]);
  summaryData.push([
    'GRAND TOTAL',
    totals.bronze.grandTotal,
    totals.silver.grandTotal,
    totals.gold.grandTotal,
    totals.hybrid.grandTotal,
  ]);
  summaryData.push([]);
  summaryData.push([
    'Cost Per Head',
    totals.bronze.costPerHead,
    totals.silver.costPerHead,
    totals.gold.costPerHead,
    totals.hybrid.costPerHead,
  ]);
  summaryData.push([
    'Cost Per Sq Ft',
    totals.bronze.costPerSqFt,
    totals.silver.costPerSqFt,
    totals.gold.costPerSqFt,
    totals.hybrid.costPerSqFt,
  ]);

  const summarySheet = XLSX.utils.aoa_to_sheet(summaryData);

  // Set column widths
  summarySheet['!cols'] = [
    { wch: 25 }, // Label
    { wch: 15 }, // Bronze
    { wch: 15 }, // Silver
    { wch: 15 }, // Gold
    { wch: 15 }, // Hybrid
  ];

  // Format currency cells
  const currencyFormat = `${symbol}#,##0`;
  for (let row = 14; row <= 22; row++) {
    for (let col = 1; col <= 4; col++) {
      const cellRef = `${getColumnLetter(col)}${row}`;
      if (summarySheet[cellRef]) {
        summarySheet[cellRef].z = currencyFormat;
      }
    }
  }

  XLSX.utils.book_append_sheet(workbook, summarySheet, 'Summary');

  // ============================================
  // LINE ITEMS SHEET
  // ============================================
  const itemsData: (string | number)[][] = [];

  // Header row
  const headers = ['Section', 'Typology', 'Category', 'Qty', 'Bronze', 'Silver', 'Gold', 'Hybrid Tier', 'Unit Price', 'Total'];
  itemsData.push(headers);

  let rowIndex = 2; // Start after header row
  const sectionTotalRows: { row: number; startRow: number; endRow: number }[] = [];

  budget.sections.forEach((section) => {
    const sectionStartRow = rowIndex;

    section.items.forEach((item) => {
      const qty = isMultiFloor ? calculateFloorTotalQuantity(item) : item.quantity;
      const unitPriceCol = item.hybridTier === 'bronze' ? 'E' : item.hybridTier === 'silver' ? 'F' : 'G';

      // Add item row
      itemsData.push([
        section.name,
        item.typology || '',
        item.category || '',
        qty,
        item.bronze,
        item.silver,
        item.gold,
        item.hybridTier.charAt(0).toUpperCase() + item.hybridTier.slice(1),
        0, // Will be formula
        0, // Will be formula
      ]);
      rowIndex++;
    });

    if (section.items.length > 0) {
      sectionTotalRows.push({
        row: rowIndex,
        startRow: sectionStartRow,
        endRow: rowIndex - 1,
      });
    }
  });

  // Add grand total row
  itemsData.push([]);
  itemsData.push(['GRAND TOTAL', '', '', '', '', '', '', '', '', 0]);
  const grandTotalRow = rowIndex + 2;

  const itemsSheet = XLSX.utils.aoa_to_sheet(itemsData);

  // Add formulas for unit price and total
  let formulaRow = 2;
  budget.sections.forEach((section) => {
    section.items.forEach((item) => {
      const unitPriceCol = item.hybridTier === 'bronze' ? 'E' : item.hybridTier === 'silver' ? 'F' : 'G';

      // Unit Price formula (lookup based on hybrid tier)
      itemsSheet[`I${formulaRow}`] = {
        f: `IF(H${formulaRow}="Bronze",E${formulaRow},IF(H${formulaRow}="Silver",F${formulaRow},G${formulaRow}))`,
        t: 'n',
      };

      // Total formula (qty * unit price)
      itemsSheet[`J${formulaRow}`] = {
        f: `D${formulaRow}*I${formulaRow}`,
        t: 'n',
      };

      formulaRow++;
    });
  });

  // Grand total formula
  itemsSheet[`J${grandTotalRow}`] = {
    f: `SUM(J2:J${grandTotalRow - 2})`,
    t: 'n',
  };

  // Set column widths
  itemsSheet['!cols'] = [
    { wch: 20 }, // Section
    { wch: 30 }, // Typology
    { wch: 20 }, // Category
    { wch: 8 },  // Qty
    { wch: 12 }, // Bronze
    { wch: 12 }, // Silver
    { wch: 12 }, // Gold
    { wch: 12 }, // Hybrid Tier
    { wch: 12 }, // Unit Price
    { wch: 15 }, // Total
  ];

  // Format currency columns
  const range = XLSX.utils.decode_range(itemsSheet['!ref'] || 'A1');
  for (let row = 2; row <= range.e.r + 1; row++) {
    ['E', 'F', 'G', 'I', 'J'].forEach((col) => {
      const cellRef = `${col}${row}`;
      if (itemsSheet[cellRef]) {
        itemsSheet[cellRef].z = currencyFormat;
      }
    });
  }

  XLSX.utils.book_append_sheet(workbook, itemsSheet, 'Line Items');

  // ============================================
  // SECTION BREAKDOWN SHEET
  // ============================================
  const sectionData: (string | number)[][] = [];
  sectionData.push(['Section Breakdown']);
  sectionData.push([]);
  sectionData.push(['Section', 'Items', 'Bronze Total', 'Silver Total', 'Gold Total', 'Hybrid Total']);

  budget.sections.forEach((section) => {
    const sectionTotals = calculateSectionTotals(section);
    sectionData.push([
      section.name,
      section.items.length,
      sectionTotals.bronze,
      sectionTotals.silver,
      sectionTotals.gold,
      sectionTotals.hybrid,
    ]);
  });

  // Add totals row
  sectionData.push([]);
  const totalItemCount = budget.sections.reduce((sum, s) => sum + s.items.length, 0);
  sectionData.push([
    'TOTAL',
    totalItemCount,
    totals.bronze.furnitureTotal,
    totals.silver.furnitureTotal,
    totals.gold.furnitureTotal,
    totals.hybrid.furnitureTotal,
  ]);

  const sectionSheet = XLSX.utils.aoa_to_sheet(sectionData);

  // Set column widths
  sectionSheet['!cols'] = [
    { wch: 25 }, // Section
    { wch: 10 }, // Items
    { wch: 15 }, // Bronze
    { wch: 15 }, // Silver
    { wch: 15 }, // Gold
    { wch: 15 }, // Hybrid
  ];

  // Format currency columns
  const sectionRange = XLSX.utils.decode_range(sectionSheet['!ref'] || 'A1');
  for (let row = 4; row <= sectionRange.e.r + 1; row++) {
    ['C', 'D', 'E', 'F'].forEach((col) => {
      const cellRef = `${col}${row}`;
      if (sectionSheet[cellRef]) {
        sectionSheet[cellRef].z = currencyFormat;
      }
    });
  }

  XLSX.utils.book_append_sheet(workbook, sectionSheet, 'Sections');

  // ============================================
  // MULTI-FLOOR BREAKDOWN (if applicable)
  // ============================================
  if (isMultiFloor && budget.floors && budget.floors.length > 0) {
    const floorData: (string | number)[][] = [];
    floorData.push(['Multi-Floor Quantity Breakdown']);
    floorData.push([]);

    // Header with floor names
    const floorHeaders = ['Section', 'Typology', ...budget.floors.map(f => f.name), 'Total Qty'];
    floorData.push(floorHeaders);

    budget.sections.forEach((section) => {
      section.items.forEach((item) => {
        const floorQtys = budget.floors!.map(f => item.floorQuantities?.[f.id] || 0);
        const totalQty = calculateFloorTotalQuantity(item);
        floorData.push([section.name, item.typology || '', ...floorQtys, totalQty]);
      });
    });

    const floorSheet = XLSX.utils.aoa_to_sheet(floorData);

    // Set column widths
    const floorCols: XLSX.ColInfo[] = [
      { wch: 20 }, // Section
      { wch: 30 }, // Typology
    ];
    budget.floors.forEach(() => {
      floorCols.push({ wch: 12 }); // Floor columns
    });
    floorCols.push({ wch: 12 }); // Total
    floorSheet['!cols'] = floorCols;

    XLSX.utils.book_append_sheet(workbook, floorSheet, 'Floor Breakdown');
  }

  // ============================================
  // DOWNLOAD FILE
  // ============================================
  const fileName = `${budget.title.replace(/\s+/g, '_')}_Budget_${new Date().toISOString().split('T')[0]}.xlsx`;
  XLSX.writeFile(workbook, fileName);
}
