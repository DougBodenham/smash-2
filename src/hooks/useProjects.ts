// @ts-nocheck
// Type checking disabled due to complex Supabase type inference issues
// TODO: Fix Database type to properly match Supabase client expectations
'use client';

import { useState, useEffect, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import type {
  Project as DbProject,
  Job as DbJob,
  Client,
  Subsidiary,
  User
} from '@/types/database';
import type { Project, Job, ProjectStatus, FinancialYear } from '@/types/project';

// Create authenticated client that reads session from cookies
const supabase = createClient();

// ===========================================
// TYPE TRANSFORMERS
// ===========================================

// Transform database project to frontend format
function transformProject(
  dbProject: DbProject & {
    client?: Client | null;
    jobs?: DbJob[];
  }
): Project {
  const jobs = (dbProject.jobs || []).map(transformJob);
  const totalValue = jobs.reduce((sum, j) => sum + j.value, 0);
  const weightedMargin = jobs.length > 0
    ? jobs.reduce((sum, j) => sum + (j.value * j.marginPercent), 0) / totalValue
    : 0;

  return {
    id: dbProject.id,
    clientName: dbProject.client?.name || 'Unknown Client',
    projectName: dbProject.name,
    status: dbProject.status.toLowerCase() as ProjectStatus,
    totalValue,
    marginPercent: weightedMargin,
    jobs,
    createdAt: dbProject.created_at,
    projectStartDate: dbProject.project_start_date || undefined,
    // Include project's own delivery date as fallback for FY filtering
    projectDeliveryDate: dbProject.client_delivery_date || undefined,
  } as Project & { projectDeliveryDate?: string };
}

// Transform database job to frontend format
function transformJob(dbJob: DbJob): Job {
  return {
    id: dbJob.id,
    jobNumber: dbJob.job_number,
    jobName: dbJob.job_name || '',
    value: dbJob.value,
    marginPercent: dbJob.margin_percent,
    projectId: dbJob.project_id || '',
    orderCloseDate: dbJob.order_close_date || undefined,
    deliveryDate: dbJob.client_delivery_date || undefined,
    installationDuration: dbJob.installation_duration,
    installationDurationUnit: dbJob.installation_duration_unit,
    installationType: dbJob.installation_type,
  };
}

// ===========================================
// HOOKS
// ===========================================

// Fetch all projects with client info and jobs
export function useProjects() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      // Debug: Check current user session
      const { data: { user } } = await supabase.auth.getUser();
      console.log('=== Auth Debug ===');
      console.log('Current user ID:', user?.id || 'NOT AUTHENTICATED');
      console.log('Current user email:', user?.email || 'N/A');

      // Fetch projects with client relation
      const { data: projectsData, error: projectsError } = await supabase
        .from('projects')
        .select(`
          *,
          client:clients(*)
        `)
        .order('created_at', { ascending: false });

      if (projectsError) throw projectsError;

      // Fetch jobs for all projects
      const { data: jobsData, error: jobsError } = await supabase
        .from('jobs')
        .select('*')
        .order('sort_order', { ascending: true });

      if (jobsError) throw jobsError;

      // Group jobs by project
      const jobsByProject: Record<string, DbJob[]> = {};
      ((jobsData || []) as DbJob[]).forEach((job) => {
        if (job.project_id) {
          if (!jobsByProject[job.project_id]) {
            jobsByProject[job.project_id] = [];
          }
          jobsByProject[job.project_id].push(job);
        }
      });

      // Transform to frontend format
      type ProjectWithClient = DbProject & { client: Client | null };
      const transformed = ((projectsData || []) as ProjectWithClient[]).map((p) =>
        transformProject({
          ...p,
          jobs: jobsByProject[p.id] || [],
        })
      );

      // Debug logging
      console.log('=== useProjects Debug ===');
      console.log('Raw projects from DB:', projectsData?.length || 0);
      console.log('Raw jobs from DB:', jobsData?.length || 0);
      console.log('Transformed projects:', transformed.length);
      transformed.forEach(p => {
        console.log(`- ${p.projectName}: status=${p.status}, jobs=${p.jobs.length}, deliveryDates=${p.jobs.map(j => j.deliveryDate).join(', ')}`);
      });

      setProjects(transformed);
    } catch (err) {
      console.error('Error fetching projects:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch projects');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  return { projects, loading, error, refetch: fetchProjects };
}

