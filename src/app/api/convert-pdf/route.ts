import { NextRequest, NextResponse } from 'next/server';
import { createCanvas } from 'canvas';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

export const maxDuration = 60; // 1 minute timeout

export interface ConvertPdfRequest {
  pdfUrl?: string;
  pdfBase64?: string;
  pageNumber?: number;
  scale?: number;
}

export interface ConvertPdfResponse {
  success: boolean;
  imageBase64?: string;
  width?: number;
  height?: number;
  pageCount?: number;
  error?: string;
}

// Load PDF and render to canvas
async function renderPdfToImage(
  pdfData: Uint8Array,
  pageNumber: number,
  scale: number
): Promise<{ imageBase64: string; width: number; height: number; pageCount: number }> {
  // Dynamic import to get fresh module
  const pdfjsLib = await import('pdfjs-dist');

  // Set worker source to the actual worker file using file:// protocol
  const workerPath = join(process.cwd(), 'node_modules/pdfjs-dist/build/pdf.worker.mjs');
  pdfjsLib.GlobalWorkerOptions.workerSrc = `file://${workerPath}`;

  console.log('Worker path set to:', pdfjsLib.GlobalWorkerOptions.workerSrc);

  // Load the PDF document
  const loadingTask = pdfjsLib.getDocument({
    data: pdfData,
    useSystemFonts: true,
    disableAutoFetch: true,
    disableStream: true,
  });

  const pdf = await loadingTask.promise;
  const pageCount = pdf.numPages;

  console.log('PDF loaded, pages:', pageCount);

  // Get the page
  const page = await pdf.getPage(pageNumber);
  const viewport = page.getViewport({ scale });

  console.log('Page viewport:', viewport.width, 'x', viewport.height);

  // Create canvas using node-canvas
  const canvas = createCanvas(viewport.width, viewport.height);
  const context = canvas.getContext('2d');

  // Render PDF page to canvas
  const renderContext = {
    canvasContext: context as unknown as CanvasRenderingContext2D,
    viewport: viewport,
    canvas: canvas as unknown as HTMLCanvasElement,
  };

  await page.render(renderContext).promise;

  // Convert canvas to PNG base64
  const dataUrl = canvas.toDataURL('image/png');
  const imageBase64 = dataUrl.split(',')[1];

  return {
    imageBase64,
    width: Math.round(viewport.width),
    height: Math.round(viewport.height),
    pageCount,
  };
}

export async function POST(request: NextRequest): Promise<NextResponse<ConvertPdfResponse>> {
  try {
    const body: ConvertPdfRequest = await request.json();
    const { pdfUrl, pdfBase64, pageNumber = 1, scale = 2.0 } = body;

    if (!pdfUrl && !pdfBase64) {
      return NextResponse.json(
        { success: false, error: 'Either pdfUrl or pdfBase64 is required' },
        { status: 400 }
      );
    }

    console.log('=== PDF to Image Conversion ===');
    console.log('Page:', pageNumber);
    console.log('Scale:', scale);

    // Get PDF data
    let pdfData: Uint8Array;

    if (pdfBase64) {
      // Decode base64
      const cleanBase64 = pdfBase64.startsWith('data:')
        ? pdfBase64.split(',')[1]
        : pdfBase64;
      pdfData = Uint8Array.from(Buffer.from(cleanBase64, 'base64'));
      console.log('Using base64 input, size:', pdfData.length, 'bytes');
    } else if (pdfUrl) {
      // Fetch from URL
      console.log('Fetching PDF from URL:', pdfUrl.substring(0, 100) + '...');
      const response = await fetch(pdfUrl);

      if (!response.ok) {
        throw new Error(`Failed to fetch PDF: ${response.status} ${response.statusText}`);
      }

      const arrayBuffer = await response.arrayBuffer();
      pdfData = new Uint8Array(arrayBuffer);
      console.log('Fetched PDF, size:', pdfData.length, 'bytes');
    } else {
      throw new Error('No PDF source provided');
    }

    // Validate page number early
    if (pageNumber < 1) {
      return NextResponse.json(
        { success: false, error: 'Page number must be at least 1' },
        { status: 400 }
      );
    }

    // Render PDF to image
    const result = await renderPdfToImage(pdfData, pageNumber, scale);

    console.log('Rendered image, base64 length:', result.imageBase64.length);

    return NextResponse.json({
      success: true,
      imageBase64: result.imageBase64,
      width: result.width,
      height: result.height,
      pageCount: result.pageCount,
    });
  } catch (error) {
    console.error('PDF conversion error:', error);

    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';

    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: 500 }
    );
  }
}
