/**
 * Options Board PowerPoint Export
 * Generates a PowerPoint presentation from product options selections
 */

import PptxGenJS from 'pptxgenjs';
import type { BudgetItemWithOptions, PriceTier } from '@/types/productOptions';

interface ExportOptions {
  boardName: string;
  budgetName: string;
  currency: string;
  items: BudgetItemWithOptions[];
}

const currencySymbols: Record<string, string> = {
  GBP: '£',
  USD: '$',
  EUR: '€',
};

const tierLabels: Record<PriceTier, string> = {
  bronze: 'Bronze',
  silver: 'Silver',
  gold: 'Gold',
};

const tierColors: Record<PriceTier, string> = {
  bronze: '#B87333',
  silver: '#808080',
  gold: '#FFD700',
};

/**
 * Export options board to PowerPoint presentation
 */
export async function exportOptionsToPresentation(options: ExportOptions): Promise<void> {
  const { boardName, budgetName, currency, items } = options;
  const currencySymbol = currencySymbols[currency] || '£';

  const pptx = new PptxGenJS();

  // Set presentation properties
  pptx.author = 'TFP - The Furniture Practice';
  pptx.title = boardName;
  pptx.subject = 'Product Options Presentation';
  pptx.company = 'The Furniture Practice';

  // Define layout
  pptx.defineLayout({ name: 'CUSTOM', width: 13.33, height: 7.5 });
  pptx.layout = 'CUSTOM';

  // Title slide
  const titleSlide = pptx.addSlide();
  titleSlide.addText(boardName, {
    x: 0.5,
    y: 2.5,
    w: 12.33,
    h: 1,
    fontSize: 36,
    fontFace: 'Arial',
    bold: true,
    color: '0D5C4B',
    align: 'center',
  });
  titleSlide.addText(budgetName, {
    x: 0.5,
    y: 3.5,
    w: 12.33,
    h: 0.5,
    fontSize: 18,
    fontFace: 'Arial',
    color: '666666',
    align: 'center',
  });
  titleSlide.addText('Product Options Overview', {
    x: 0.5,
    y: 4.2,
    w: 12.33,
    h: 0.4,
    fontSize: 14,
    fontFace: 'Arial',
    color: '999999',
    align: 'center',
  });

  // Group items by section
  const itemsBySection: Record<string, BudgetItemWithOptions[]> = {};
  items.forEach(item => {
    const sectionName = item.section_name || 'Uncategorized';
    if (!itemsBySection[sectionName]) {
      itemsBySection[sectionName] = [];
    }
    itemsBySection[sectionName].push(item);
  });

  // Create slides for each item
  for (const [sectionName, sectionItems] of Object.entries(itemsBySection)) {
    // Section divider slide
    const sectionSlide = pptx.addSlide();
    sectionSlide.addText(sectionName, {
      x: 0.5,
      y: 3,
      w: 12.33,
      h: 1,
      fontSize: 32,
      fontFace: 'Arial',
      bold: true,
      color: '0D5C4B',
      align: 'center',
    });
    sectionSlide.addText(`${sectionItems.length} items`, {
      x: 0.5,
      y: 4,
      w: 12.33,
      h: 0.5,
      fontSize: 16,
      fontFace: 'Arial',
      color: '999999',
      align: 'center',
    });

    // Create slide for each item
    for (const item of sectionItems) {
      const itemSlide = pptx.addSlide();

      // Item header
      itemSlide.addText(item.typology_name, {
        x: 0.5,
        y: 0.3,
        w: 10,
        h: 0.5,
        fontSize: 24,
        fontFace: 'Arial',
        bold: true,
        color: '333333',
      });

      itemSlide.addText(`Quantity: ${item.quantity}${item.category ? ` | ${item.category}` : ''}`, {
        x: 0.5,
        y: 0.8,
        w: 10,
        h: 0.3,
        fontSize: 12,
        fontFace: 'Arial',
        color: '666666',
      });

      // Options grid - 3 columns for Bronze, Silver, Gold
      const tiers: PriceTier[] = ['bronze', 'silver', 'gold'];
      const colWidth = 4;
      const startX = 0.5;
      const startY = 1.3;

      tiers.forEach((tier, index) => {
        const option = item.options[tier];
        const targetPrice = item[`${tier}_unit_price` as keyof typeof item] as number | null;
        const x = startX + (index * colWidth);
        const isPreferred = item.preferredTier === tier;

        // Option box background
        itemSlide.addShape(pptx.ShapeType.rect, {
          x,
          y: startY,
          w: colWidth - 0.2,
          h: 5.5,
          fill: { color: isPreferred ? 'E8F5E9' : 'F5F5F5' },
          line: { color: isPreferred ? '4CAF50' : 'E0E0E0', width: isPreferred ? 2 : 1 },
        });

        // Tier label
        itemSlide.addText(`OPTION ${String(index + 1).padStart(2, '0')} - ${tierLabels[tier].toUpperCase()}`, {
          x,
          y: startY + 0.1,
          w: colWidth - 0.2,
          h: 0.3,
          fontSize: 10,
          fontFace: 'Arial',
          bold: true,
          color: tierColors[tier].replace('#', ''),
          align: 'center',
        });

        // Target price
        if (targetPrice) {
          itemSlide.addText(`Target: ${currencySymbol}${targetPrice.toLocaleString()}`, {
            x,
            y: startY + 0.4,
            w: colWidth - 0.2,
            h: 0.25,
            fontSize: 9,
            fontFace: 'Arial',
            color: '999999',
            align: 'center',
          });
        }

        // Product image placeholder or actual image
        if (option?.image_url) {
          // Add image if available
          try {
            itemSlide.addImage({
              path: option.image_url,
              x: x + 0.3,
              y: startY + 0.7,
              w: colWidth - 0.8,
              h: colWidth - 0.8,
            });
          } catch {
            // Fallback to placeholder if image fails
            itemSlide.addShape(pptx.ShapeType.rect, {
              x: x + 0.3,
              y: startY + 0.7,
              w: colWidth - 0.8,
              h: colWidth - 0.8,
              fill: { color: 'EEEEEE' },
              line: { color: 'DDDDDD' },
            });
            itemSlide.addText('No Image', {
              x: x + 0.3,
              y: startY + 0.7 + (colWidth - 0.8) / 2 - 0.15,
              w: colWidth - 0.8,
              h: 0.3,
              fontSize: 10,
              fontFace: 'Arial',
              color: '999999',
              align: 'center',
            });
          }
        } else {
          // Placeholder
          itemSlide.addShape(pptx.ShapeType.rect, {
            x: x + 0.3,
            y: startY + 0.7,
            w: colWidth - 0.8,
            h: colWidth - 0.8,
            fill: { color: 'EEEEEE' },
            line: { color: 'DDDDDD' },
          });
          itemSlide.addText('No Image', {
            x: x + 0.3,
            y: startY + 0.7 + (colWidth - 0.8) / 2 - 0.15,
            w: colWidth - 0.8,
            h: 0.3,
            fontSize: 10,
            fontFace: 'Arial',
            color: '999999',
            align: 'center',
          });
        }

        // Product details
        const detailsY = startY + 0.7 + colWidth - 0.8 + 0.2;

        itemSlide.addText(option?.product_name || 'Not specified', {
          x: x + 0.1,
          y: detailsY,
          w: colWidth - 0.4,
          h: 0.35,
          fontSize: 11,
          fontFace: 'Arial',
          bold: true,
          color: '333333',
        });

        if (option?.manufacturer || option?.range_name) {
          itemSlide.addText(
            [option.manufacturer, option.range_name].filter(Boolean).join(' - '),
            {
              x: x + 0.1,
              y: detailsY + 0.35,
              w: colWidth - 0.4,
              h: 0.25,
              fontSize: 9,
              fontFace: 'Arial',
              color: '666666',
            }
          );
        }

        if (option?.unit_price) {
          itemSlide.addText(`${currencySymbol}${option.unit_price.toLocaleString()}`, {
            x: x + 0.1,
            y: detailsY + 0.65,
            w: colWidth - 0.4,
            h: 0.3,
            fontSize: 14,
            fontFace: 'Arial',
            bold: true,
            color: '0D5C4B',
          });

          // Price variance
          if (targetPrice) {
            const variance = option.unit_price - targetPrice;
            if (variance !== 0) {
              itemSlide.addText(
                `${variance > 0 ? '+' : ''}${currencySymbol}${Math.abs(variance).toLocaleString()} vs target`,
                {
                  x: x + 0.1,
                  y: detailsY + 0.95,
                  w: colWidth - 0.4,
                  h: 0.2,
                  fontSize: 8,
                  fontFace: 'Arial',
                  color: variance > 0 ? 'D32F2F' : '388E3C',
                }
              );
            }
          }
        }

        // Preferred badge
        if (isPreferred) {
          itemSlide.addText('✓ PREFERRED', {
            x: x + 0.1,
            y: startY + 5.2,
            w: colWidth - 0.4,
            h: 0.25,
            fontSize: 10,
            fontFace: 'Arial',
            bold: true,
            color: '4CAF50',
            align: 'center',
          });
        }
      });
    }
  }

  // Summary slide
  const summarySlide = pptx.addSlide();
  summarySlide.addText('Summary', {
    x: 0.5,
    y: 0.3,
    w: 12.33,
    h: 0.6,
    fontSize: 28,
    fontFace: 'Arial',
    bold: true,
    color: '0D5C4B',
  });

  // Calculate totals
  const preferredItems = items.filter(item => item.preferredTier);
  const totalItems = items.length;
  const totalSelected = preferredItems.length;

  let totalValue = 0;
  preferredItems.forEach(item => {
    const preferred = item.options[item.preferredTier!];
    if (preferred?.unit_price) {
      totalValue += preferred.unit_price * item.quantity;
    }
  });

  const summaryData = [
    ['Total Items', totalItems.toString()],
    ['Items with Preferred Selection', totalSelected.toString()],
    ['Completion', `${Math.round((totalSelected / totalItems) * 100)}%`],
    ['Total Value (Preferred)', `${currencySymbol}${totalValue.toLocaleString()}`],
  ];

  summaryData.forEach((row, index) => {
    summarySlide.addText(row[0], {
      x: 2,
      y: 1.5 + index * 0.6,
      w: 5,
      h: 0.5,
      fontSize: 14,
      fontFace: 'Arial',
      color: '666666',
    });
    summarySlide.addText(row[1], {
      x: 7,
      y: 1.5 + index * 0.6,
      w: 4,
      h: 0.5,
      fontSize: 14,
      fontFace: 'Arial',
      bold: true,
      color: '333333',
    });
  });

  // Download
  const fileName = `${boardName.replace(/[^a-zA-Z0-9]/g, '_')}_Options.pptx`;
  await pptx.writeFile({ fileName });
}

export default exportOptionsToPresentation;
