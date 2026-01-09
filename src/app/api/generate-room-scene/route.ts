import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { createClient } from '@supabase/supabase-js';
import { buildScenePrompt, type GenerateSceneRequest, type GenerateSceneResponse } from '@/lib/sceneGeneratorHelpers';

export async function POST(request: Request): Promise<Response> {
  try {
    // Create Supabase client inside handler to ensure env vars are available
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const body: GenerateSceneRequest = await request.json();
    const {
      contextImageBase64,
      products,
      style,
      includeFabrics,
      quoteId,
      subheadingId,
    } = body;

    // Validate required fields
    if (!contextImageBase64) {
      return NextResponse.json<GenerateSceneResponse>({
        success: false,
        error: 'Context image is required',
      }, { status: 400 });
    }

    if (!products || products.length === 0) {
      return NextResponse.json<GenerateSceneResponse>({
        success: false,
        error: 'At least one product is required',
      }, { status: 400 });
    }

    // Check for API key
    const apiKey = process.env.GOOGLE_AI_API_KEY;
    if (!apiKey) {
      return NextResponse.json<GenerateSceneResponse>({
        success: false,
        error: 'Google AI API key not configured',
      }, { status: 500 });
    }

    // Initialize Google AI
    const ai = new GoogleGenAI({ apiKey });

    // Build the prompt
    const prompt = buildScenePrompt(products, style, includeFabrics);

    // Build content array with images
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const contents: any[] = [
      { text: prompt },
    ];

    // Add context image (floor plan) first
    contents.push({
      inlineData: {
        mimeType: 'image/png',
        data: contextImageBase64,
      },
    });

    // Add product images and fabric images
    for (const product of products) {
      if (product.productImageBase64) {
        contents.push({
          inlineData: {
            mimeType: 'image/png',
            data: product.productImageBase64,
          },
        });
      }
      if (includeFabrics && product.fabricImageBase64) {
        contents.push({
          inlineData: {
            mimeType: 'image/png',
            data: product.fabricImageBase64,
          },
        });
      }
    }

    console.log('[generate-room-scene] Generating scene with', products.length, 'products');
    console.log('[generate-room-scene] Style:', style);
    console.log('[generate-room-scene] Include fabrics:', includeFabrics);

    // Use Gemini model for image generation
    // Note: Using gemini-2.0-flash-exp which supports image generation
    const model = ai.models.generateContent({
      model: 'gemini-2.0-flash-exp',
      contents: [{ parts: contents }],
      config: {
        responseModalities: ['TEXT', 'IMAGE'],
      },
    });

    const response = await model;

    // Extract generated image and text from response
    let generatedImageBase64: string | null = null;
    let textResponse: string | null = null;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const parts = (response as any).candidates?.[0]?.content?.parts || [];
    for (const part of parts) {
      if (part.text) {
        textResponse = part.text;
      } else if (part.inlineData) {
        generatedImageBase64 = part.inlineData.data;
      }
    }

    if (generatedImageBase64) {
      console.log('[generate-room-scene] Image generated successfully');

      // Upload to Supabase Storage
      const buffer = Buffer.from(generatedImageBase64, 'base64');
      const filename = `scene-${Date.now()}.png`;
      const storagePath = `generated-scenes/${quoteId}/${filename}`;

      const { error: uploadError } = await supabase.storage
        .from('images')
        .upload(storagePath, buffer, {
          contentType: 'image/png',
          upsert: true,
        });

      if (uploadError) {
        console.error('[generate-room-scene] Upload error:', uploadError);
        // Return the base64 image directly if upload fails
        return NextResponse.json<GenerateSceneResponse>({
          success: true,
          imageUrl: `data:image/png;base64,${generatedImageBase64}`,
          textResponse: textResponse || undefined,
        });
      }

      const { data: urlData } = supabase.storage
        .from('images')
        .getPublicUrl(storagePath);

      const imageUrl = urlData.publicUrl;

      // Save to generated_scenes table
      const { data: sceneData, error: dbError } = await supabase
        .from('generated_scenes')
        .insert({
          quote_id: quoteId,
          subheading_line_item_id: subheadingId,
          generated_image_url: imageUrl,
          scene_description: textResponse,
          style: style,
          product_ids: products.map(p => p.id),
        })
        .select()
        .single();

      if (dbError) {
        console.warn('[generate-room-scene] Database save warning:', dbError);
        // Still return success with the image
      }

      return NextResponse.json<GenerateSceneResponse>({
        success: true,
        imageUrl,
        sceneId: sceneData?.id,
        textResponse: textResponse || undefined,
      });
    } else {
      console.warn('[generate-room-scene] No image in response');
      return NextResponse.json<GenerateSceneResponse>({
        success: false,
        error: 'No image generated. The AI model may not support image generation for this request.',
        textResponse: textResponse || undefined,
      });
    }
  } catch (error) {
    console.error('[generate-room-scene] Error:', error);
    return NextResponse.json<GenerateSceneResponse>({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to generate image',
    }, { status: 500 });
  }
}

// Configure for large payloads (multiple images)
export const runtime = 'nodejs';
export const maxDuration = 60; // 60 second timeout for image generation
