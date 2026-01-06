import { Project, Job, FinancialYear } from '@/types/project';

// Financial years (Jul-Jun)
export const financialYears: FinancialYear[] = [
  { label: 'FY 2025/26', startDate: '2025-07-01', endDate: '2026-06-30' },
  { label: 'FY 2024/25', startDate: '2024-07-01', endDate: '2025-06-30' },
  { label: 'FY 2023/24', startDate: '2023-07-01', endDate: '2024-06-30' },
];

// Get current FY based on today's date (computed fresh each call to avoid hydration issues)
export const getCurrentFY = (): FinancialYear => {
  const now = new Date();
  const month = now.getMonth(); // 0-11
  const year = now.getFullYear();

  // FY runs Jul-Jun, so if we're in Jan-Jun, FY started previous year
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
};

// Check if a date falls within a financial year
export const isDateInFY = (dateStr: string | undefined, fy: FinancialYear): boolean => {
  if (!dateStr) return false;
  const date = new Date(dateStr);
  const start = new Date(fy.startDate);
  const end = new Date(fy.endDate);
  return date >= start && date <= end;
};

// Get the latest delivery date from a project's jobs
export const getProjectDeliveryDate = (project: Project): string | undefined => {
  const dates = project.jobs
    .map((j) => j.deliveryDate)
    .filter((d): d is string => !!d)
    .sort((a, b) => new Date(b).getTime() - new Date(a).getTime());
  return dates[0];
};

// Check if a project falls within a financial year (based on latest delivery date)
export const isProjectInFY = (project: Project, fy: FinancialYear): boolean => {
  const deliveryDate = getProjectDeliveryDate(project);
  return isDateInFY(deliveryDate, fy);
};

// Standalone Jobs (Quick Orders) - hardcoded IDs and dates for hydration stability
export const standaloneJobs: Job[] = [
  {
    id: 'qo-job-001',
    jobNumber: 'QO-001',
    jobName: 'Single Chair Replacement',
    value: 850,
    marginPercent: 35,
    projectId: 'standalone',
    isStandalone: true,
    clientName: 'Goldman Sachs',
    subsidiary: 'TFP Limited',
    currency: 'GBP',
    orderCloseDate: '2025-08-15',
    deliveryDate: '2025-08-29',
  },
  {
    id: 'qo-job-002',
    jobNumber: 'QO-002',
    jobName: 'Desk Accessories Order',
    value: 2400,
    marginPercent: 42,
    projectId: 'standalone',
    isStandalone: true,
    clientName: 'Deloitte',
    subsidiary: 'TFP Limited',
    currency: 'GBP',
    orderCloseDate: '2025-08-11',
    deliveryDate: '2025-08-22',
  },
  {
    id: 'qo-job-003',
    jobNumber: 'QO-003',
    jobName: 'Emergency Monitor Arms',
    value: 1200,
    marginPercent: 38,
    projectId: 'standalone',
    isStandalone: true,
    clientName: 'HSBC',
    subsidiary: 'TFP Limited',
    currency: 'GBP',
    orderCloseDate: '2025-08-06',
    deliveryDate: '2025-08-13',
  },
  {
    id: 'qo-job-004',
    jobNumber: 'QO-004',
    jobName: 'Meeting Room Chairs x6',
    value: 4800,
    marginPercent: 32,
    projectId: 'standalone',
    isStandalone: true,
    clientName: 'Barclays',
    subsidiary: 'TFP BV',
    currency: 'EUR',
    orderCloseDate: '2025-08-18',
    deliveryDate: '2025-09-07',
  },
];

