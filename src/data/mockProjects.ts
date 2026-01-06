import { Project, Job, FinancialYear } from '@/types/project';

// Helper to generate IDs
const generateId = () => Math.random().toString(36).substring(2, 9);

// Current date for reference
const today = new Date();
const todayStr = today.toISOString().split('T')[0];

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

// Financial years
export const financialYears: FinancialYear[] = [
  { label: 'FY 2024/25', startDate: '2024-07-01', endDate: '2025-06-30' },
  { label: 'FY 2023/24', startDate: '2023-07-01', endDate: '2024-06-30' },
  { label: 'FY 2022/23', startDate: '2022-07-01', endDate: '2023-06-30' },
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

// Mock Projects with Jobs
export const mockProjects: Project[] = [
  // PIPELINE Projects
  {
    id: 'proj-001',
    clientName: 'Goldman Sachs',
    projectName: 'London HQ Refresh',
    status: 'pipeline',
    totalValue: 485000,
    marginPercent: 32.5,
    createdAt: subtractDays(today, 45),
    jobs: [
      createJob('1001-GS1', 'Executive Floor Furniture', 185000, 35, 'proj-001', addDays(today, 14)),
      createJob('1001-GS2', 'Meeting Rooms L4-L6', 165000, 31, 'proj-001', addDays(today, 21)),
      createJob('1001-GS3', 'Reception & Waiting Areas', 135000, 32, 'proj-001', addDays(today, 30)),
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
      createJob('1002-DEL', 'Open Plan Workstations', 220000, 26, 'proj-002', addDays(today, 5)),
      createJob('1002-DE2', 'Breakout Furniture', 100000, 32, 'proj-002', addDays(today, 5)),
    ],
  },
  {
    id: 'proj-003',
    clientName: 'HSBC',
    projectName: 'Canary Wharf Tower 42',
    status: 'pipeline',
    totalValue: 92000,
    marginPercent: 29.5,
    createdAt: subtractDays(today, 15),
    jobs: [
      createJob('1003-HSB', 'Director Offices', 92000, 29.5, 'proj-003', subtractDays(today, 2)), // Past due!
    ],
  },

  // APPOINTED Projects
  {
    id: 'proj-004',
    clientName: 'Goldman Sachs',
    projectName: 'Birmingham Regional Office',
    status: 'appointed',
    totalValue: 245000,
    marginPercent: 30.0,
    createdAt: subtractDays(today, 60),
    jobs: [
      createJob('1004-GS4', 'Full Furniture Package', 245000, 30, 'proj-004', addDays(today, 45)),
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
      createJob('1005-BAR', 'Agile Working Zone', 98000, 28, 'proj-005', addDays(today, 3)), // Within 7 days
      createJob('1005-BA2', 'Quiet Focus Pods', 80000, 27, 'proj-005', addDays(today, 60)),
    ],
  },

  // WON Projects
  {
    id: 'proj-006',
    clientName: 'Deloitte',
    projectName: 'Edinburgh Office Extension',
    status: 'won',
    totalValue: 156000,
    marginPercent: 31.0,
    createdAt: subtractDays(today, 90),
    jobs: [
      createJob('1006-DE3', 'Conference Suite', 85000, 33, 'proj-006', undefined, addDays(today, 28)),
      createJob('1006-DE4', 'Staff Lounge', 71000, 29, 'proj-006', undefined, addDays(today, 35)),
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
      createJob('1007-PWC', 'Floors 8-10 Furniture', 290000, 25, 'proj-007', undefined, addDays(today, 6)), // Within 7 days
      createJob('1007-PW2', 'Executive Board Room', 122000, 30, 'proj-007', undefined, addDays(today, 14)),
    ],
  },

  // DELIVERED Projects
  {
    id: 'proj-008',
    clientName: 'HSBC',
    projectName: 'Leeds Operations Centre',
    status: 'delivered',
    totalValue: 298000,
    marginPercent: 28.5,
    createdAt: subtractDays(today, 180),
    jobs: [
      createJob('1008-HS2', 'Call Centre Furniture', 178000, 27, 'proj-008', undefined, subtractDays(today, 30)),
      createJob('1008-HS3', 'Management Offices', 120000, 31, 'proj-008', undefined, subtractDays(today, 25)),
    ],
  },
  {
    id: 'proj-009',
    clientName: 'Barclays',
    projectName: 'Northampton Data Centre',
    status: 'delivered',
    totalValue: 87000,
    marginPercent: 24.0,
    createdAt: subtractDays(today, 150),
    jobs: [
      createJob('1009-BA3', 'Control Room Setup', 87000, 24, 'proj-009', undefined, subtractDays(today, 45)),
    ],
  },
];

// Helper to get projects by status
export const getProjectsByStatus = (status: Project['status']): Project[] => {
  return mockProjects.filter(p => p.status === status);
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

// Calculate dashboard summary
export const calculateDashboardSummary = () => {
  const calcStatusSummary = (status: Project['status']) => {
    const projects = getProjectsByStatus(status);
    const totalValue = projects.reduce((sum, p) => sum + p.totalValue, 0);
    const avgMargin = projects.length > 0
      ? projects.reduce((sum, p) => sum + p.marginPercent, 0) / projects.length
      : 0;
    return { totalValue, avgMargin, projectCount: projects.length };
  };

  return {
    pipeline: calcStatusSummary('pipeline'),
    appointed: calcStatusSummary('appointed'),
    won: calcStatusSummary('won'),
    delivered: calcStatusSummary('delivered'),
  };
};
