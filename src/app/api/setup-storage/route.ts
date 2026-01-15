import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

interface BucketConfig {
  name: string;
  public: boolean;
  fileSizeLimit: number;
  allowedMimeTypes: string[];
}

const BUCKETS: BucketConfig[] = [
  {
    name: 'floor-plans',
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
  },
  {
    name: 'product-images',
    public: true, // Public for display in quotes and PDFs
    fileSizeLimit: 10485760, // 10MB limit
    allowedMimeTypes: [
      'image/png',
      'image/jpeg',
      'image/jpg',
      'image/webp',
      'image/gif',
    ],
  },
];

export async function POST() {
  try {
    const supabase = await createClient();

    // Check existing buckets
    const { data: buckets, error: listError } = await supabase.storage.listBuckets();

    if (listError) {
      console.error('Error listing buckets:', listError);
      return NextResponse.json(
        { success: false, error: `Failed to list buckets: ${listError.message}` },
        { status: 500 }
      );
    }

    const existingBucketNames = new Set(buckets?.map((b) => b.name) || []);
    const results: { name: string; created: boolean; error?: string }[] = [];

    // Create each bucket if it doesn't exist
    for (const bucketConfig of BUCKETS) {
      if (existingBucketNames.has(bucketConfig.name)) {
        results.push({ name: bucketConfig.name, created: false });
        continue;
      }

      const { error } = await supabase.storage.createBucket(bucketConfig.name, {
        public: bucketConfig.public,
        fileSizeLimit: bucketConfig.fileSizeLimit,
        allowedMimeTypes: bucketConfig.allowedMimeTypes,
      });

      if (error) {
        console.error(`Error creating bucket "${bucketConfig.name}":`, error);
        results.push({ name: bucketConfig.name, created: false, error: error.message });
      } else {
        results.push({ name: bucketConfig.name, created: true });
      }
    }

    const anyCreated = results.some((r) => r.created);
    const anyErrors = results.some((r) => r.error);

    return NextResponse.json({
      success: !anyErrors,
      message: anyCreated
        ? `Created buckets: ${results.filter((r) => r.created).map((r) => r.name).join(', ')}`
        : 'All buckets already exist',
      results,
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
    const supabase = await createClient();

    // Check if buckets exist and get info
    const { data: buckets, error } = await supabase.storage.listBuckets();

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 500 }
      );
    }

    const existingBucketNames = new Set(buckets?.map((b) => b.name) || []);
    const bucketStatus = BUCKETS.map((config) => ({
      name: config.name,
      exists: existingBucketNames.has(config.name),
      config: {
        public: config.public,
        fileSizeLimit: config.fileSizeLimit,
      },
    }));

    return NextResponse.json({
      success: true,
      buckets: bucketStatus,
      allBuckets: buckets?.map((b) => ({ name: b.name, public: b.public })) || [],
    });
  } catch (error) {
    console.error('Check storage error:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
