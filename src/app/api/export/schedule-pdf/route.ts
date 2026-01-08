import { NextResponse } from 'next/server';
import puppeteer from 'puppeteer';
import { generateScheduleHTML, type SchedulePDFData } from '@/templates/schedulePDF';
import * as fs from 'fs';
import * as path from 'path';

// Read logo file and convert to base64
function getLogoBase64(): string {
  try {
    const logoPath = path.join(process.cwd(), 'public', 'tfp-logo.png');
    const logoBuffer = fs.readFileSync(logoPath);
    return logoBuffer.toString('base64');
  } catch (error) {
    console.warn('Could not load logo:', error);
    return '';
  }
}

export async function POST(request: Request) {
  let browser = null;

  try {
    const requestData = await request.json();

    // Add logo to data
    const data: SchedulePDFData = {
      ...requestData,
      logoBase64: getLogoBase64(),
    };

    // Generate HTML
    const html = generateScheduleHTML(data);

    // Launch Puppeteer
    browser = await puppeteer.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
      ],
    });

    const page = await browser.newPage();

    // Set content and wait for everything to load
    await page.setContent(html, {
      waitUntil: ['load', 'networkidle0'],
      timeout: 30000,
    });

    // Generate PDF
    const pdfBuffer = await page.pdf({
      format: 'A3',
      landscape: true,
      printBackground: true,
      margin: {
        top: '15mm',
        bottom: '20mm',
        left: '15mm',
        right: '15mm',
      },
      displayHeaderFooter: true,
      footerTemplate: `
        <div style="width: 100%; font-size: 9px; text-align: center; color: #999; padding: 0 15mm;">
          <span style="float: left;">The Furniture Practice</span>
          <span style="float: right;">Page <span class="pageNumber"></span> of <span class="totalPages"></span></span>
        </div>
      `,
      headerTemplate: '<div></div>',
    });

    await browser.close();
    browser = null;

    // Create filename
    const projectNameClean = (data.projectName || 'Schedule').replace(/[^a-zA-Z0-9]/g, '_');
    const dateStr = new Date().toISOString().split('T')[0];
    const filename = `${projectNameClean}_Schedule_${dateStr}.pdf`;

    // Convert Uint8Array to Buffer for NextResponse
    const buffer = Buffer.from(pdfBuffer);

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': buffer.length.toString(),
      },
    });
  } catch (error) {
    console.error('Error generating schedule PDF:', error);

    if (browser) {
      await browser.close();
    }

    return NextResponse.json(
      { error: 'Failed to generate PDF', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