// Extended project type with additional relations
export interface ProjectWithDetails extends Project {
  subsidiary?: {
    id: string;
    name: string;
    currency: string;
  };
  furnitureConsultant?: {
    id: string;
    name: string;
    initials: string | null;
  };
}

// Fetch single project with all relations
export function useProject(id: string) {
  const [project, setProject] = useState<ProjectWithDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProject = useCallback(async () => {
    if (!id) {
      setProject(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // Fetch project with client, subsidiary, and furniture consultant
      const { data: projectData, error: projectError } = await supabase
        .from('projects')
        .select(`
          *,
          client:clients(*),
          subsidiary:subsidiaries(*),
          furniture_consultant:users(*)
        `)
        .eq('id', id)
        .single();

      if (projectError) throw projectError;

      // Fetch jobs for this project
      const { data: jobsData, error: jobsError } = await supabase
        .from('jobs')
        .select('*')
        .eq('project_id', id)
        .order('sort_order', { ascending: true });

      if (jobsError) throw jobsError;

      // Transform to frontend format with extended details
      type ProjectWithRelations = DbProject & {
        client: Client | null;
        subsidiary: Subsidiary | null;
        furniture_consultant: User | null;
      };
      const typedProject = projectData as ProjectWithRelations;
      const typedJobs = (jobsData || []) as DbJob[];

      const baseProject = transformProject({
        ...typedProject,
        jobs: typedJobs,
      });

      // Add extended relations
      const extendedProject: ProjectWithDetails = {
        ...baseProject,
        subsidiary: typedProject.subsidiary ? {
          id: typedProject.subsidiary.id,
          name: typedProject.subsidiary.name,
          currency: typedProject.subsidiary.currency,
        } : undefined,
        furnitureConsultant: typedProject.furniture_consultant ? {
          id: typedProject.furniture_consultant.id,
          name: typedProject.furniture_consultant.name,
          initials: typedProject.furniture_consultant.initials,
        } : undefined,
      };

      setProject(extendedProject);
    } catch (err) {
      console.error('Error fetching project:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch project');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchProject();
  }, [fetchProject]);

  return { project, loading, error, refetch: fetchProject };
}

// Fetch budgets for a project
export function useBudgets(projectId: string) {
  const [budgets, setBudgets] = useState<Array<{
    id: string;
    name: string;
    budgetType: 'standard' | 'multi-floor';
    status: 'Draft' | 'Issued' | 'Approved';
    currency: string;
    headCount: number | null;
    areaSqft: number | null;
    version: number;
    createdAt: string;
    updatedAt: string;
  }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchBudgets = useCallback(async () => {
    if (!projectId) {
      setBudgets([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { data, error: fetchError } = await supabase
        .from('budgets')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false });

      if (fetchError) throw fetchError;

      const transformed = (data || []).map((b: {
        id: string;
        name: string;
        budget_type: string;
        status: string;
        currency: string;
        head_count: number | null;
        area_sqft: number | null;
        version: number;
        created_at: string;
        updated_at: string;
      }) => ({
        id: b.id,
        name: b.name,
        budgetType: b.budget_type as 'standard' | 'multi-floor',
        status: b.status as 'Draft' | 'Issued' | 'Approved',
        currency: b.currency,
        headCount: b.head_count,
        areaSqft: b.area_sqft,
        version: b.version,
        createdAt: b.created_at,
        updatedAt: b.updated_at,
      }));

      setBudgets(transformed);
    } catch (err) {
      console.error('Error fetching budgets:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch budgets');
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    fetchBudgets();
  }, [fetchBudgets]);

  return { budgets, loading, error, refetch: fetchBudgets };
}

// Create a new job
export function useCreateJob() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const createJob = async (data: {
    projectId: string;
    jobNumber: string;
    jobName: string;
    value?: number;
    marginPercent?: number;
    orderCloseDate?: string;
    clientDeliveryDate?: string;
    installationDuration?: number;
    installationDurationUnit?: 'days' | 'weeks';
    installationType?: 'in_hours' | 'out_of_hours';
  }): Promise<string | null> => {
    setLoading(true);
    setError(null);

    try {
      // Get max sort_order for this project
      const { data: existingJobs } = await supabase
        .from('jobs')
        .select('sort_order')
        .eq('project_id', data.projectId)
        .order('sort_order', { ascending: false })
        .limit(1);

      const nextSortOrder = existingJobs && existingJobs.length > 0
        ? (existingJobs[0].sort_order || 0) + 1
        : 0;

      const { data: job, error: insertError } = await supabase
        .from('jobs')
        .insert({
          project_id: data.projectId,
          job_number: data.jobNumber,
          job_name: data.jobName,
          value: data.value || 0,
          margin_percent: data.marginPercent || 30,
          profit: ((data.value || 0) * (data.marginPercent || 30)) / 100,
          order_close_date: data.orderCloseDate || null,
          client_delivery_date: data.clientDeliveryDate || null,
          installation_duration: data.installationDuration || 5,
          installation_duration_unit: data.installationDurationUnit || 'days',
          installation_type: data.installationType || 'in_hours',
          sort_order: nextSortOrder,
          ops_closed: false,
          finance_closed: false,
        })
        .select()
        .single();

      if (insertError) throw insertError;

      return job.id;
    } catch (err) {
      console.error('Error creating job:', err);
      setError(err instanceof Error ? err.message : 'Failed to create job');
      return null;
    } finally {
      setLoading(false);
    }
  };

  return { createJob, loading, error };
}

// Update a job
export function useUpdateJob() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateJob = async (
    id: string,
    data: Partial<{
      jobName: string;
      value: number;
      marginPercent: number;
      orderCloseDate: string | null;
      clientDeliveryDate: string | null;
      installationDuration: number;
      installationDurationUnit: 'days' | 'weeks';
      installationType: 'in_hours' | 'out_of_hours';
      opsClosed: boolean;
      financeClosed: boolean;
    }>
  ): Promise<boolean> => {
    setLoading(true);
    setError(null);

    try {
      const updateData: Record<string, unknown> = {};

      if (data.jobName !== undefined) updateData.job_name = data.jobName;
      if (data.value !== undefined) updateData.value = data.value;
      if (data.marginPercent !== undefined) {
        updateData.margin_percent = data.marginPercent;
        // Recalculate profit if margin or value changes
        if (data.value !== undefined) {
          updateData.profit = (data.value * data.marginPercent) / 100;
        }
      }
      if (data.orderCloseDate !== undefined) updateData.order_close_date = data.orderCloseDate;
      if (data.clientDeliveryDate !== undefined) updateData.client_delivery_date = data.clientDeliveryDate;
      if (data.installationDuration !== undefined) updateData.installation_duration = data.installationDuration;
      if (data.installationDurationUnit !== undefined) updateData.installation_duration_unit = data.installationDurationUnit;
      if (data.installationType !== undefined) updateData.installation_type = data.installationType;
      if (data.opsClosed !== undefined) updateData.ops_closed = data.opsClosed;
      if (data.financeClosed !== undefined) updateData.finance_closed = data.financeClosed;

      const { error: updateError } = await supabase
        .from('jobs')
        .update(updateData)
        .eq('id', id);

      if (updateError) throw updateError;

      return true;
    } catch (err) {
      console.error('Error updating job:', err);
      setError(err instanceof Error ? err.message : 'Failed to update job');
      return false;
    } finally {
      setLoading(false);
    }
  };

  return { updateJob, loading, error };
}

// Create a new project
export function useCreateProject() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const createProject = async (data: {
    clientId: string;
    name: string;
    subsidiaryId: string;
    sellingCurrency: string;
    furnitureConsultantId?: string;
    status: 'Pipeline' | 'Appointed' | 'Won' | 'Delivered';
    clientDeliveryDate?: string;
  }): Promise<string | null> => {
    setLoading(true);
    setError(null);

    try {
      const { data: project, error: insertError } = await supabase
        .from('projects')
        .insert({
          name: data.name,
          client_id: data.clientId,
          subsidiary_id: data.subsidiaryId,
          selling_currency: data.sellingCurrency,
          furniture_consultant_id: data.furnitureConsultantId || null,
          status: data.status,
          client_delivery_date: data.clientDeliveryDate || null,
          ops_closed: false,
          finance_closed: false,
        })
        .select()
        .single();

      if (insertError) throw insertError;

      return project.id;
    } catch (err) {
      console.error('Error creating project:', err);
      setError(err instanceof Error ? err.message : 'Failed to create project');
      return null;
    } finally {
      setLoading(false);
    }
  };

  return { createProject, loading, error };
}

