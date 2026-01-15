import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET() {
  try {
    const supabase = await createClient();

    // Try to get the Supabase server time as a basic health check
    const { data: timeData, error: timeError } = await supabase
      .rpc('now')
      .single();

    const connectionResult = {
      success: !timeError,
      message: timeError ? `Database error: ${timeError.message}` : 'Connected to Supabase successfully'
    };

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
