import { Project, Job, FinancialYear } from '@/types/project';

// Helper to generate IDs
const generateId = () => Math.random().toString(36).substring(2, 9);

// Current date for reference
const today = new Date();

// Date helpers
const addDays = (date: Date, days: number): string => {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result.toISOString().split('T')[0];
};

const subtractDays = (date: Date, days: number): string => {
  const result = new Date(date);
  result.setDate(result.getDate() - days);
  return result.toISOString().split('T')[0];
};

// Financial years (Jul-Jun)
export const financialYears: FinancialYear[] = [
  { label: 'FY 2025/26', startDate: '2025-07-01', endDate: '2026-06-30' },
  { label: 'FY 2024/25', startDate: '2024-07-01', endDate: '2025-06-30' },
  { label: 'FY 2023/24', startDate: '2023-07-01', endDate: '2024-06-30' },
];

// Get current FY based on today's date
export const getCurrentFY = (): FinancialYear => {
  const month = today.getMonth(); // 0-11
  const year = today.getFullYear();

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

// Mock Jobs
const createJob = (
  jobNumber: string,
  jobName: string,
  value: number,
  marginPercent: number,
  projectId: string,
  orderCloseDate?: string,
  deliveryDate?: string
): Job => ({
  id: generateId(),
  jobNumber,
  jobName,
  value,
  marginPercent,
  projectId,
  orderCloseDate,
  deliveryDate,
});

// Create standalone job (Quick Order - no parent project)
const createStandaloneJob = (
  jobNumber: string,
  jobName: string,
  value: number,
  marginPercent: number,
  clientName: string,
  subsidiary: string,
  currency: string,
  orderCloseDate?: string,
  deliveryDate?: string
): Job => ({
  id: generateId(),
  jobNumber,
  jobName,
  value,
  marginPercent,
  projectId: 'standalone',
  isStandalone: true,
  clientName,
  subsidiary,
  currency,
  orderCloseDate,
  deliveryDate,
});

// Standalone Jobs (Quick Orders)
export const standaloneJobs: Job[] = [
  createStandaloneJob(
    'QO-001',
    'Single Chair Replacement',
    850,
    35,
    'Goldman Sachs',
    'TFP Limited',
    'GBP',
    addDays(today, 7),
    addDays(today, 21)
  ),
  createStandaloneJob(
    'QO-002',
    'Desk Accessories Order',
    2400,
    42,
    'Deloitte',
    'TFP Limited',
    'GBP',
    addDays(today, 3),
    addDays(today, 14)
  ),
  createStandaloneJob(
    'QO-003',
    'Emergency Monitor Arms',
    1200,
    38,
    'HSBC',
    'TFP Limited',
    'GBP',
    subtractDays(today, 2),
    addDays(today, 5)
  ),
  createStandaloneJob(
    'QO-004',
    'Meeting Room Chairs x6',
    4800,
    32,
    'Barclays',
    'TFP BV',
    'EUR',
    addDays(today, 10),
    addDays(today, 30)
  ),
];

// Mock Projects with Jobs - spanning multiple financial years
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
    createdAt: subtractDays(today, 45),
    jobs: [
      createJob('1001-GS1', 'Executive Floor Furniture', 185000, 35, 'proj-001', addDays(today, 14), '2025-09-15'),
      createJob('1001-GS2', 'Meeting Rooms L4-L6', 165000, 31, 'proj-001', addDays(today, 21), '2025-10-01'),
      createJob('1001-GS3', 'Reception & Waiting Areas', 135000, 32, 'proj-001', addDays(today, 30), '2025-10-15'),
    ],
  },
  {
    id: 'proj-002',
    clientName: 'Deloitte',
    projectName: 'Manchester Office Fit-out',
    status: 'pipeline',
    totalValue: 320000,
    marginPercent: 28.0,
    createdAt: subtractDays(today, 30),
    jobs: [
      createJob('1002-DEL', 'Open Plan Workstations', 220000, 26, 'proj-002', addDays(today, 5), '2025-11-20'),
      createJob('1002-DE2', 'Breakout Furniture', 100000, 32, 'proj-002', addDays(today, 5), '2025-12-01'),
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
    createdAt: subtractDays(today, 60),
    jobs: [
      createJob('1004-GS4', 'Full Furniture Package', 245000, 30, 'proj-004', addDays(today, 45), '2026-01-15'),
    ],
  },
  {
    id: 'proj-005',
    clientName: 'Barclays',
    projectName: 'Glasgow Tech Hub',
    status: 'appointed',
    totalValue: 178000,
    marginPercent: 27.5,
    createdAt: subtractDays(today, 40),
    jobs: [
      createJob('1005-BAR', 'Agile Working Zone', 98000, 28, 'proj-005', addDays(today, 3), '2025-08-15'),
      createJob('1005-BA2', 'Quiet Focus Pods', 80000, 27, 'proj-005', addDays(today, 60), '2025-09-30'),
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
    createdAt: subtractDays(today, 90),
    jobs: [
      createJob('1006-DE3', 'Conference Suite', 85000, 33, 'proj-006', undefined, '2025-08-28'),
      createJob('1006-DE4', 'Staff Lounge', 71000, 29, 'proj-006', undefined, '2025-09-05'),
    ],
  },
  {
    id: 'proj-007',
    clientName: 'PwC',
    projectName: 'More London Renovation',
    status: 'won',
    totalValue: 412000,
    marginPercent: 26.5,
    createdAt: subtractDays(today, 75),
    jobs: [
      createJob('1007-PWC', 'Floors 8-10 Furniture', 290000, 25, 'proj-007', undefined, '2026-02-14'),
      createJob('1007-PW2', 'Executive Board Room', 122000, 30, 'proj-007', undefined, '2026-03-01'),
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
      createJob('1010-MS1', 'Trading Desks Phase 1', 320000, 28, 'proj-010', undefined, '2025-07-15'),
      createJob('1010-MS2', 'Support Areas', 200000, 31, 'proj-010', undefined, '2025-08-01'),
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
      createJob('1003-HSB', 'Director Offices', 92000, 29.5, 'proj-003', '2024-12-01', '2025-02-15'),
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
      createJob('1011-CS1', 'Executive Suites', 175000, 30, 'proj-011', undefined, '2025-01-20'),
      createJob('1011-CS2', 'Client Meeting Rooms', 100000, 26, 'proj-011', undefined, '2025-03-15'),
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
      createJob('1008-HS2', 'Call Centre Furniture', 178000, 27, 'proj-008', undefined, '2024-11-15'),
      createJob('1008-HS3', 'Management Offices', 120000, 31, 'proj-008', undefined, '2024-12-01'),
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
      createJob('1009-BA3', 'Control Room Setup', 87000, 24, 'proj-009', undefined, '2025-02-28'),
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
      createJob('1012-DB1', 'Open Plan Area', 129000, 26, 'proj-012', undefined, '2024-10-30'),
      createJob('1012-DB2', 'Private Offices', 60000, 29, 'proj-012', undefined, '2024-11-15'),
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
      createJob('1013-UBS', 'Trading Support Area', 156000, 25.5, 'proj-013', undefined, '2024-02-28'),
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
