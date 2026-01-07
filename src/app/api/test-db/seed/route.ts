import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { SUPPLIERS } from '@/config/suppliers';

// Create an untyped client for seeding to avoid strict type checking
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Seed data
const SUBSIDIARIES = [
  { name: 'TFP Limited', currency: 'GBP' },
  { name: 'TFP BV', currency: 'EUR' },
  { name: 'TFP LLC', currency: 'USD' },
  { name: 'TFP India', currency: 'INR' },
];

const USERS = [
  { name: 'Sarah Mitchell', email: 'sarah.m@tfp.com', initials: 'SM', role: 'FC' },
  { name: 'Doug Bradley', email: 'doug.b@tfp.com', initials: 'DB', role: 'Tech' },
  { name: 'Tom Henderson', email: 'tom.h@tfp.com', initials: 'TH', role: 'Ops' },
  { name: 'Lisa Johnson', email: 'lisa.j@tfp.com', initials: 'LJ', role: 'PM' },
  { name: 'James Kelly', email: 'james.k@tfp.com', initials: 'JK', role: 'Finance' },
];

const CLIENTS = [
  { name: 'Barclays Bank PLC', netsuite_id: 'C:1001' },
  { name: 'Legal & General Investment Management', netsuite_id: 'C:1002' },
  { name: 'Deloitte LLP', netsuite_id: 'C:1003' },
  { name: 'Meta Platforms UK', netsuite_id: 'C:1004' },
  { name: 'HSBC Holdings', netsuite_id: 'C:1005' },
  { name: 'Freshfields Bruckhaus Deringer', netsuite_id: 'C:1006' },
  { name: 'Goldman Sachs International', netsuite_id: 'C:1007' },
  { name: 'Clifford Chance LLP', netsuite_id: 'C:1008' },
  { name: 'JPMorgan Chase Bank', netsuite_id: 'C:1009' },
  { name: 'Linklaters LLP', netsuite_id: 'C:1010' },
];

// Parse supplier string to get name and NetSuite ID
function parseSupplier(supplierString: string): { name: string; netsuite_id: string } | null {
  const match = supplierString.match(/^V:(\d+)\s+(.+)$/);
  if (match) {
    return {
      netsuite_id: `V:${match[1]}`,
      name: match[2],
    };
  }
  return null;
}

