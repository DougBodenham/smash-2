import { NextRequest, NextResponse } from 'next/server';
import { analyzeImage } from '@/lib/claude';
import {
  PRODUCT_CAPTURE_PROMPT,
  ProductCaptureResult,
  validateExtractedProducts,
} from '@/config/productCapturePrompts';

export const maxDuration = 60; // 1 minute timeout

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
    const { imageBase64, mediaType } = body;

    // Validate input
    if (!imageBase64) {
      return NextResponse.json(
        { success: false, error: 'Missing imageBase64' },
        { status: 400 }
      );
    }

    console.log('=== Product Capture API ===');
    console.log('Media type:', mediaType || 'image/png');
    console.log('Image size:', Math.round(imageBase64.length / 1024), 'KB');

    // Analyze image with Claude Vision
    const response = await analyzeImage(
      imageBase64,
      mediaType || 'image/png',
      PRODUCT_CAPTURE_PROMPT
    );

    // Extract text content from response
    const textContent = response.content.find((c) => c.type === 'text');
    if (!textContent || textContent.type !== 'text') {
      return NextResponse.json(
        { success: false, error: 'No response from Claude' },
        { status: 500 }
      );
    }

    // Parse JSON response
    let jsonText = textContent.text.trim();

    // Extract JSON from markdown code blocks if present
    if (jsonText.includes('```json')) {
      const match = jsonText.match(/```json\s*([\s\S]*?)\s*```/);
      if (match) jsonText = match[1];
    } else if (jsonText.includes('```')) {
      const match = jsonText.match(/```\s*([\s\S]*?)\s*```/);
      if (match) jsonText = match[1];
    }

    const result = JSON.parse(jsonText) as ProductCaptureResult;

    // Validate and clean extracted products
    const validatedProducts = validateExtractedProducts(result);

    console.log(`Extracted ${validatedProducts.length} products`);
    console.log('Confidence:', result.confidence);

    return NextResponse.json({
      success: true,
      products: validatedProducts,
      confidence: result.confidence,
      notes: result.notes,
    });
  } catch (error) {
    console.error('Product capture error:', error);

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

    if (errorMessage.includes('JSON')) {
      return NextResponse.json(
        { success: false, error: 'Failed to parse product data from image' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: 500 }
    );
  }
}
