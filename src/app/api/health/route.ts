import { NextResponse } from 'next/server';
import { supabase, testConnection } from '@/lib/supabase';

export async function GET() {
  try {
    const connectionResult = await testConnection();

    // Also try to get the Supabase server time as a basic health check
    const { data: timeData, error: timeError } = await supabase
      .rpc('now')
      .single();

    return NextResponse.json({
      status: connectionResult.success ? 'healthy' : 'unhealthy',
      supabase: {
        connected: connectionResult.success,
        message: connectionResult.message,
        serverTime: timeError ? null : timeData,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json(
      {
        status: 'error',
        supabase: {
          connected: false,
          message: `Error: ${error}`,
        },
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
