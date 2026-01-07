// Mock Floor Plan Data

import { FloorPlan, DocumentType, JobFloorPlans } from '@/types/floorPlan';

// Helper to create dates relative to today
function getDaysAgo(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString();
}

// Mock floor plans for Barclays project (proj-001)
// Job 5018 - Ground Floor East
const job5018FloorPlans: FloorPlan[] = [
  // Floor Plan GA - 4 versions
  {
    id: 'fp-5018-ga-4',
    jobId: 'job-001',
    documentType: 'floor_plan_ga',
    version: 4,
    filename: 'GF-East-Floor-Plan-RevD.pdf',
    fileUrl: '/mock-files/floor-plan-sample.pdf',
    fileType: 'pdf',
    fileSize: 2456000, // ~2.4MB
    uploadedAt: getDaysAgo(2),
    uploadedBy: 'Sarah M',
    isCurrent: true,
    revisionRef: 'Rev D',
    source: 'Gensler',
    notes: 'Final layout with reception desk relocated',
  },
  {
    id: 'fp-5018-ga-3',
    jobId: 'job-001',
    documentType: 'floor_plan_ga',
    version: 3,
    filename: 'GF-East-Floor-Plan-RevC.pdf',
    fileUrl: '/mock-files/floor-plan-sample.pdf',
    fileType: 'pdf',
    fileSize: 2380000,
    uploadedAt: getDaysAgo(9),
    uploadedBy: 'Sarah M',
    isCurrent: false,
    revisionRef: 'Rev C',
    source: 'Gensler',
    notes: 'Updated desk positions per client feedback',
  },
  {
    id: 'fp-5018-ga-2',
    jobId: 'job-001',
    documentType: 'floor_plan_ga',
    version: 2,
    filename: 'GF-East-Floor-Plan-RevB.pdf',
    fileUrl: '/mock-files/floor-plan-sample.pdf',
    fileType: 'pdf',
    fileSize: 2250000,
    uploadedAt: getDaysAgo(28),
    uploadedBy: 'Doug B',
    isCurrent: false,
    revisionRef: 'Rev B',
    source: 'Gensler',
  },
  {
    id: 'fp-5018-ga-1',
    jobId: 'job-001',
    documentType: 'floor_plan_ga',
    version: 1,
    filename: 'GF-East-Floor-Plan-RevA.pdf',
    fileUrl: '/mock-files/floor-plan-sample.pdf',
    fileType: 'pdf',
    fileSize: 2100000,
    uploadedAt: getDaysAgo(47),
    uploadedBy: 'Doug B',
    isCurrent: false,
    revisionRef: 'Rev A',
    source: 'Client',
    notes: 'Initial plans from client',
  },
  // Furniture Layout - 2 versions
  {
    id: 'fp-5018-furn-2',
    jobId: 'job-001',
    documentType: 'furniture_layout',
    version: 2,
    filename: 'GF-East-Furniture-Layout-v2.pdf',
    fileUrl: '/mock-files/furniture-layout-sample.pdf',
    fileType: 'pdf',
    fileSize: 3200000,
    uploadedAt: getDaysAgo(5),
    uploadedBy: 'Sarah M',
    isCurrent: true,
    revisionRef: 'v2',
    source: 'TFP',
    notes: 'Updated with final furniture selections',
  },
  {
    id: 'fp-5018-furn-1',
    jobId: 'job-001',
    documentType: 'furniture_layout',
    version: 1,
    filename: 'GF-East-Furniture-Layout-v1.pdf',
    fileUrl: '/mock-files/furniture-layout-sample.pdf',
    fileType: 'pdf',
    fileSize: 2900000,
    uploadedAt: getDaysAgo(20),
    uploadedBy: 'Sarah M',
    isCurrent: false,
    revisionRef: 'v1',
    source: 'TFP',
    notes: 'Initial furniture layout proposal',
  },
];