// Update a project
export function useUpdateProject() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateProject = async (
    id: string,
    data: Partial<{
      name: string;
      clientId: string;
      subsidiaryId: string;
      sellingCurrency: string;
      furnitureConsultantId: string | null;
      status: 'Pipeline' | 'Appointed' | 'Won' | 'Delivered';
      projectStartDate: string | null;
      orderCloseDate: string | null;
      clientDeliveryDate: string | null;
      headCount: number | null;
      areaSqft: number | null;
      invoiceAddress: string | null;
      deliveryAddress: string | null;
      opsClosed: boolean;
      financeClosed: boolean;
    }>
  ): Promise<boolean> => {
    setLoading(true);
    setError(null);

    try {
      const updateData: Record<string, unknown> = {};

      if (data.name !== undefined) updateData.name = data.name;
      if (data.clientId !== undefined) updateData.client_id = data.clientId;
      if (data.subsidiaryId !== undefined) updateData.subsidiary_id = data.subsidiaryId;
      if (data.sellingCurrency !== undefined) updateData.selling_currency = data.sellingCurrency;
      if (data.furnitureConsultantId !== undefined) updateData.furniture_consultant_id = data.furnitureConsultantId;
      if (data.status !== undefined) updateData.status = data.status;
      if (data.projectStartDate !== undefined) updateData.project_start_date = data.projectStartDate;
      if (data.orderCloseDate !== undefined) updateData.order_close_date = data.orderCloseDate;
      if (data.clientDeliveryDate !== undefined) updateData.client_delivery_date = data.clientDeliveryDate;
      if (data.headCount !== undefined) updateData.head_count = data.headCount;
      if (data.areaSqft !== undefined) updateData.area_sqft = data.areaSqft;
      if (data.invoiceAddress !== undefined) updateData.invoice_address = data.invoiceAddress;
      if (data.deliveryAddress !== undefined) updateData.delivery_address = data.deliveryAddress;
      if (data.opsClosed !== undefined) updateData.ops_closed = data.opsClosed;
      if (data.financeClosed !== undefined) updateData.finance_closed = data.financeClosed;

      const { error: updateError } = await supabase
        .from('projects')
        .update(updateData)
        .eq('id', id);

      if (updateError) throw updateError;

      return true;
    } catch (err) {
      console.error('Error updating project:', err);
      setError(err instanceof Error ? err.message : 'Failed to update project');
      return false;
    } finally {
      setLoading(false);
    }
  };

  return { updateProject, loading, error };
}

