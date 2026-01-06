// Schedule Data Store
// Manages synchronization between project jobs and master schedule headings

import { QuoteRow, HeadingRow, LineItemRow } from '@/types/quote';
import { Job, Project } from '@/types/project';
import { mockProjects } from './mockProjects';

const generateId = () => Math.random().toString(36).substring(2, 9);

// In-memory store for schedule data (keyed by project ID)
const scheduleStore: Record<string, QuoteRow[]> = {};

// Get schedule rows for a project
export function getScheduleRows(projectId: string): QuoteRow[] {
  return scheduleStore[projectId] || [];
}

// Save schedule rows for a project
export function saveScheduleRows(projectId: string, rows: QuoteRow[]): void {
  scheduleStore[projectId] = rows;
}

// Check if a project has a master schedule
export function hasMasterSchedule(projectId: string): boolean {
  const rows = scheduleStore[projectId];
  return rows && rows.length > 0;
}

// Get headings from schedule
export function getScheduleHeadings(projectId: string): HeadingRow[] {
  const rows = scheduleStore[projectId] || [];
  return rows.filter((row): row is HeadingRow => row.type === 'heading');
}

// Get line items under a specific heading (by jobNumber or jobId)
export function getLineItemsForJob(projectId: string, jobNumber: string): LineItemRow[] {
  const rows = scheduleStore[projectId] || [];
  const lineItems: LineItemRow[] = [];
  let currentHeadingJobNumber: string | null = null;

  for (const row of rows) {
    if (row.type === 'heading') {
      currentHeadingJobNumber = row.jobNumber;
    } else if (row.type === 'lineItem' && currentHeadingJobNumber === jobNumber) {
      lineItems.push(row);
    }
  }

  return lineItems;
}

// Count line items under each job heading
export function getJobLineItemCounts(projectId: string): Record<string, number> {
  const rows = scheduleStore[projectId] || [];
  const counts: Record<string, number> = {};
  let currentHeadingJobNumber: string | null = null;

  for (const row of rows) {
    if (row.type === 'heading') {
      currentHeadingJobNumber = row.jobNumber;
      if (currentHeadingJobNumber && !counts[currentHeadingJobNumber]) {
        counts[currentHeadingJobNumber] = 0;
      }
    } else if (row.type === 'lineItem' && currentHeadingJobNumber) {
      counts[currentHeadingJobNumber] = (counts[currentHeadingJobNumber] || 0) + 1;
    }
  }

  return counts;
}

// Calculate job value from schedule line items
export function calculateJobValueFromSchedule(projectId: string, jobNumber: string): { value: number; marginPercent: number } {
  const lineItems = getLineItemsForJob(projectId, jobNumber);

  if (lineItems.length === 0) {
    return { value: 0, marginPercent: 0 };
  }

  let totalValue = 0;
  let totalCost = 0;

  for (const item of lineItems) {
    const netPrice = item.listPrice * (1 - item.discount / 100);
    const netCostSelling = netPrice * item.exchangeRate;
    const itemTotal = item.unitPrice * item.quantity;

    totalValue += itemTotal;
    totalCost += netCostSelling * item.quantity;
  }

  const marginPercent = totalValue > 0 ? ((totalValue - totalCost) / totalValue) * 100 : 0;

  return { value: totalValue, marginPercent };
}

// Create headings from project jobs (pre-populate when no schedule exists)
export function createHeadingsFromJobs(project: Project): HeadingRow[] {
  return project.jobs.map((job) => ({
    id: generateId(),
    type: 'heading' as const,
    jobNumber: job.jobNumber,
    title: job.jobName,
    jobId: job.id,
  }));
}

// Sync a heading change to the job record
export function syncHeadingToJob(projectId: string, heading: HeadingRow): Job | null {
  const project = mockProjects.find((p) => p.id === projectId);
  if (!project) return null;

  // Find job by jobId or jobNumber
  let job = heading.jobId
    ? project.jobs.find((j) => j.id === heading.jobId)
    : project.jobs.find((j) => j.jobNumber === heading.jobNumber);

  if (job) {
    // Update existing job
    job.jobNumber = heading.jobNumber;
    job.jobName = heading.title;
    job.scheduleHeadingId = heading.id;
    return job;
  }

  // Create new job from heading
  const newJob: Job = {
    id: generateId(),
    jobNumber: heading.jobNumber,
    jobName: heading.title,
    value: 0,
    marginPercent: 30, // Default margin
    projectId,
    scheduleHeadingId: heading.id,
  };

  project.jobs.push(newJob);
  return newJob;
}

// Create a heading from a job (when job is created in Project Hub)
export function createHeadingFromJob(job: Job): HeadingRow {
  return {
    id: generateId(),
    type: 'heading',
    jobNumber: job.jobNumber,
    title: job.jobName,
    jobId: job.id,
  };
}

// Add heading to project schedule
export function addHeadingToSchedule(projectId: string, heading: HeadingRow): void {
  if (!scheduleStore[projectId]) {
    scheduleStore[projectId] = [];
  }
  scheduleStore[projectId].push(heading);
}

// Remove heading from schedule (keeps line items orphaned or removes them)
export function removeHeadingFromSchedule(
  projectId: string,
  headingId: string,
  removeLineItems: boolean = false
): void {
  const rows = scheduleStore[projectId];
  if (!rows) return;

  const headingIndex = rows.findIndex((r) => r.id === headingId);
  if (headingIndex === -1) return;

  if (removeLineItems) {
    // Find the next heading index
    let nextHeadingIndex = rows.length;
    for (let i = headingIndex + 1; i < rows.length; i++) {
      if (rows[i].type === 'heading') {
        nextHeadingIndex = i;
        break;
      }
    }
    // Remove heading and all rows until next heading
    rows.splice(headingIndex, nextHeadingIndex - headingIndex);
  } else {
    // Just remove the heading row
    rows.splice(headingIndex, 1);
  }
}

// Get jobs with their schedule status
export function getJobsWithScheduleStatus(projectId: string): (Job & { lineItemCount: number; hasHeading: boolean })[] {
  const project = mockProjects.find((p) => p.id === projectId);
  if (!project) return [];

  const headings = getScheduleHeadings(projectId);
  const lineItemCounts = getJobLineItemCounts(projectId);

  return project.jobs.map((job) => {
    const heading = headings.find(
      (h) => h.jobId === job.id || h.jobNumber === job.jobNumber
    );

    return {
      ...job,
      hasHeading: !!heading,
      lineItemCount: lineItemCounts[job.jobNumber] || 0,
    };
  });
}

// Initialize schedule with headings from jobs if empty
export function initializeScheduleFromJobs(projectId: string): QuoteRow[] {
  const existing = scheduleStore[projectId];
  if (existing && existing.length > 0) {
    return existing;
  }

  const project = mockProjects.find((p) => p.id === projectId);
  if (!project || project.jobs.length === 0) {
    return [];
  }

  // Create headings from jobs
  const headings = createHeadingsFromJobs(project);
  scheduleStore[projectId] = headings;

  return headings;
}
