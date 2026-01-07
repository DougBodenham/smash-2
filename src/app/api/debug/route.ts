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

    // Fetch all quotes with line item counts
    const { data: quotes, error: quotesError } = await supabase
      .from('quotes')
      .select(`
        *,
        job:jobs(id, job_number, job_name),
        line_items(id)
      `);

    // Format quotes with line item counts
    const quotesWithCounts = (quotes || []).map(q => ({
      id: q.id,
      job_id: q.job_id,
      job_number: q.job?.job_number,
      job_name: q.job?.job_name,
      quote_reference: q.quote_reference,
      version: q.version,
      is_current: q.is_current,
      status: q.status,
      line_item_count: q.line_items?.length || 0,
      created_at: q.created_at,
    }));

    // Fetch all line items
    const { data: lineItems, error: lineItemsError } = await supabase
      .from('line_items')
      .select('id, quote_id, row_type, job_number, description, product_code, line_total, sort_order')
      .order('quote_id')
      .order('sort_order');

    // Group line items by quote_id
    const lineItemsByQuote: Record<string, NonNullable<typeof lineItems>> = {};
    (lineItems || []).forEach(li => {
      if (!lineItemsByQuote[li.quote_id]) {
        lineItemsByQuote[li.quote_id] = [];
      }
      lineItemsByQuote[li.quote_id]!.push(li);
    });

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
        quotes: {
          count: quotes?.length || 0,
          data: quotesWithCounts,
          error: quotesError?.message,
        },
        lineItems: {
          count: lineItems?.length || 0,
          byQuote: lineItemsByQuote,
          error: lineItemsError?.message,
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
