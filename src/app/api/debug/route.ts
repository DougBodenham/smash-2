import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseAnonKey);

export async function GET() {
  try {
    // Fetch all projects
    const { data: projects, error: projectsError } = await supabase
      .from('projects')
      .select('*');

    // Fetch all jobs
    const { data: jobs, error: jobsError } = await supabase
      .from('jobs')
      .select('*');

    // Fetch all clients
    const { data: clients, error: clientsError } = await supabase
      .from('clients')
      .select('*');

    // Fetch all subsidiaries
    const { data: subsidiaries, error: subsidiariesError } = await supabase
      .from('subsidiaries')
      .select('*');

    return NextResponse.json({
      success: true,
      data: {
        projects: {
          count: projects?.length || 0,
          data: projects,
          error: projectsError?.message,
        },
        jobs: {
          count: jobs?.length || 0,
          data: jobs,
          error: jobsError?.message,
        },
        clients: {
          count: clients?.length || 0,
          data: clients,
          error: clientsError?.message,
        },
        subsidiaries: {
          count: subsidiaries?.length || 0,
          data: subsidiaries,
          error: subsidiariesError?.message,
        },
      },
    });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: String(error),
    }, { status: 500 });
  }
}