// Job 5019 - Level 19
const job5019FloorPlans: FloorPlan[] = [
  {
    id: 'fp-5019-ga-2',
    jobId: 'job-002',
    documentType: 'floor_plan_ga',
    version: 2,
    filename: 'L19-Floor-Plan-RevB.pdf',
    fileUrl: '/mock-files/floor-plan-sample.pdf',
    fileType: 'pdf',
    fileSize: 1890000,
    uploadedAt: getDaysAgo(5),
    uploadedBy: 'Tom H',
    isCurrent: true,
    revisionRef: 'Rev B',
    source: 'HLW',
  },
  {
    id: 'fp-5019-ga-1',
    jobId: 'job-002',
    documentType: 'floor_plan_ga',
    version: 1,
    filename: 'L19-Floor-Plan-RevA.pdf',
    fileUrl: '/mock-files/floor-plan-sample.pdf',
    fileType: 'pdf',
    fileSize: 1750000,
    uploadedAt: getDaysAgo(12),
    uploadedBy: 'Tom H',
    isCurrent: false,
    revisionRef: 'Rev A',
    source: 'HLW',
    notes: 'Initial issue',
  },
];

// Job 5020 - Level 31 (empty - no floor plans yet)
const job5020FloorPlans: FloorPlan[] = [];

// Additional jobs for Legal & General project (proj-002)
const job5021FloorPlans: FloorPlan[] = [
  {
    id: 'fp-5021-ga-1',
    jobId: 'job-lg-001',
    documentType: 'floor_plan_ga',
    version: 1,
    filename: 'LG-Floor-5-GA.pdf',
    fileUrl: '/mock-files/floor-plan-sample.pdf',
    fileType: 'pdf',
    fileSize: 2100000,
    uploadedAt: getDaysAgo(3),
    uploadedBy: 'Lisa J',
    isCurrent: true,
    revisionRef: 'Rev A',
    source: 'TP Bennett',
  },
];

// All floor plans indexed by job ID
export const mockFloorPlansByJob: Record<string, FloorPlan[]> = {
  'job-001': job5018FloorPlans,
  'job-002': job5019FloorPlans,
  'job-003': job5020FloorPlans,
  'job-lg-001': job5021FloorPlans,
};

// Get floor plans for a specific job
export function getFloorPlansForJob(jobId: string): FloorPlan[] {
  return mockFloorPlansByJob[jobId] || [];
}

// Get floor plans grouped by document type for a job
export function getFloorPlansGroupedByType(jobId: string): Record<DocumentType, FloorPlan[]> {
  const plans = getFloorPlansForJob(jobId);
  const grouped: Record<DocumentType, FloorPlan[]> = {
    floor_plan_ga: [],
    furniture_layout: [],
    power_data: [],
    reflected_ceiling: [],
    finishes: [],
    other: [],
  };

  for (const plan of plans) {
    grouped[plan.documentType].push(plan);
  }

  return grouped;
}

// Get all floor plans for a project (across all jobs)
export function getFloorPlansForProject(projectId: string): FloorPlan[] {
  // In production, this would query by project ID
  // For mock, we return based on project mapping
  if (projectId === 'proj-001') {
    return [...job5018FloorPlans, ...job5019FloorPlans, ...job5020FloorPlans];
  }
  if (projectId === 'proj-002') {
    return [...job5021FloorPlans];
  }
  return [];
}

// Get job IDs that have floor plans for a project
export function getJobsWithFloorPlans(projectId: string): string[] {
  if (projectId === 'proj-001') {
    return ['job-001', 'job-002', 'job-003'];
  }
  if (projectId === 'proj-002') {
    return ['job-lg-001'];
  }
  return [];
}

// Count total floor plans for a project
export function countFloorPlansForProject(projectId: string): number {
  const plans = getFloorPlansForProject(projectId);
  return plans.filter((p) => p.isCurrent).length;
}

// Mock uploaders for dropdown
export const UPLOADERS = ['Sarah M', 'Doug B', 'Tom H', 'Lisa J'];

// Common architect sources
export const COMMON_SOURCES = [
  'Gensler',
  'HLW',
  'TP Bennett',
  'Perkins&Will',
  'HOK',
  'Foster + Partners',
  'Client',
  'TFP',
  'Other',
];