// Mock Projects with Jobs - hardcoded IDs and dates for hydration stability
export const mockProjects: Project[] = [
  // ==========================================
  // FY 2025/26 Projects (Jul 2025 - Jun 2026)
  // ==========================================

  // PIPELINE Projects - FY 2025/26
  {
    id: 'proj-001',
    clientName: 'Goldman Sachs',
    projectName: 'London HQ Refresh',
    status: 'pipeline',
    totalValue: 485000,
    marginPercent: 32.5,
    createdAt: '2025-06-23',
    projectStartDate: '2025-01-15',
    jobs: [
      { id: 'job-001-1', jobNumber: '1001-GS1', jobName: 'Executive Floor Furniture', value: 185000, marginPercent: 35, projectId: 'proj-001', orderCloseDate: '2025-08-22', deliveryDate: '2025-09-15', installationDuration: 5, installationDurationUnit: 'days', installationType: 'out_of_hours' },
      { id: 'job-001-2', jobNumber: '1001-GS2', jobName: 'Meeting Rooms L4-L6', value: 165000, marginPercent: 31, projectId: 'proj-001', orderCloseDate: '2025-08-29', deliveryDate: '2025-10-01', installationDuration: 3, installationDurationUnit: 'days', installationType: 'in_hours' },
      { id: 'job-001-3', jobNumber: '1001-GS3', jobName: 'Reception & Waiting Areas', value: 135000, marginPercent: 32, projectId: 'proj-001', orderCloseDate: '2025-09-07', deliveryDate: '2025-10-15', installationDuration: 4, installationDurationUnit: 'days', installationType: 'out_of_hours' },
    ],
  },
  {
    id: 'proj-002',
    clientName: 'Deloitte',
    projectName: 'Manchester Office Fit-out',
    status: 'pipeline',
    totalValue: 320000,
    marginPercent: 28.0,
    createdAt: '2025-07-08',
    projectStartDate: '2025-03-01',
    jobs: [
      { id: 'job-002-1', jobNumber: '1002-DEL', jobName: 'Open Plan Workstations', value: 220000, marginPercent: 26, projectId: 'proj-002', orderCloseDate: '2025-08-13', deliveryDate: '2025-11-20', installationDuration: 2, installationDurationUnit: 'weeks', installationType: 'in_hours' },
      { id: 'job-002-2', jobNumber: '1002-DE2', jobName: 'Breakout Furniture', value: 100000, marginPercent: 32, projectId: 'proj-002', orderCloseDate: '2025-08-13', deliveryDate: '2025-12-01', installationDuration: 5, installationDurationUnit: 'days', installationType: 'in_hours' },
    ],
  },

  // APPOINTED Projects - FY 2025/26
  {
    id: 'proj-004',
    clientName: 'Goldman Sachs',
    projectName: 'Birmingham Regional Office',
    status: 'appointed',
    totalValue: 245000,
    marginPercent: 30.0,
    createdAt: '2025-06-08',
    projectStartDate: '2025-04-01',
    jobs: [
      { id: 'job-004-1', jobNumber: '1004-GS4', jobName: 'Full Furniture Package', value: 245000, marginPercent: 30, projectId: 'proj-004', orderCloseDate: '2025-09-22', deliveryDate: '2026-01-15', installationDuration: 1, installationDurationUnit: 'weeks', installationType: 'in_hours' },
    ],
  },
  {
    id: 'proj-005',
    clientName: 'Barclays',
    projectName: 'Glasgow Tech Hub',
    status: 'appointed',
    totalValue: 178000,
    marginPercent: 27.5,
    createdAt: '2025-06-28',
    projectStartDate: '2025-02-15',
    jobs: [
      { id: 'job-005-1', jobNumber: '1005-BAR', jobName: 'Agile Working Zone', value: 98000, marginPercent: 28, projectId: 'proj-005', orderCloseDate: '2025-08-11', deliveryDate: '2025-08-15', installationDuration: 3, installationDurationUnit: 'days', installationType: 'in_hours' },
      { id: 'job-005-2', jobNumber: '1005-BA2', jobName: 'Quiet Focus Pods', value: 80000, marginPercent: 27, projectId: 'proj-005', orderCloseDate: '2025-10-07', deliveryDate: '2025-09-30', installationDuration: 2, installationDurationUnit: 'days', installationType: 'out_of_hours' },
    ],
  },

  // WON Projects - FY 2025/26
  {
    id: 'proj-006',
    clientName: 'Deloitte',
    projectName: 'Edinburgh Office Extension',
    status: 'won',
    totalValue: 156000,
    marginPercent: 31.0,
    createdAt: '2025-05-09',
    jobs: [
      { id: 'job-006-1', jobNumber: '1006-DE3', jobName: 'Conference Suite', value: 85000, marginPercent: 33, projectId: 'proj-006', deliveryDate: '2025-08-28' },
      { id: 'job-006-2', jobNumber: '1006-DE4', jobName: 'Staff Lounge', value: 71000, marginPercent: 29, projectId: 'proj-006', deliveryDate: '2025-09-05' },
    ],
  },
  {
    id: 'proj-007',
    clientName: 'PwC',
    projectName: 'More London Renovation',
    status: 'won',
    totalValue: 412000,
    marginPercent: 26.5,
    createdAt: '2025-05-24',
    jobs: [
      { id: 'job-007-1', jobNumber: '1007-PWC', jobName: 'Floors 8-10 Furniture', value: 290000, marginPercent: 25, projectId: 'proj-007', deliveryDate: '2026-02-14' },
      { id: 'job-007-2', jobNumber: '1007-PW2', jobName: 'Executive Board Room', value: 122000, marginPercent: 30, projectId: 'proj-007', deliveryDate: '2026-03-01' },
    ],
  },

  // DELIVERED Projects - FY 2025/26
  {
    id: 'proj-010',
    clientName: 'Morgan Stanley',
    projectName: 'Canary Wharf Trading Floor',
    status: 'delivered',
    totalValue: 520000,
    marginPercent: 29.0,
    createdAt: '2025-01-15',
    jobs: [
      { id: 'job-010-1', jobNumber: '1010-MS1', jobName: 'Trading Desks Phase 1', value: 320000, marginPercent: 28, projectId: 'proj-010', deliveryDate: '2025-07-15' },
      { id: 'job-010-2', jobNumber: '1010-MS2', jobName: 'Support Areas', value: 200000, marginPercent: 31, projectId: 'proj-010', deliveryDate: '2025-08-01' },
    ],
  },

  // ==========================================
  // FY 2024/25 Projects (Jul 2024 - Jun 2025)
  // ==========================================

  // PIPELINE Project - FY 2024/25
  {
    id: 'proj-003',
    clientName: 'HSBC',
    projectName: 'Canary Wharf Tower 42',
    status: 'pipeline',
    totalValue: 92000,
    marginPercent: 29.5,
    createdAt: '2024-10-15',
    jobs: [
      { id: 'job-003-1', jobNumber: '1003-HSB', jobName: 'Director Offices', value: 92000, marginPercent: 29.5, projectId: 'proj-003', orderCloseDate: '2024-12-01', deliveryDate: '2025-02-15' },
    ],
  },

  // WON Project - FY 2024/25
  {
    id: 'proj-011',
    clientName: 'Credit Suisse',
    projectName: 'One Cabot Square Refresh',
    status: 'won',
    totalValue: 275000,
    marginPercent: 28.5,
    createdAt: '2024-08-01',
    jobs: [
      { id: 'job-011-1', jobNumber: '1011-CS1', jobName: 'Executive Suites', value: 175000, marginPercent: 30, projectId: 'proj-011', deliveryDate: '2025-01-20' },
      { id: 'job-011-2', jobNumber: '1011-CS2', jobName: 'Client Meeting Rooms', value: 100000, marginPercent: 26, projectId: 'proj-011', deliveryDate: '2025-03-15' },
    ],
  },

  // DELIVERED Projects - FY 2024/25
  {
    id: 'proj-008',
    clientName: 'HSBC',
    projectName: 'Leeds Operations Centre',
    status: 'delivered',
    totalValue: 298000,
    marginPercent: 28.5,
    createdAt: '2024-03-01',
    jobs: [
      { id: 'job-008-1', jobNumber: '1008-HS2', jobName: 'Call Centre Furniture', value: 178000, marginPercent: 27, projectId: 'proj-008', deliveryDate: '2024-11-15' },
      { id: 'job-008-2', jobNumber: '1008-HS3', jobName: 'Management Offices', value: 120000, marginPercent: 31, projectId: 'proj-008', deliveryDate: '2024-12-01' },
    ],
  },
  {
    id: 'proj-009',
    clientName: 'Barclays',
    projectName: 'Northampton Data Centre',
    status: 'delivered',
    totalValue: 87000,
    marginPercent: 24.0,
    createdAt: '2024-06-01',
    jobs: [
      { id: 'job-009-1', jobNumber: '1009-BA3', jobName: 'Control Room Setup', value: 87000, marginPercent: 24, projectId: 'proj-009', deliveryDate: '2025-02-28' },
    ],
  },
  {
    id: 'proj-012',
    clientName: 'Deutsche Bank',
    projectName: 'Winchester House Floors 4-6',
    status: 'delivered',
    totalValue: 189000,
    marginPercent: 27.0,
    createdAt: '2024-05-15',
    jobs: [
      { id: 'job-012-1', jobNumber: '1012-DB1', jobName: 'Open Plan Area', value: 129000, marginPercent: 26, projectId: 'proj-012', deliveryDate: '2024-10-30' },
      { id: 'job-012-2', jobNumber: '1012-DB2', jobName: 'Private Offices', value: 60000, marginPercent: 29, projectId: 'proj-012', deliveryDate: '2024-11-15' },
    ],
  },

  // ==========================================
  // FY 2023/24 Projects (Jul 2023 - Jun 2024) - Archive
  // ==========================================
  {
    id: 'proj-013',
    clientName: 'UBS',
    projectName: 'Broadgate House Archive Project',
    status: 'delivered',
    totalValue: 156000,
    marginPercent: 25.5,
    createdAt: '2023-09-01',
    jobs: [
      { id: 'job-013-1', jobNumber: '1013-UBS', jobName: 'Trading Support Area', value: 156000, marginPercent: 25.5, projectId: 'proj-013', deliveryDate: '2024-02-28' },
    ],
  },
];

