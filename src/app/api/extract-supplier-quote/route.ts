import { NextRequest, NextResponse } from 'next/server';
import { analyzeImage } from '@/lib/claude';
import {
  SUPPLIER_QUOTE_PROMPT,
  MULTI_PAGE_CONTINUATION_PROMPT,
  SupplierQuoteResult,
  ExtractedProduct,
  validateExtractedProducts,
} from '@/config/productCapturePrompts';

export const maxDuration = 120; // 2 minutes for multi-page PDFs

export async function POST(request: NextRequest) {
  try {
    // Check for API key
    if (!process.env.ANTHROPIC_API_KEY) {
      console.error('ANTHROPIC_API_KEY not configured');
      return NextResponse.json(
        { success: false, error: 'Anthropic API key not configured.' },
        { status: 500 }
      );
    }

    const body = await request.json();
    const { images, mediaType } = body;

    // Validate input - accept array of images for multi-page PDFs
    if (!images || !Array.isArray(images) || images.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Missing images array' },
        { status: 400 }
      );
    }

    console.log('=== Supplier Quote Extraction API ===');
    console.log('Number of pages:', images.length);
    console.log('Media type:', mediaType || 'image/png');

    let allLineItems: ExtractedProduct[] = [];
    let quoteInfo: SupplierQuoteResult['quote_info'] = {};
    let overallConfidence: 'high' | 'medium' | 'low' = 'high';
    const allNotes: string[] = [];

    // Process each page
    for (let i = 0; i < images.length; i++) {
      const imageBase64 = images[i];
      const isFirstPage = i === 0;

      console.log(`Processing page ${i + 1}/${images.length}...`);
      console.log(`Page ${i + 1} size:`, Math.round(imageBase64.length / 1024), 'KB');

      // Use full prompt for first page, continuation prompt for subsequent pages
      const prompt = isFirstPage ? SUPPLIER_QUOTE_PROMPT : MULTI_PAGE_CONTINUATION_PROMPT;

      const response = await analyzeImage(
        imageBase64,
        mediaType || 'image/png',
        prompt
      );

      // Extract text content
      const textContent = response.content.find((c) => c.type === 'text');
      if (!textContent || textContent.type !== 'text') {
        console.error(`Page ${i + 1}: No response from Claude`);
        continue;
      }

      // Parse JSON response
      let jsonText = textContent.text.trim();

      if (jsonText.includes('```json')) {
        const match = jsonText.match(/```json\s*([\s\S]*?)\s*```/);
        if (match) jsonText = match[1];
      } else if (jsonText.includes('```')) {
        const match = jsonText.match(/```\s*([\s\S]*?)\s*```/);
        if (match) jsonText = match[1];
      }

      try {
        const pageResult = JSON.parse(jsonText);

        // Extract quote info from first page
        if (isFirstPage && pageResult.quote_info) {
          quoteInfo = pageResult.quote_info;
        }

        // Collect line items from all pages
        if (pageResult.line_items && Array.isArray(pageResult.line_items)) {
          allLineItems = [...allLineItems, ...pageResult.line_items];
        }

        // Track confidence
        if (pageResult.confidence) {
          const confidenceOrder = { high: 3, medium: 2, low: 1 };
          if (confidenceOrder[pageResult.confidence as keyof typeof confidenceOrder] < confidenceOrder[overallConfidence]) {
            overallConfidence = pageResult.confidence;
          }
        }

        // Collect notes
        if (pageResult.notes) {
          allNotes.push(`Page ${i + 1}: ${pageResult.notes}`);
        }

        console.log(`Page ${i + 1}: Extracted ${pageResult.line_items?.length || 0} items`);
      } catch (parseError) {
        console.error(`Page ${i + 1}: Failed to parse response`, parseError);
        allNotes.push(`Page ${i + 1}: Failed to parse response`);
      }

      // Small delay between API calls to avoid rate limiting
      if (i < images.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
    }

    // Validate and deduplicate line items
    const validatedItems = validateExtractedProducts({ products: allLineItems, confidence: overallConfidence });

    // Deduplicate by product_code if same code appears multiple times
    const itemMap = new Map<string, ExtractedProduct>();
    for (const item of validatedItems) {
      const key = item.product_code || item.description || JSON.stringify(item);
      if (!itemMap.has(key)) {
        itemMap.set(key, item);
      }
    }
    const deduplicatedItems = Array.from(itemMap.values());

    console.log('=== Extraction Complete ===');
    console.log(`Total line items: ${deduplicatedItems.length}`);
    console.log('Quote reference:', quoteInfo.quote_reference || 'N/A');
    console.log('Vendor:', quoteInfo.vendor_name || 'N/A');
    console.log('Confidence:', overallConfidence);

    return NextResponse.json({
      success: true,
      quote_info: quoteInfo,
      line_items: deduplicatedItems,
      confidence: overallConfidence,
      notes: allNotes.length > 0 ? allNotes.join('; ') : undefined,
      page_count: images.length,
    });
  } catch (error) {
    console.error('Supplier quote extraction error:', error);

    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';

    if (errorMessage.includes('API key')) {
      return NextResponse.json(
        { success: false, error: 'Invalid or missing Anthropic API key' },
        { status: 401 }
      );
    }

    if (errorMessage.includes('rate limit')) {
      return NextResponse.json(
        { success: false, error: 'Rate limit exceeded. Please try again later.' },
        { status: 429 }
      );
    }

    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: 500 }
    );
  }
}
