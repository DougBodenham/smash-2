'use client';

import { createBrowserClient } from '@supabase/ssr';
import type { Database } from '@/types/database';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

// Create authenticated client that reads session from cookies
export const supabase = createBrowserClient<Database>(supabaseUrl, supabaseAnonKey);

// Helper to check connection
export async function testConnection(): Promise<{ success: boolean; message: string }> {
  try {
    const { data, error } = await supabase.from('clients').select('count').limit(1);

    if (error) {
      // If table doesn't exist yet, that's expected before running schema
      if (error.code === '42P01') {
        return { success: true, message: 'Connected to Supabase (tables not yet created)' };
      }
      return { success: false, message: `Database error: ${error.message}` };
    }

    return { success: true, message: 'Connected to Supabase successfully' };
  } catch (err) {
    return { success: false, message: `Connection failed: ${err}` };
  }
}