// Helper to get projects by status
export const getProjectsByStatus = (status: Project['status']): Project[] => {
  return mockProjects.filter(p => p.status === status);
};

// Helper to get projects by status AND financial year
export const getProjectsByStatusAndFY = (status: Project['status'], fy: FinancialYear): Project[] => {
  return mockProjects.filter(p => p.status === status && isProjectInFY(p, fy));
};

// Helper to get all projects in a financial year
export const getProjectsByFY = (fy: FinancialYear): Project[] => {
  return mockProjects.filter(p => isProjectInFY(p, fy));
};

// Helper to group projects by client
export const groupProjectsByClient = (projects: Project[]): Record<string, Project[]> => {
  return projects.reduce((acc, project) => {
    if (!acc[project.clientName]) {
      acc[project.clientName] = [];
    }
    acc[project.clientName].push(project);
    return acc;
  }, {} as Record<string, Project[]>);
};

// Get standalone jobs (Quick Orders)
export const getStandaloneJobs = (): Job[] => {
  return standaloneJobs;
};

// Get standalone jobs filtered by financial year
export const getStandaloneJobsByFY = (fy: FinancialYear): Job[] => {
  return standaloneJobs.filter(job => isDateInFY(job.deliveryDate, fy));
};

// Calculate profit from value and margin percentage
export const calculateProfit = (value: number, marginPercent: number): number => {
  return (marginPercent / 100) * value;
};

// Calculate dashboard summary for a specific FY
export const calculateDashboardSummary = (fy?: FinancialYear) => {
  const calcStatusSummary = (status: Project['status']) => {
    const projects = fy
      ? getProjectsByStatusAndFY(status, fy)
      : getProjectsByStatus(status);
    const totalValue = projects.reduce((sum, p) => sum + p.totalValue, 0);
    const totalProfit = projects.reduce((sum, p) => sum + calculateProfit(p.totalValue, p.marginPercent), 0);
    const avgMargin = projects.length > 0
      ? projects.reduce((sum, p) => sum + p.marginPercent, 0) / projects.length
      : 0;
    return { totalValue, totalProfit, avgMargin, projectCount: projects.length };
  };

  return {
    pipeline: calcStatusSummary('pipeline'),
    appointed: calcStatusSummary('appointed'),
    won: calcStatusSummary('won'),
    delivered: calcStatusSummary('delivered'),
  };
};
