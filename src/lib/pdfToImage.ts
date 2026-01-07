'use client';

import * as pdfjsLib from 'pdfjs-dist';

// Set worker source - use local copy for reliability
if (typeof window !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
}

export interface PdfToImageResult {
  imageBase64: string;
  mediaType: 'image/png' | 'image/jpeg';
  width: number;
  height: number;
  pageCount: number;
}

export interface ConvertPdfOptions {
  pageNumber?: number;
  scale?: number;
  maxSizeBytes?: number; // Max output size in bytes (default 4MB)
  compressionQuality?: number; // JPEG quality 0-1 (default 0.85)
}

/**
 * Convert a PDF page to a base64 PNG image (client-side)
 * @param pdfSource - URL or base64 data of the PDF
 * @param options - Conversion options
 * @returns Promise with image data
 */
export async function convertPdfToImage(
  pdfSource: string,
  options: ConvertPdfOptions = {}
): Promise<PdfToImageResult> {
  const {
    pageNumber = 1,
    scale = 1.5, // Lower default scale to reduce file size
    maxSizeBytes = 4 * 1024 * 1024, // 4MB default max
    compressionQuality = 0.85
  } = options;

  // Determine if source is URL or base64 and get PDF data
  let pdfData: Uint8Array;

  if (pdfSource.startsWith('data:')) {
    // Base64 data URL
    const base64 = pdfSource.split(',')[1];
    pdfData = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
  } else if (pdfSource.startsWith('http') || pdfSource.startsWith('/')) {
    // URL - fetch it first
    const response = await fetch(pdfSource);
    if (!response.ok) {
      throw new Error(`Failed to fetch PDF: ${response.status}`);
    }
    const arrayBuffer = await response.arrayBuffer();
    pdfData = new Uint8Array(arrayBuffer);
  } else {
    // Assume raw base64
    pdfData = Uint8Array.from(atob(pdfSource), c => c.charCodeAt(0));
  }

  // Load the PDF document
  const loadingTask = pdfjsLib.getDocument({ data: pdfData });
  const pdf = await loadingTask.promise;
  const pageCount = pdf.numPages;

  // Validate page number
  if (pageNumber < 1 || pageNumber > pageCount) {
    throw new Error(`Invalid page number ${pageNumber}. PDF has ${pageCount} pages.`);
  }

  // Get the specified page
  const page = await pdf.getPage(pageNumber);

  // Get viewport at the specified scale
  const viewport = page.getViewport({ scale });

  // Create canvas element (browser native)
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');

  if (!context) {
    throw new Error('Could not get canvas 2d context');
  }

  canvas.width = viewport.width;
  canvas.height = viewport.height;

  // Render PDF page to canvas
  await page.render({
    canvasContext: context,
    viewport: viewport,
  }).promise;

  // Convert canvas to base64 with size optimization
  let imageBase64: string;
  let mediaType: 'image/png' | 'image/jpeg' = 'image/png';

  // Try PNG first
  const pngDataUrl = canvas.toDataURL('image/png');
  const pngBase64 = pngDataUrl.split(',')[1];
  const pngSizeBytes = Math.ceil(pngBase64.length * 0.75); // Base64 is ~33% larger

  if (pngSizeBytes <= maxSizeBytes) {
    // PNG is small enough
    imageBase64 = pngBase64;
    console.log(`PDF converted to PNG: ${pngSizeBytes} bytes`);
  } else {
    // PNG too large, try JPEG with compression
    const jpegDataUrl = canvas.toDataURL('image/jpeg', compressionQuality);
    const jpegBase64 = jpegDataUrl.split(',')[1];
    const jpegSizeBytes = Math.ceil(jpegBase64.length * 0.75);

    if (jpegSizeBytes <= maxSizeBytes) {
      imageBase64 = jpegBase64;
      mediaType = 'image/jpeg';
      console.log(`PDF converted to JPEG (${compressionQuality}): ${jpegSizeBytes} bytes`);
    } else {
      // Still too large, try lower quality JPEG
      const lowQualityDataUrl = canvas.toDataURL('image/jpeg', 0.6);
      const lowQualityBase64 = lowQualityDataUrl.split(',')[1];
      const lowQualitySizeBytes = Math.ceil(lowQualityBase64.length * 0.75);

      imageBase64 = lowQualityBase64;
      mediaType = 'image/jpeg';
      console.log(`PDF converted to JPEG (0.6): ${lowQualitySizeBytes} bytes`);

      if (lowQualitySizeBytes > maxSizeBytes) {
        console.warn(`Warning: Image still exceeds max size (${lowQualitySizeBytes} > ${maxSizeBytes}). Consider using tiled analysis.`);
      }
    }
  }

  // Clean up
  canvas.remove();

  return {
    imageBase64,
    mediaType,
    width: Math.round(viewport.width),
    height: Math.round(viewport.height),
    pageCount,
  };
}

/**
 * Convert all pages of a PDF to images
 */
export async function convertAllPdfPages(
  pdfSource: string,
  scale: number = 2.0
): Promise<PdfToImageResult[]> {
  const firstPage = await convertPdfToImage(pdfSource, { pageNumber: 1, scale });
  const { pageCount } = firstPage;

  const results: PdfToImageResult[] = [firstPage];

  for (let i = 2; i <= pageCount; i++) {
    const pageResult = await convertPdfToImage(pdfSource, { pageNumber: i, scale });
    results.push(pageResult);
  }

  return results;
}

/**
 * Get PDF page count without rendering
 */
export async function getPdfPageCount(pdfSource: string): Promise<number> {
  let pdfData: Uint8Array;

  if (pdfSource.startsWith('data:')) {
    const base64 = pdfSource.split(',')[1];
    pdfData = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
  } else if (pdfSource.startsWith('http') || pdfSource.startsWith('/')) {
    const response = await fetch(pdfSource);
    const arrayBuffer = await response.arrayBuffer();
    pdfData = new Uint8Array(arrayBuffer);
  } else {
    pdfData = Uint8Array.from(atob(pdfSource), c => c.charCodeAt(0));
  }

  const loadingTask = pdfjsLib.getDocument({ data: pdfData });
  const pdf = await loadingTask.promise;

  return pdf.numPages;
}
