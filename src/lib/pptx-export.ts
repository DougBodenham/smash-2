import PptxGenJS from 'pptxgenjs';

// Types for the export data
export interface ProductOptionExport {
  tier: 'bronze' | 'silver' | 'gold';
  productName: string;
  manufacturer: string;
  price: number;
  imageUrl: string | null;
  description?: string;
}

export interface ItemExport {
  category: string;
  code: string;
  budgetPrice: number;
  quantity: number;
  criteria?: string[];
  options: ProductOptionExport[];
}

export interface SectionExport {
  name: string;
  items: ItemExport[];
}

export interface ExportData {
  projectName: string;
  clientName: string;
  meetingTitle?: string;
  consultantName: string;
  consultantRole: string;
  consultantEmail: string;
  consultantPhone: string;
  sections: SectionExport[];
}

// TFP brand colors
const TFP_GREEN = '285742';
const TFP_DARK = '100c08';

// Helper to format date as DD.MM.YY
function formatDate(date: Date): string {
  const day = date.getDate().toString().padStart(2, '0');
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const year = date.getFullYear().toString().slice(-2);
  return `${day}.${month}.${year}`;
}

// Helper to format price
function formatPrice(price: number): string {
  return `£${price.toLocaleString('en-GB', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

// Fetch image and convert to base64
async function fetchImageAsBase64(url: string): Promise<string | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;

    const buffer = await response.arrayBuffer();
    const base64 = Buffer.from(buffer).toString('base64');

    // Determine image type from URL or content-type
    const contentType = response.headers.get('content-type') || '';
    let imageType = 'png';
    if (contentType.includes('jpeg') || contentType.includes('jpg') || url.includes('.jpg') || url.includes('.jpeg')) {
      imageType = 'jpeg';
    } else if (contentType.includes('gif') || url.includes('.gif')) {
      imageType = 'gif';
    }

    return `data:image/${imageType};base64,${base64}`;
  } catch (error) {
    console.error('Failed to fetch image:', url, error);
    return null;
  }
}

// Generate the PowerPoint presentation
export async function generateOptionsPptx(data: ExportData): Promise<Buffer> {
  const pptx = new PptxGenJS();

  // Set presentation properties
  pptx.author = 'TFP';
  pptx.title = `${data.projectName} - Product Options`;
  pptx.subject = 'Furniture Lookbook';
  pptx.company = 'The Furniture Practice';

  // Use extra-wide layout (16:9)
  pptx.defineLayout({ name: 'EXTRA_WIDE', width: 13.33, height: 7.5 });
  pptx.layout = 'EXTRA_WIDE';

  const formattedDate = formatDate(new Date());
  const footerText = `'${data.clientName}' '${data.projectName}', 'Options Review' — '${formattedDate}'`;

  // ========================================
  // SLIDE 0: Cover
  // ========================================
  const coverSlide = pptx.addSlide();
  coverSlide.background = { color: TFP_GREEN };

  // Project name (large, top)
  coverSlide.addText(data.projectName.toUpperCase(), {
    x: 0.5,
    y: 1.5,
    w: 12,
    h: 1.2,
    fontSize: 48,
    fontFace: 'Dia Bold',
    color: 'FFFFFF',
    bold: true,
  });

  // "FURNITURE LOOKBOOK"
  coverSlide.addText('FURNITURE LOOKBOOK', {
    x: 0.5,
    y: 2.8,
    w: 12,
    h: 0.8,
    fontSize: 32,
    fontFace: 'Dia Regular',
    color: 'FFFFFF',
  });

  // Meeting title or "Product Options"
  coverSlide.addText(data.meetingTitle || 'Product Options', {
    x: 0.5,
    y: 3.8,
    w: 12,
    h: 0.6,
    fontSize: 24,
    fontFace: 'Dia Regular',
    color: 'FFFFFF',
  });

  // Prepared for + date
  coverSlide.addText(`Prepared for: ${data.clientName}\n${formattedDate}`, {
    x: 0.5,
    y: 5.5,
    w: 12,
    h: 1,
    fontSize: 16,
    fontFace: 'Dia Regular',
    color: 'FFFFFF',
  });

  // ========================================
  // SLIDE 1: Purpose (static content)
  // ========================================
  const purposeSlide = pptx.addSlide();
  purposeSlide.background = { color: 'FFFFFF' };

  purposeSlide.addText('Purpose', {
    x: 0.5,
    y: 0.5,
    w: 12,
    h: 0.8,
    fontSize: 36,
    fontFace: 'Dia Bold',
    color: TFP_DARK,
    bold: true,
  });

  purposeSlide.addText(
    'This document presents the furniture options selected for your project.\n\n' +
    'Each section outlines the budget parameters, quantity requirements, and ' +
    'three product options at different price points (Bronze, Silver, Gold).\n\n' +
    'Our recommendations consider your project criteria, aesthetic preferences, ' +
    'and budget constraints.',
    {
      x: 0.5,
      y: 1.5,
      w: 12,
      h: 3,
      fontSize: 16,
      fontFace: 'Dia Regular',
      color: TFP_DARK,
      valign: 'top',
    }
  );

  // Footer
  purposeSlide.addText(footerText, {
    x: 0.5,
    y: 6.8,
    w: 12,
    h: 0.4,
    fontSize: 10,
    fontFace: 'Dia Regular',
    color: '666666',
  });

  // ========================================
  // SLIDE 2: Contents
  // ========================================
  const contentsSlide = pptx.addSlide();
  contentsSlide.background = { color: 'FFFFFF' };

  contentsSlide.addText('Contents', {
    x: 0.5,
    y: 0.5,
    w: 12,
    h: 0.8,
    fontSize: 36,
    fontFace: 'Dia Bold',
    color: TFP_DARK,
    bold: true,
  });

  // Generate numbered list from sections
  const contentsList = data.sections
    .map((section, idx) => `${idx + 1}.0  ${section.name}`)
    .join('\n');

  contentsSlide.addText(contentsList, {
    x: 0.5,
    y: 1.5,
    w: 12,
    h: 4,
    fontSize: 18,
    fontFace: 'Dia Regular',
    color: TFP_DARK,
    valign: 'top',
    lineSpacing: 32,
  });

  // Footer
  contentsSlide.addText(footerText, {
    x: 0.5,
    y: 6.8,
    w: 12,
    h: 0.4,
    fontSize: 10,
    fontFace: 'Dia Regular',
    color: '666666',
  });

  // ========================================
  // SECTION SLIDES
  // ========================================
  for (let sectionIdx = 0; sectionIdx < data.sections.length; sectionIdx++) {
    const section = data.sections[sectionIdx];
    const sectionNumber = `${sectionIdx + 1}.0`;

    // Section Header Slide
    const sectionHeaderSlide = pptx.addSlide();
    sectionHeaderSlide.background = { color: TFP_GREEN };

    // Section number
    sectionHeaderSlide.addText(sectionNumber, {
      x: 0.5,
      y: 0.5,
      w: 2,
      h: 0.8,
      fontSize: 48,
      fontFace: 'Dia Bold',
      color: 'FFFFFF',
      bold: true,
    });

    // Section name
    sectionHeaderSlide.addText(section.name.toUpperCase(), {
      x: 0.5,
      y: 1.5,
      w: 12,
      h: 1,
      fontSize: 36,
      fontFace: 'Dia Bold',
      color: 'FFFFFF',
      bold: true,
    });

    // List of item categories in this section
    const categories = [...new Set(section.items.map(item => item.category))];
    const categoriesList = categories.join('\n');

    sectionHeaderSlide.addText(categoriesList, {
      x: 0.5,
      y: 3,
      w: 12,
      h: 3,
      fontSize: 18,
      fontFace: 'Dia Regular',
      color: 'FFFFFF',
      valign: 'top',
      lineSpacing: 28,
    });

    // Footer
    sectionHeaderSlide.addText(footerText, {
      x: 0.5,
      y: 6.8,
      w: 12,
      h: 0.4,
      fontSize: 10,
      fontFace: 'Dia Regular',
      color: 'FFFFFF',
      transparency: 50,
    });

    // Product Options Slides for each item
    for (const item of section.items) {
      const optionsSlide = pptx.addSlide();
      optionsSlide.background = { color: 'FFFFFF' };

      // Header: Category (Code) + Section info
      optionsSlide.addText(
        `${item.category} (${item.code})\n${sectionNumber}  ${section.name}`,
        {
          x: 0.5,
          y: 0.3,
          w: 12,
          h: 0.8,
          fontSize: 14,
          fontFace: 'Dia Bold',
          color: TFP_DARK,
          bold: true,
        }
      );

      // Budget/Qty/Criteria box
      const criteriaText = item.criteria?.length ? `\nCriteria: ${item.criteria.join(', ')}` : '';
      optionsSlide.addShape('rect', {
        x: 0.5,
        y: 1.2,
        w: 3,
        h: 1.2,
        fill: { color: 'F5F5F5' },
        line: { color: 'DDDDDD', width: 1 },
      });
      optionsSlide.addText(
        `Budget: ${formatPrice(item.budgetPrice)}\nQty: ${item.quantity}${criteriaText}`,
        {
          x: 0.6,
          y: 1.3,
          w: 2.8,
          h: 1,
          fontSize: 12,
          fontFace: 'Dia Regular',
          color: TFP_DARK,
          valign: 'top',
        }
      );

      // Three product options (Bronze, Silver, Gold)
      const tierColors = {
        bronze: { bg: 'FEF3E2', border: 'D97706', label: 'BRONZE' },
        silver: { bg: 'F3F4F6', border: '6B7280', label: 'SILVER' },
        gold: { bg: 'FEF9C3', border: 'CA8A04', label: 'GOLD' },
      };

      const optionWidth = 3.8;
      const optionStartX = 0.5;
      const optionGap = 0.3;
      const optionY = 2.6;
      const optionHeight = 3.8;

      for (let optIdx = 0; optIdx < 3; optIdx++) {
        const option = item.options[optIdx];
        const tier = (['bronze', 'silver', 'gold'] as const)[optIdx];
        const colors = tierColors[tier];
        const optionX = optionStartX + (optionWidth + optionGap) * optIdx;

        // Option card background
        optionsSlide.addShape('rect', {
          x: optionX,
          y: optionY,
          w: optionWidth,
          h: optionHeight,
          fill: { color: colors.bg },
          line: { color: colors.border, width: 1 },
        });

        // Tier label
        optionsSlide.addText(`OPTION ${optIdx + 1} - ${colors.label}`, {
          x: optionX + 0.1,
          y: optionY + 0.1,
          w: optionWidth - 0.2,
          h: 0.3,
          fontSize: 10,
          fontFace: 'Dia Bold',
          color: colors.border,
          bold: true,
        });

        if (option) {
          // Product image placeholder area
          const imageY = optionY + 0.5;
          const imageH = 1.8;

          if (option.imageUrl) {
            // Fetch and embed image
            const imageData = await fetchImageAsBase64(option.imageUrl);
            if (imageData) {
              optionsSlide.addImage({
                data: imageData,
                x: optionX + 0.2,
                y: imageY,
                w: optionWidth - 0.4,
                h: imageH,
                sizing: { type: 'contain', w: optionWidth - 0.4, h: imageH },
              });
            } else {
              // Placeholder for failed image
              optionsSlide.addShape('rect', {
                x: optionX + 0.2,
                y: imageY,
                w: optionWidth - 0.4,
                h: imageH,
                fill: { color: 'EEEEEE' },
              });
              optionsSlide.addText('Image not available', {
                x: optionX + 0.2,
                y: imageY + 0.7,
                w: optionWidth - 0.4,
                h: 0.4,
                fontSize: 10,
                fontFace: 'Dia Regular',
                color: '999999',
                align: 'center',
              });
            }
          } else {
            // No image placeholder
            optionsSlide.addShape('rect', {
              x: optionX + 0.2,
              y: imageY,
              w: optionWidth - 0.4,
              h: imageH,
              fill: { color: 'EEEEEE' },
            });
            optionsSlide.addText('No image', {
              x: optionX + 0.2,
              y: imageY + 0.7,
              w: optionWidth - 0.4,
              h: 0.4,
              fontSize: 10,
              fontFace: 'Dia Regular',
              color: '999999',
              align: 'center',
            });
          }

          // Product details
          const detailsY = optionY + 2.5;
          optionsSlide.addText(`${option.manufacturer} | ${option.productName}`, {
            x: optionX + 0.1,
            y: detailsY,
            w: optionWidth - 0.2,
            h: 0.5,
            fontSize: 11,
            fontFace: 'Dia Bold',
            color: TFP_DARK,
            bold: true,
            valign: 'top',
          });

          optionsSlide.addText(`Price: ${formatPrice(option.price)}`, {
            x: optionX + 0.1,
            y: detailsY + 0.5,
            w: optionWidth - 0.2,
            h: 0.3,
            fontSize: 12,
            fontFace: 'Dia Regular',
            color: TFP_DARK,
          });

          // Description if available
          if (option.description) {
            optionsSlide.addText(option.description, {
              x: optionX + 0.1,
              y: detailsY + 0.9,
              w: optionWidth - 0.2,
              h: 0.8,
              fontSize: 9,
              fontFace: 'Dia Regular',
              color: '666666',
              valign: 'top',
            });
          }
        } else {
          // Empty option placeholder
          optionsSlide.addText('No option selected', {
            x: optionX + 0.1,
            y: optionY + 1.5,
            w: optionWidth - 0.2,
            h: 0.4,
            fontSize: 12,
            fontFace: 'Dia Regular',
            color: '999999',
            align: 'center',
          });
        }
      }

      // Footer
      optionsSlide.addText(footerText, {
        x: 0.5,
        y: 6.8,
        w: 12,
        h: 0.4,
        fontSize: 10,
        fontFace: 'Dia Regular',
        color: '666666',
      });
    }
  }

  // ========================================
  // FINAL SLIDE: Contact
  // ========================================
  const contactSlide = pptx.addSlide();
  contactSlide.background = { color: TFP_GREEN };

  contactSlide.addText('Contact', {
    x: 0.5,
    y: 0.5,
    w: 12,
    h: 0.8,
    fontSize: 48,
    fontFace: 'Dia Bold',
    color: 'FFFFFF',
    bold: true,
  });

  const contactDetails = [
    data.consultantName,
    data.consultantRole,
    '',
    data.consultantEmail,
    data.consultantPhone,
    '',
    'The Furniture Practice',
    'www.furniturepractice.com',
  ].join('\n');

  contactSlide.addText(contactDetails, {
    x: 0.5,
    y: 2,
    w: 12,
    h: 4,
    fontSize: 18,
    fontFace: 'Dia Regular',
    color: 'FFFFFF',
    valign: 'top',
    lineSpacing: 28,
  });

  // Generate the PPTX as a Buffer
  const pptxData = await pptx.write({ outputType: 'nodebuffer' });
  return pptxData as Buffer;
}
