// Project and Job types for dashboard

export type ProjectStatus = 'pipeline' | 'appointed' | 'won' | 'delivered';

export type InstallationDurationUnit = 'days' | 'weeks';
export type InstallationType = 'in_hours' | 'out_of_hours';

export interface Job {
  id: string;
  jobNumber: string;      // e.g., "1010-DAB"
  jobName: string;
  value: number;          // Total value in GBP (auto-calculated from schedule when available)
  marginPercent: number;  // Margin percentage (auto-calculated from schedule when available)
  orderCloseDate?: string; // ISO date string - for Pipeline/Appointed
  deliveryDate?: string;   // ISO date string - for Won/Delivered (end of installation)
  projectId: string;
  // Installation fields
  installationDuration?: number;  // How long installation takes
  installationDurationUnit?: InstallationDurationUnit; // days or weeks (default: days)
  installationType?: InstallationType; // in_hours or out_of_hours (default: in_hours)
  // Standalone job fields (Quick Order - no parent project)
  isStandalone?: boolean;
  clientName?: string;    // Required for standalone jobs
  subsidiary?: string;    // Required for standalone jobs
  currency?: string;      // Required for standalone jobs
  // Schedule synchronization fields
  scheduleHeadingId?: string; // ID of heading in master schedule
  scheduleLineItemCount?: number; // Number of line items under this job's heading
}

export interface Project {
  id: string;
  clientName: string;
  projectName: string;
  status: ProjectStatus;
  totalValue: number;     // Sum of all job values
  marginPercent: number;  // Weighted average margin
  jobs: Job[];
  createdAt: string;      // ISO date string
  projectStartDate?: string; // ISO date string - start of project for programme view
}

export interface Client {
  name: string;
  projects: Project[];
}

// Financial year runs July to June
export interface FinancialYear {
  label: string;          // e.g., "FY 2024/25"
  startDate: string;      // e.g., "2024-07-01"
  endDate: string;        // e.g., "2025-06-30"
}

// Dashboard summary data
export interface DashboardSummary {
  pipeline: { totalValue: number; avgMargin: number; projectCount: number };
  appointed: { totalValue: number; avgMargin: number; projectCount: number };
  won: { totalValue: number; avgMargin: number; projectCount: number };
  delivered: { totalValue: number; avgMargin: number; projectCount: number };
}
