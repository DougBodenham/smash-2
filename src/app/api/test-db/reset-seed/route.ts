import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseAnonKey);

export async function GET() {
  const results: {
    step: string;
    success: boolean;
    message: string;
    count?: number | null;
    error?: string;
  }[] = [];

  try {
    // Step 1: Delete all jobs first (foreign key constraint)
    const { error: deleteJobsError } = await supabase
      .from('jobs')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000'); // Delete all

    if (deleteJobsError) {
      results.push({
        step: 'Delete Jobs',
        success: false,
        message: 'Failed to delete jobs',
        error: deleteJobsError.message,
      });
    } else {
      results.push({
        step: 'Delete Jobs',
        success: true,
        message: 'Deleted all existing jobs',
      });
    }

    // Step 2: Delete all projects
    const { error: deleteProjectsError } = await supabase
      .from('projects')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000'); // Delete all

    if (deleteProjectsError) {
      results.push({
        step: 'Delete Projects',
        success: false,
        message: 'Failed to delete projects',
        error: deleteProjectsError.message,
      });
    } else {
      results.push({
        step: 'Delete Projects',
        success: true,
        message: 'Deleted all existing projects',
      });
    }

    // Step 3: Get reference data for foreign keys
    const { data: clientsData } = await supabase.from('clients').select('id, name');
    const { data: subsidiariesData } = await supabase.from('subsidiaries').select('id, name, currency');
    const { data: usersData } = await supabase.from('users').select('id, name, role');

    const clients = clientsData || [];
    const subsidiaries = subsidiariesData || [];
    const users = usersData || [];

    // Find specific entities
    const barclays = clients.find(c => c.name.includes('Barclays'));
    const deloitte = clients.find(c => c.name.includes('Deloitte'));
    const goldmanSachs = clients.find(c => c.name.includes('Goldman'));
    const hsbc = clients.find(c => c.name.includes('HSBC'));

    const tfpLimited = subsidiaries.find(s => s.name === 'TFP Limited');
    const tfpBV = subsidiaries.find(s => s.name === 'TFP BV');
    const tfpLLC = subsidiaries.find(s => s.name === 'TFP LLC');
    const tfpIndia = subsidiaries.find(s => s.name === 'TFP India');

    const fcUser = users.find(u => u.role === 'FC');

    if (!barclays || !deloitte || !goldmanSachs || !hsbc || !tfpLimited || !tfpBV || !tfpLLC || !tfpIndia) {
      return NextResponse.json({
        success: false,
        message: 'Missing reference data. Please run /api/test-db/seed first.',
        results,
      }, { status: 400 });
    }

    // Calculate dates relative to today, staying within FY 2025/26 (Jul 2025 - Jun 2026)
    const today = new Date();

    // For future dates, use specific dates within FY 2025/26
    const inFiveMonths = new Date('2026-06-15'); // Jun 2026 - still in FY 2025/26
    const inFourMonths = new Date('2026-05-15'); // May 2026
    const inThreeMonths = new Date('2026-04-15'); // Apr 2026
    const inTwoMonths = new Date('2026-03-15');  // Mar 2026
    const inOneMonth = new Date('2026-02-15');   // Feb 2026

    // Past dates for delivered project
    const twoMonthsAgo = new Date('2025-11-15'); // Nov 2025 - in FY 2025/26
    const threeMonthsAgo = new Date('2025-10-15'); // Oct 2025

    const formatDate = (d: Date) => d.toISOString().split('T')[0];

    // Step 4: Create sample projects
    const projectsToInsert = [
      // Project 1 - Pipeline (no jobs yet)
      {
        name: 'Manchester HQ Refresh',
        client_id: barclays.id,
        subsidiary_id: tfpLimited.id,
        status: 'Pipeline',
        selling_currency: 'GBP',
        furniture_consultant_id: fcUser?.id || null,
        project_start_date: formatDate(today),
        client_delivery_date: formatDate(inFiveMonths), // Jun 2026 - within FY 2025/26
        ops_closed: false,
        finance_closed: false,
      },
      // Project 2 - Appointed (2 jobs)
      {
        name: 'Amsterdam Tech Hub',
        client_id: deloitte.id,
        subsidiary_id: tfpBV.id,
        status: 'Appointed',
        selling_currency: 'EUR',
        furniture_consultant_id: fcUser?.id || null,
        project_start_date: formatDate(today),
        client_delivery_date: formatDate(inFourMonths),
        ops_closed: false,
        finance_closed: false,
      },
      // Project 3 - Won (3 jobs)
      {
        name: 'NYC Financial Services',
        client_id: goldmanSachs.id,
        subsidiary_id: tfpLLC.id,
        status: 'Won',
        selling_currency: 'USD',
        furniture_consultant_id: fcUser?.id || null,
        project_start_date: formatDate(today),
        client_delivery_date: formatDate(inThreeMonths),
        ops_closed: false,
        finance_closed: false,
      },
      // Project 4 - Delivered (2 completed jobs)
      {
        name: 'Bangalore Innovation Centre',
        client_id: hsbc.id,
        subsidiary_id: tfpIndia.id,
        status: 'Delivered',
        selling_currency: 'INR',
        furniture_consultant_id: fcUser?.id || null,
        project_start_date: formatDate(threeMonthsAgo),
        client_delivery_date: formatDate(twoMonthsAgo),
        ops_closed: true,
        finance_closed: true,
      },
    ];

    const { data: projectData, error: projectError } = await supabase
      .from('projects')
      .insert(projectsToInsert)
      .select();

    if (projectError) {
      results.push({
        step: 'Create Projects',
        success: false,
        message: 'Failed to create projects',
        error: projectError.message,
      });
      return NextResponse.json({
        success: false,
        message: 'Failed to create projects',
        results,
      }, { status: 500 });
    }

    results.push({
      step: 'Create Projects',
      success: true,
      message: 'Created 4 sample projects',
      count: projectData?.length || 0,
    });

    // Get project IDs
    const projects = projectData || [];
    const pipelineProject = projects.find(p => p.status === 'Pipeline');
    const appointedProject = projects.find(p => p.status === 'Appointed');
    const wonProject = projects.find(p => p.status === 'Won');
    const deliveredProject = projects.find(p => p.status === 'Delivered');

    // Step 5: Create jobs for projects (except Pipeline which has none)
    const jobsToInsert = [];

    // Appointed project: 2 jobs
    if (appointedProject) {
      jobsToInsert.push(
        {
          project_id: appointedProject.id,
          job_number: 'AMS-001',
          job_name: 'Open Plan Workstations Floor 1-3',
          value: 285000,
          margin_percent: 28,
          profit: 79800,
          order_close_date: formatDate(inOneMonth),
          client_delivery_date: formatDate(inThreeMonths),
          installation_duration: 2,
          installation_duration_unit: 'weeks',
          installation_type: 'in_hours',
          sort_order: 0,
          ops_closed: false,
          finance_closed: false,
        },
        {
          project_id: appointedProject.id,
          job_number: 'AMS-002',
          job_name: 'Executive Suite & Meeting Rooms',
          value: 165000,
          margin_percent: 32,
          profit: 52800,
          order_close_date: formatDate(inTwoMonths),
          client_delivery_date: formatDate(inFourMonths),
          installation_duration: 1,
          installation_duration_unit: 'weeks',
          installation_type: 'out_of_hours',
          sort_order: 1,
          ops_closed: false,
          finance_closed: false,
        }
      );
    }

    // Won project: 3 jobs
    if (wonProject) {
      jobsToInsert.push(
        {
          project_id: wonProject.id,
          job_number: 'NYC-001',
          job_name: 'Trading Floor Desks',
          value: 520000,
          margin_percent: 26,
          profit: 135200,
          client_delivery_date: formatDate(inOneMonth),
          installation_duration: 2,
          installation_duration_unit: 'weeks',
          installation_type: 'out_of_hours',
          sort_order: 0,
          ops_closed: false,
          finance_closed: false,
        },
        {
          project_id: wonProject.id,
          job_number: 'NYC-002',
          job_name: 'Client Meeting Suites',
          value: 185000,
          margin_percent: 34,
          profit: 62900,
          client_delivery_date: formatDate(inTwoMonths),
          installation_duration: 5,
          installation_duration_unit: 'days',
          installation_type: 'out_of_hours',
          sort_order: 1,
          ops_closed: false,
          finance_closed: false,
        },
        {
          project_id: wonProject.id,
          job_number: 'NYC-003',
          job_name: 'Reception & Lounge Areas',
          value: 145000,
          margin_percent: 38,
          profit: 55100,
          client_delivery_date: formatDate(inThreeMonths),
          installation_duration: 4,
          installation_duration_unit: 'days',
          installation_type: 'in_hours',
          sort_order: 2,
          ops_closed: false,
          finance_closed: false,
        }
      );
    }

    // Delivered project: 2 completed jobs
    if (deliveredProject) {
      jobsToInsert.push(
        {
          project_id: deliveredProject.id,
          job_number: 'BLR-001',
          job_name: 'Innovation Lab Furniture',
          value: 320000,
          margin_percent: 30,
          profit: 96000,
          client_delivery_date: formatDate(twoMonthsAgo),
          installation_duration: 1,
          installation_duration_unit: 'weeks',
          installation_type: 'in_hours',
          sort_order: 0,
          ops_closed: true,
          finance_closed: true,
        },
        {
          project_id: deliveredProject.id,
          job_number: 'BLR-002',
          job_name: 'Collaboration Spaces',
          value: 180000,
          margin_percent: 32,
          profit: 57600,
          client_delivery_date: formatDate(twoMonthsAgo),
          installation_duration: 4,
          installation_duration_unit: 'days',
          installation_type: 'in_hours',
          sort_order: 1,
          ops_closed: true,
          finance_closed: true,
        }
      );
    }

    const { data: jobsData, error: jobsError } = await supabase
      .from('jobs')
      .insert(jobsToInsert)
      .select();

    if (jobsError) {
      results.push({
        step: 'Create Jobs',
        success: false,
        message: 'Failed to create jobs',
        error: jobsError.message,
      });
    } else {
      results.push({
        step: 'Create Jobs',
        success: true,
        message: 'Created sample jobs',
        count: jobsData?.length || 0,
      });
    }

    // Summary
    const allSuccess = results.every((r) => r.success);

    return NextResponse.json({
      success: allSuccess,
      message: allSuccess
        ? 'Database reset and seeded successfully!'
        : 'Some operations failed',
      results,
      summary: {
        projects: {
          pipeline: pipelineProject ? { id: pipelineProject.id, name: 'Manchester HQ Refresh', jobs: 0 } : null,
          appointed: appointedProject ? { id: appointedProject.id, name: 'Amsterdam Tech Hub', jobs: 2 } : null,
          won: wonProject ? { id: wonProject.id, name: 'NYC Financial Services', jobs: 3 } : null,
          delivered: deliveredProject ? { id: deliveredProject.id, name: 'Bangalore Innovation Centre', jobs: 2 } : null,
        },
        totalJobs: jobsData?.length || 0,
      },
    });

  } catch (error) {
    return NextResponse.json({
      success: false,
      message: 'Unexpected error during reset-seed',
      error: String(error),
      results,
    }, { status: 500 });
  }
}