export async function GET() {
  const results: {
    step: string;
    success: boolean;
    message: string;
    count?: number | null;
    error?: string;
  }[] = [];

  try {
    // Step 1: Seed Subsidiaries
    const { count: existingSubsidiaries } = await supabase
      .from('subsidiaries')
      .select('*', { count: 'exact', head: true });

    if ((existingSubsidiaries || 0) === 0) {
      const { data: subsData, error: subsError } = await supabase
        .from('subsidiaries')
        .insert(SUBSIDIARIES)
        .select();

      if (subsError) {
        results.push({
          step: 'Subsidiaries',
          success: false,
          message: 'Failed to insert subsidiaries',
          error: subsError.message,
        });
      } else {
        results.push({
          step: 'Subsidiaries',
          success: true,
          message: 'Inserted subsidiaries',
          count: subsData?.length || 0,
        });
      }
    } else {
      results.push({
        step: 'Subsidiaries',
        success: true,
        message: 'Subsidiaries already exist, skipping',
        count: existingSubsidiaries,
      });
    }

    // Step 2: Seed Users
    const { count: existingUsers } = await supabase
      .from('users')
      .select('*', { count: 'exact', head: true });

    if ((existingUsers || 0) === 0) {
      const { data: userData, error: userError } = await supabase
        .from('users')
        .insert(USERS)
        .select();

      if (userError) {
        results.push({
          step: 'Users',
          success: false,
          message: 'Failed to insert users',
          error: userError.message,
        });
      } else {
        results.push({
          step: 'Users',
          success: true,
          message: 'Inserted users',
          count: userData?.length || 0,
        });
      }
    } else {
      results.push({
        step: 'Users',
        success: true,
        message: 'Users already exist, skipping',
        count: existingUsers,
      });
    }

    // Step 3: Seed Clients
    const { count: existingClients } = await supabase
      .from('clients')
      .select('*', { count: 'exact', head: true });

    if ((existingClients || 0) === 0) {
      const { data: clientData, error: clientError } = await supabase
        .from('clients')
        .insert(CLIENTS)
        .select();

      if (clientError) {
        results.push({
          step: 'Clients',
          success: false,
          message: 'Failed to insert clients',
          error: clientError.message,
        });
      } else {
        results.push({
          step: 'Clients',
          success: true,
          message: 'Inserted clients',
          count: clientData?.length || 0,
        });
      }
    } else {
      results.push({
        step: 'Clients',
        success: true,
        message: 'Clients already exist, skipping',
        count: existingClients,
      });
    }

    // Step 4: Seed Suppliers from config
    const { count: existingSuppliers } = await supabase
      .from('suppliers')
      .select('*', { count: 'exact', head: true });

    if ((existingSuppliers || 0) === 0) {
      const suppliersToInsert = SUPPLIERS
        .map(parseSupplier)
        .filter((s): s is { name: string; netsuite_id: string } => s !== null);

      const { data: supplierData, error: supplierError } = await supabase
        .from('suppliers')
        .insert(suppliersToInsert)
        .select();

      if (supplierError) {
        results.push({
          step: 'Suppliers',
          success: false,
          message: 'Failed to insert suppliers',
          error: supplierError.message,
        });
      } else {
        results.push({
          step: 'Suppliers',
          success: true,
          message: 'Inserted suppliers from config',
          count: supplierData?.length || 0,
        });
      }
    } else {
      results.push({
        step: 'Suppliers',
        success: true,
        message: 'Suppliers already exist, skipping',
        count: existingSuppliers,
      });
    }

    // Step 5: Seed Sample Projects with Jobs
    const { count: existingProjects } = await supabase
      .from('projects')
      .select('*', { count: 'exact', head: true });

    if ((existingProjects || 0) === 0) {
      // First, get IDs we need for foreign keys
      const { data: clientsData } = await supabase.from('clients').select('id, name');
      const { data: subsidariesData } = await supabase.from('subsidiaries').select('id, name');
      const { data: usersData } = await supabase.from('users').select('id, name, role');

      const clients = clientsData || [];
      const subsidiaries = subsidariesData || [];
      const users = usersData || [];

      // Find specific entities
      const barclays = clients.find(c => c.name.includes('Barclays'));
      const deloitte = clients.find(c => c.name.includes('Deloitte'));
      const meta = clients.find(c => c.name.includes('Meta'));
      const goldmanSachs = clients.find(c => c.name.includes('Goldman'));
      const tfpLimited = subsidiaries.find(s => s.name === 'TFP Limited');
      const tfpBV = subsidiaries.find(s => s.name === 'TFP BV');
      const fcUser = users.find(u => u.role === 'FC');

      if (barclays && deloitte && meta && goldmanSachs && tfpLimited && tfpBV) {
        // Create sample projects
        const projectsToInsert = [
          {
            name: 'Canary Wharf Tower Refresh',
            client_id: barclays.id,
            subsidiary_id: tfpLimited.id,
            status: 'Pipeline' as const,
            selling_currency: 'GBP',
            furniture_consultant_id: fcUser?.id || null,
            project_start_date: '2025-03-01',
            client_delivery_date: '2025-09-15',
            ops_closed: false,
            finance_closed: false,
          },
          {
            name: 'Manchester Office Fit-out',
            client_id: deloitte.id,
            subsidiary_id: tfpLimited.id,
            status: 'Appointed' as const,
            selling_currency: 'GBP',
            furniture_consultant_id: fcUser?.id || null,
            project_start_date: '2025-02-01',
            client_delivery_date: '2025-11-20',
            ops_closed: false,
            finance_closed: false,
          },
          {
            name: 'London HQ Expansion',
            client_id: meta.id,
            subsidiary_id: tfpLimited.id,
            status: 'Won' as const,
            selling_currency: 'GBP',
            furniture_consultant_id: fcUser?.id || null,
            project_start_date: '2025-01-15',
            client_delivery_date: '2025-08-30',
            ops_closed: false,
            finance_closed: false,
          },
          {
            name: 'Amsterdam Trading Floor',
            client_id: goldmanSachs.id,
            subsidiary_id: tfpBV.id,
            status: 'Delivered' as const,
            selling_currency: 'EUR',
            furniture_consultant_id: fcUser?.id || null,
            project_start_date: '2024-06-01',
            client_delivery_date: '2024-12-15',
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
            step: 'Projects',
            success: false,
            message: 'Failed to insert projects',
            error: projectError.message,
          });
        } else {
          results.push({
            step: 'Projects',
            success: true,
            message: 'Inserted sample projects',
            count: projectData?.length || 0,
          });

          // Now create jobs for each project
          const projects = projectData || [];
          const pipelineProject = projects.find(p => p.status === 'Pipeline');
          const appointedProject = projects.find(p => p.status === 'Appointed');
          const wonProject = projects.find(p => p.status === 'Won');
          const deliveredProject = projects.find(p => p.status === 'Delivered');

          const jobsToInsert = [];

          // Pipeline project: 1 job
          if (pipelineProject) {
            jobsToInsert.push({
              project_id: pipelineProject.id,
              job_number: '1001-BAR1',
              job_name: 'Executive Floor Furniture',
              value: 185000,
              margin_percent: 32,
              profit: 59200,
              order_close_date: '2025-07-15',
              client_delivery_date: '2025-09-15',
              installation_duration: 5,
              installation_duration_unit: 'days' as const,
              installation_type: 'out_of_hours' as const,
              sort_order: 0,
              ops_closed: false,
              finance_closed: false,
            });
          }

          // Appointed project: 2 jobs
          if (appointedProject) {
            jobsToInsert.push(
              {
                project_id: appointedProject.id,
                job_number: '1002-DEL1',
                job_name: 'Open Plan Workstations',
                value: 220000,
                margin_percent: 28,
                profit: 61600,
                order_close_date: '2025-08-01',
                client_delivery_date: '2025-11-01',
                installation_duration: 2,
                installation_duration_unit: 'weeks' as const,
                installation_type: 'in_hours' as const,
                sort_order: 0,
                ops_closed: false,
                finance_closed: false,
              },
              {
                project_id: appointedProject.id,
                job_number: '1002-DEL2',
                job_name: 'Breakout Furniture',
                value: 95000,
                margin_percent: 35,
                profit: 33250,
                order_close_date: '2025-09-15',
                client_delivery_date: '2025-11-20',
                installation_duration: 4,
                installation_duration_unit: 'days' as const,
                installation_type: 'in_hours' as const,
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
                job_number: '1003-MET1',
                job_name: 'Floors 4-6 Workstations',
                value: 340000,
                margin_percent: 30,
                profit: 102000,
                client_delivery_date: '2025-07-15',
                installation_duration: 1,
                installation_duration_unit: 'weeks' as const,
                installation_type: 'out_of_hours' as const,
                sort_order: 0,
                ops_closed: false,
                finance_closed: false,
              },
              {
                project_id: wonProject.id,
                job_number: '1003-MET2',
                job_name: 'Meeting Room Suites',
                value: 125000,
                margin_percent: 33,
                profit: 41250,
                client_delivery_date: '2025-08-01',
                installation_duration: 3,
                installation_duration_unit: 'days' as const,
                installation_type: 'in_hours' as const,
                sort_order: 1,
                ops_closed: false,
                finance_closed: false,
              },
              {
                project_id: wonProject.id,
                job_number: '1003-MET3',
                job_name: 'Reception & Café Area',
                value: 85000,
                margin_percent: 36,
                profit: 30600,
                client_delivery_date: '2025-08-30',
                installation_duration: 2,
                installation_duration_unit: 'days' as const,
                installation_type: 'out_of_hours' as const,
                sort_order: 2,
                ops_closed: false,
                finance_closed: false,
              }
            );
          }

          // Delivered project: 2 jobs
          if (deliveredProject) {
            jobsToInsert.push(
              {
                project_id: deliveredProject.id,
                job_number: '1004-GS1',
                job_name: 'Trading Floor Desks',
                value: 450000,
                margin_percent: 26,
                profit: 117000,
                client_delivery_date: '2024-11-30',
                installation_duration: 2,
                installation_duration_unit: 'weeks' as const,
                installation_type: 'out_of_hours' as const,
                sort_order: 0,
                ops_closed: true,
                finance_closed: true,
              },
              {
                project_id: deliveredProject.id,
                job_number: '1004-GS2',
                job_name: 'Executive Offices',
                value: 180000,
                margin_percent: 32,
                profit: 57600,
                client_delivery_date: '2024-12-15',
                installation_duration: 5,
                installation_duration_unit: 'days' as const,
                installation_type: 'out_of_hours' as const,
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
              step: 'Jobs',
              success: false,
              message: 'Failed to insert jobs',
              error: jobsError.message,
            });
          } else {
            results.push({
              step: 'Jobs',
              success: true,
              message: 'Inserted sample jobs',
              count: jobsData?.length || 0,
            });
          }
        }
      } else {
        results.push({
          step: 'Projects',
          success: false,
          message: 'Missing required reference data (clients/subsidiaries)',
        });
      }
    } else {
      results.push({
        step: 'Projects',
        success: true,
        message: 'Projects already exist, skipping',
        count: existingProjects,
      });
    }

    // Summary
    const allSuccess = results.every((r) => r.success);

    return NextResponse.json({
      success: allSuccess,
      message: allSuccess
        ? 'Database seeded successfully!'
        : 'Some seed operations failed',
      results,
      nextStep: 'Visit /api/test-db to verify the data',
    });

  } catch (error) {
    return NextResponse.json({
      success: false,
      message: 'Unexpected error during seeding',
      error: String(error),
      results,
    }, { status: 500 });
  }
}
