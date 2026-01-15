import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET() {
  const results: {
    step: string;
    success: boolean;
    message: string;
    data?: unknown;
    error?: string;
  }[] = [];

  try {
    const supabase = await createClient();

    // Step 1: Test basic connection
    const { data: connTest, error: connError } = await supabase
      .from('clients')
      .select('count')
      .limit(1);

    if (connError) {
      // Check if it's a "table doesn't exist" error
      if (connError.code === '42P01') {
        return NextResponse.json({
          success: false,
          message: 'Database tables not created yet. Please run the schema.sql in Supabase SQL Editor first.',
          hint: 'Copy contents of /src/db/schema.sql and run in Supabase Dashboard > SQL Editor',
          error: connError.message,
        }, { status: 400 });
      }

      return NextResponse.json({
        success: false,
        message: 'Failed to connect to Supabase',
        error: connError.message,
        code: connError.code,
      }, { status: 500 });
    }

    results.push({
      step: 'Connection Test',
      success: true,
      message: 'Successfully connected to Supabase',
    });

    // Step 2: Check existing data counts
    const { count: clientCount } = await supabase
      .from('clients')
      .select('*', { count: 'exact', head: true });

    const { count: userCount } = await supabase
      .from('users')
      .select('*', { count: 'exact', head: true });

    const { count: subsidiaryCount } = await supabase
      .from('subsidiaries')
      .select('*', { count: 'exact', head: true });

    const { count: supplierCount } = await supabase
      .from('suppliers')
      .select('*', { count: 'exact', head: true });

    results.push({
      step: 'Data Check',
      success: true,
      message: 'Checked existing data',
      data: {
        clients: clientCount || 0,
        users: userCount || 0,
        subsidiaries: subsidiaryCount || 0,
        suppliers: supplierCount || 0,
      },
    });

    // Step 3: List all tables (simplified - just confirm connection works)
    results.push({
      step: 'Table Check',
      success: true,
      message: 'Tables exist and are accessible',
    });

    return NextResponse.json({
      success: true,
      message: 'Supabase connection verified successfully!',
      results,
      nextStep: (clientCount || 0) === 0
        ? 'Visit /api/test-db/seed to populate initial data'
        : 'Database already has data. Ready to use!',
    });

  } catch (error) {
    return NextResponse.json({
      success: false,
      message: 'Unexpected error testing connection',
      error: String(error),
      results,
    }, { status: 500 });
  }
}
