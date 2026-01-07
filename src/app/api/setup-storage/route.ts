import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function POST() {
  try {
    // Check if bucket already exists
    const { data: buckets, error: listError } = await supabase.storage.listBuckets();

    if (listError) {
      console.error('Error listing buckets:', listError);
      return NextResponse.json(
        { success: false, error: `Failed to list buckets: ${listError.message}` },
        { status: 500 }
      );
    }

    const bucketExists = buckets?.some((b) => b.name === 'floor-plans');

    if (bucketExists) {
      return NextResponse.json({
        success: true,
        message: 'Bucket "floor-plans" already exists',
        created: false,
      });
    }

    // Create floor-plans bucket
    const { data, error } = await supabase.storage.createBucket('floor-plans', {
      public: false,
      fileSizeLimit: 52428800, // 50MB limit
      allowedMimeTypes: [
        'application/pdf',
        'image/png',
        'image/jpeg',
        'image/webp',
        // DWG files
        'application/acad',
        'application/x-acad',
        'application/autocad_dwg',
        'image/vnd.dwg',
        'application/dwg',
        'application/x-dwg',
      ],
    });

    if (error) {
      console.error('Error creating bucket:', error);
      return NextResponse.json(
        { success: false, error: `Failed to create bucket: ${error.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Bucket "floor-plans" created successfully',
      created: true,
      data,
    });
  } catch (error) {
    console.error('Setup storage error:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    // Check if bucket exists and get info
    const { data: buckets, error } = await supabase.storage.listBuckets();

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 500 }
      );
    }

    const floorPlansBucket = buckets?.find((b) => b.name === 'floor-plans');

    return NextResponse.json({
      success: true,
      exists: !!floorPlansBucket,
      bucket: floorPlansBucket || null,
      allBuckets: buckets?.map((b) => b.name) || [],
    });
  } catch (error) {
    console.error('Check storage error:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