// ===========================================
// REFERENCE DATA HOOKS
// ===========================================

// Fetch clients for dropdown
export function useClients() {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchClients() {
      try {
        const { data, error: fetchError } = await supabase
          .from('clients')
          .select('*')
          .order('name');

        if (fetchError) throw fetchError;
        setClients(data || []);
      } catch (err) {
        console.error('Error fetching clients:', err);
        setError(err instanceof Error ? err.message : 'Failed to fetch clients');
      } finally {
        setLoading(false);
      }
    }

    fetchClients();
  }, []);

  return { clients, loading, error };
}

// Fetch subsidiaries for dropdown
export function useSubsidiaries() {
  const [subsidiaries, setSubsidiaries] = useState<Subsidiary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchSubsidiaries() {
      try {
        const { data, error: fetchError } = await supabase
          .from('subsidiaries')
          .select('*')
          .order('name');

        if (fetchError) throw fetchError;
        setSubsidiaries(data || []);
      } catch (err) {
        console.error('Error fetching subsidiaries:', err);
        setError(err instanceof Error ? err.message : 'Failed to fetch subsidiaries');
      } finally {
        setLoading(false);
      }
    }

    fetchSubsidiaries();
  }, []);

  return { subsidiaries, loading, error };
}

// Fetch users for dropdown (e.g., Furniture Consultants)
export function useUsers() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchUsers() {
      try {
        const { data, error: fetchError } = await supabase
          .from('users')
          .select('*')
          .order('name');

        if (fetchError) throw fetchError;
        setUsers(data || []);
      } catch (err) {
        console.error('Error fetching users:', err);
        setError(err instanceof Error ? err.message : 'Failed to fetch users');
      } finally {
        setLoading(false);
      }
    }

    fetchUsers();
  }, []);

  return { users, loading, error };
}

// ===========================================
// UTILITY FUNCTIONS (also exported)
// ===========================================

