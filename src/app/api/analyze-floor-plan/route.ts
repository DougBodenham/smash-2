import { NextRequest, NextResponse } from 'next/server';
import { analyzeFloorPlan, analyzeFloorPlanSimple } from '@/lib/floorPlanAnalyzer';

export const maxDuration = 300; // 5 minutes for large floor plans

export async function POST(request: NextRequest) {
  try {
    // Check for API key
    if (!process.env.ANTHROPIC_API_KEY) {
      console.error('ANTHROPIC_API_KEY not configured');
      return NextResponse.json(
        { success: false, error: 'Anthropic API key not configured. Please add ANTHROPIC_API_KEY to your .env.local file.' },
        { status: 500 }
      );
    }

    const body = await request.json();
    const { imageBase64, mediaType, gridSize, simple } = body;

    // Validate input
    if (!imageBase64) {
      return NextResponse.json(
        { success: false, error: 'Missing imageBase64' },
        { status: 400 }
      );
    }

    console.log('=== Floor Plan Analysis API ===');
    console.log('Media type:', mediaType || 'image/png');
    console.log('Grid size:', gridSize || 4);
    console.log('Simple mode:', simple || false);
    console.log('Image size:', Math.round(imageBase64.length / 1024), 'KB');

    let results;

    if (simple) {
      // Simple analysis without tiling (for smaller images)
      results = await analyzeFloorPlanSimple(imageBase64, mediaType || 'image/png');
    } else {
      // Full tiled analysis
      results = await analyzeFloorPlan(imageBase64, {
        gridSize: gridSize || 4,
        overlapPercent: 0.1,
        deduplicationFactor: 0.92,
      });
    }

    return NextResponse.json({
      success: true,
      results,
    });
  } catch (error) {
    console.error('Floor plan analysis error:', error);

    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';

    // Check for specific error types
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
