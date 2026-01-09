import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

interface UploadRequest {
  base64: string;
  quoteId: string;
  subheadingId: string;
  filename?: string;
}

export async function POST(request: Request): Promise<Response> {
  try {
    // Create Supabase client inside handler to ensure env vars are available
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const body: UploadRequest = await request.json();
    const { base64, quoteId, subheadingId, filename } = body;

    if (!base64) {
      return NextResponse.json({ error: 'No image data provided' }, { status: 400 });
    }

    if (!quoteId || !subheadingId) {
      return NextResponse.json({ error: 'Quote ID and subheading ID are required' }, { status: 400 });
    }

    // Convert base64 to buffer
    const buffer = Buffer.from(base64, 'base64');

    // Generate filename
    const ext = filename?.split('.').pop() || 'png';
    const storagePath = `context-images/${quoteId}/${subheadingId}-${Date.now()}.${ext}`;

    // Upload to Supabase Storage
    const { error: uploadError } = await supabase.storage
      .from('images')
      .upload(storagePath, buffer, {
        contentType: `image/${ext}`,
        upsert: true,
      });

    if (uploadError) {
      console.error('[upload-context-image] Upload error:', uploadError);
      return NextResponse.json({ error: 'Failed to upload image' }, { status: 500 });
    }

    // Get public URL
    const { data: urlData } = supabase.storage
      .from('images')
      .getPublicUrl(storagePath);

    return NextResponse.json({
      success: true,
      imageUrl: urlData.publicUrl,
    });
  } catch (error) {
    console.error('[upload-context-image] Error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to upload image' },
      { status: 500 }
    );
  }
}