// Financial year utilities
export const financialYears: FinancialYear[] = [
  { label: 'FY 2025/26', startDate: '2025-07-01', endDate: '2026-06-30' },
  { label: 'FY 2024/25', startDate: '2024-07-01', endDate: '2025-06-30' },
  { label: 'FY 2023/24', startDate: '2023-07-01', endDate: '2024-06-30' },
];

export function getCurrentFY(): FinancialYear {
  const now = new Date();
  const month = now.getMonth();
  const year = now.getFullYear();

  if (month < 6) {
    return {
      label: `FY ${year - 1}/${year.toString().slice(-2)}`,
      startDate: `${year - 1}-07-01`,
      endDate: `${year}-06-30`
    };
  }
  return {
    label: `FY ${year}/${(year + 1).toString().slice(-2)}`,
    startDate: `${year}-07-01`,
    endDate: `${year + 1}-06-30`
  };
}

export function isDateInFY(dateStr: string | undefined, fy: FinancialYear): boolean {
  if (!dateStr) return false;
  const date = new Date(dateStr);
  const start = new Date(fy.startDate);
  const end = new Date(fy.endDate);
  return date >= start && date <= end;
}

export function getProjectDeliveryDate(project: Project): string | undefined {
  // First try to get delivery date from jobs
  const jobDates = project.jobs
    .map((j) => j.deliveryDate)
    .filter((d): d is string => !!d)
    .sort((a, b) => new Date(b).getTime() - new Date(a).getTime());

  if (jobDates.length > 0) {
    return jobDates[0];
  }

  // Fall back to project's own delivery date if no jobs have dates
  // Access the raw project data if available (stored during transform)
  return (project as Project & { projectDeliveryDate?: string }).projectDeliveryDate;
}

export function isProjectInFY(project: Project, fy: FinancialYear): boolean {
  const deliveryDate = getProjectDeliveryDate(project);

  // If project has a delivery date, check if it's in the FY
  if (deliveryDate) {
    return isDateInFY(deliveryDate, fy);
  }

  // If no delivery date at all, show in CURRENT FY (don't hide projects with no dates)
  const currentFY = getCurrentFY();
  return fy.label === currentFY.label;
}

export function getProjectsByStatus(projects: Project[], status: ProjectStatus): Project[] {
  return projects.filter(p => p.status === status);
}

export function getProjectsByStatusAndFY(projects: Project[], status: ProjectStatus, fy: FinancialYear): Project[] {
  return projects.filter(p => p.status === status && isProjectInFY(p, fy));
}

export function groupProjectsByClient(projects: Project[]): Record<string, Project[]> {
  return projects.reduce((acc, project) => {
    if (!acc[project.clientName]) {
      acc[project.clientName] = [];
    }
    acc[project.clientName].push(project);
    return acc;
  }, {} as Record<string, Project[]>);
}

export function calculateProfit(value: number, marginPercent: number): number {
  return (marginPercent / 100) * value;
}

export function calculateDashboardSummary(projects: Project[], fy?: FinancialYear) {
  const calcStatusSummary = (status: ProjectStatus) => {
    const filtered = fy
      ? getProjectsByStatusAndFY(projects, status, fy)
      : getProjectsByStatus(projects, status);
    const totalValue = filtered.reduce((sum, p) => sum + p.totalValue, 0);
    const totalProfit = filtered.reduce((sum, p) => sum + calculateProfit(p.totalValue, p.marginPercent), 0);
    const avgMargin = filtered.length > 0
      ? filtered.reduce((sum, p) => sum + p.marginPercent, 0) / filtered.length
      : 0;
    return { totalValue, totalProfit, avgMargin, projectCount: filtered.length };
  };

  return {
    pipeline: calcStatusSummary('pipeline'),
    appointed: calcStatusSummary('appointed'),
    won: calcStatusSummary('won'),
    delivered: calcStatusSummary('delivered'),
  };
}

// ===========================================
// JOB HOOKS
// ===========================================

// Job with project details type
export interface JobWithDetails {
  id: string;
  jobNumber: string;
  jobName: string;
  value: number;
  marginPercent: number;
  profit: number;
  orderCloseDate?: string;
  deliveryDate?: string;
  installationDuration: number;
  installationDurationUnit: 'days' | 'weeks';
  installationType: 'in_hours' | 'out_of_hours';
  opsClosed: boolean;
  financeClosed: boolean;
  project?: {
    id: string;
    name: string;
    status: string;
    client?: {
      id: string;
      name: string;
    };
  };
}

// Fetch single job with project details
export function useJob(id: string) {
  const [job, setJob] = useState<JobWithDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchJob = useCallback(async () => {
    if (!id) {
      setJob(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // Fetch job with project and client
      const { data: jobData, error: jobError } = await supabase
        .from('jobs')
        .select(`
          *,
          project:projects(
            id,
            name,
            status,
            client:clients(id, name)
          )
        `)
        .eq('id', id)
        .single();

      if (jobError) throw jobError;

      // Transform to frontend format
      const transformed: JobWithDetails = {
        id: jobData.id,
        jobNumber: jobData.job_number,
        jobName: jobData.job_name || '',
        value: jobData.value,
        marginPercent: jobData.margin_percent,
        profit: jobData.profit,
        orderCloseDate: jobData.order_close_date || undefined,
        deliveryDate: jobData.client_delivery_date || undefined,
        installationDuration: jobData.installation_duration,
        installationDurationUnit: jobData.installation_duration_unit,
        installationType: jobData.installation_type,
        opsClosed: jobData.ops_closed,
        financeClosed: jobData.finance_closed,
        project: jobData.project ? {
          id: jobData.project.id,
          name: jobData.project.name,
          status: jobData.project.status,
          client: jobData.project.client || undefined,
        } : undefined,
      };

      setJob(transformed);
    } catch (err) {
      console.error('Error fetching job:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch job');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchJob();
  }, [fetchJob]);

  return { job, loading, error, refetch: fetchJob };
}

// Quote type for frontend
export interface QuoteWithDetails {
  id: string;
  quoteReference: string;
  version: number;
  isCurrent: boolean;
  status: 'Draft' | 'Issued' | 'Accepted' | 'Declined';
  value: number;
  issuedAt?: string;
  createdAt: string;
  lineItemCount: number;
  livingBudgetId?: string;
  jobId?: string;
}

// Fetch quotes for a job
export function useQuotes(jobId: string) {
  const [quotes, setQuotes] = useState<QuoteWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchQuotes = useCallback(async () => {
    if (!jobId) {
      setQuotes([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // Fetch quotes for this job
      const { data: quotesData, error: quotesError } = await supabase
        .from('quotes')
        .select('*')
        .eq('job_id', jobId)
        .order('version', { ascending: false });

      if (quotesError) throw quotesError;

      // Get line item counts for each quote
      const quoteIds = (quotesData || []).map(q => q.id);
      let lineItemCounts: Record<string, number> = {};

      if (quoteIds.length > 0) {
        const { data: lineItemsData } = await supabase
          .from('line_items')
          .select('quote_id')
          .in('quote_id', quoteIds);

        // Count line items per quote
        (lineItemsData || []).forEach(li => {
          if (li.quote_id) {
            lineItemCounts[li.quote_id] = (lineItemCounts[li.quote_id] || 0) + 1;
          }
        });
      }

      // Calculate value from line items (sum of line_total)
      let quoteValues: Record<string, number> = {};
      if (quoteIds.length > 0) {
        const { data: lineItemValues } = await supabase
          .from('line_items')
          .select('quote_id, line_total')
          .in('quote_id', quoteIds);

        (lineItemValues || []).forEach(li => {
          if (li.quote_id) {
            quoteValues[li.quote_id] = (quoteValues[li.quote_id] || 0) + (li.line_total || 0);
          }
        });
      }

      const transformed: QuoteWithDetails[] = (quotesData || []).map(q => ({
        id: q.id,
        quoteReference: q.quote_reference,
        version: q.version,
        isCurrent: q.is_current,
        status: q.status as 'Draft' | 'Issued' | 'Accepted' | 'Declined',
        value: quoteValues[q.id] || 0,
        issuedAt: q.issued_at || undefined,
        createdAt: q.created_at,
        lineItemCount: lineItemCounts[q.id] || 0,
      }));

      setQuotes(transformed);
    } catch (err) {
      console.error('Error fetching quotes:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch quotes');
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  useEffect(() => {
    fetchQuotes();
  }, [fetchQuotes]);

  return { quotes, loading, error, refetch: fetchQuotes };
}

// Fetch all quotes for a project (including project-level quotes with no job_id)
export function useProjectQuotes(projectId: string) {
  const [quotes, setQuotes] = useState<QuoteWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchQuotes = useCallback(async () => {
    if (!projectId) {
      setQuotes([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // Fetch quotes with project_id (includes project-level quotes)
      const { data: quotesData, error: quotesError } = await supabase
        .from('quotes')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false });

      if (quotesError) throw quotesError;

      // Get line item counts for each quote
      const quoteIds = (quotesData || []).map(q => q.id);
      let lineItemCounts: Record<string, number> = {};
      let quoteValues: Record<string, number> = {};

      if (quoteIds.length > 0) {
        const { data: lineItemsData } = await supabase
          .from('line_items')
          .select('quote_id')
          .in('quote_id', quoteIds);

        (lineItemsData || []).forEach(li => {
          if (li.quote_id) {
            lineItemCounts[li.quote_id] = (lineItemCounts[li.quote_id] || 0) + 1;
          }
        });

        // Get quote values
        const { data: lineItemValues } = await supabase
          .from('line_items')
          .select('quote_id, line_total')
          .in('quote_id', quoteIds);

        (lineItemValues || []).forEach(li => {
          if (li.quote_id) {
            quoteValues[li.quote_id] = (quoteValues[li.quote_id] || 0) + (li.line_total || 0);
          }
        });
      }

      const transformed: QuoteWithDetails[] = (quotesData || []).map(q => ({
        id: q.id,
        quoteReference: q.quote_reference,
        version: q.version,
        isCurrent: q.is_current,
        status: q.status as 'Draft' | 'Issued' | 'Accepted' | 'Declined',
        value: quoteValues[q.id] || 0,
        issuedAt: q.issued_at || undefined,
        createdAt: q.created_at,
        lineItemCount: lineItemCounts[q.id] || 0,
        livingBudgetId: q.living_budget_id,
        jobId: q.job_id,
      }));

      setQuotes(transformed);
    } catch (err) {
      console.error('Error fetching project quotes:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch quotes');
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    fetchQuotes();
  }, [fetchQuotes]);

  return { quotes, loading, error, refetch: fetchQuotes };
}

// Purchase Order type for frontend
export interface PurchaseOrderWithDetails {
  id: string;
  poReference: string;
  vendorName: string;
  status: 'Draft' | 'Sent' | 'Acknowledged' | 'Received';
  orderDate?: string;
  requiredDate?: string;
  currency: string;
  subtotal: number;
  vatAmount: number;
  total: number;
  lineItemCount: number;
}

// Fetch purchase orders for a job
export function usePurchaseOrders(jobId: string) {
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrderWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchPurchaseOrders = useCallback(async () => {
    if (!jobId) {
      setPurchaseOrders([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // Fetch POs with vendor info
      const { data: posData, error: posError } = await supabase
        .from('purchase_orders')
        .select(`
          *,
          vendor:suppliers(id, name)
        `)
        .eq('job_id', jobId)
        .order('created_at', { ascending: false });

      if (posError) throw posError;

      // Get line item counts for each PO
      const poIds = (posData || []).map(po => po.id);
      let lineItemCounts: Record<string, number> = {};

      if (poIds.length > 0) {
        const { data: lineItemsData } = await supabase
          .from('po_line_items')
          .select('purchase_order_id')
          .in('purchase_order_id', poIds);

        (lineItemsData || []).forEach(li => {
          if (li.purchase_order_id) {
            lineItemCounts[li.purchase_order_id] = (lineItemCounts[li.purchase_order_id] || 0) + 1;
          }
        });
      }

      const transformed: PurchaseOrderWithDetails[] = (posData || []).map(po => ({
        id: po.id,
        poReference: po.po_reference,
        vendorName: po.vendor?.name || 'Unknown Vendor',
        status: po.status as 'Draft' | 'Sent' | 'Acknowledged' | 'Received',
        orderDate: po.order_date || undefined,
        requiredDate: po.required_date || undefined,
        currency: po.currency,
        subtotal: po.subtotal,
        vatAmount: po.vat_amount,
        total: po.total,
        lineItemCount: lineItemCounts[po.id] || 0,
      }));

      setPurchaseOrders(transformed);
    } catch (err) {
      console.error('Error fetching purchase orders:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch purchase orders');
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  useEffect(() => {
    fetchPurchaseOrders();
  }, [fetchPurchaseOrders]);

  return { purchaseOrders, loading, error, refetch: fetchPurchaseOrders };
}
