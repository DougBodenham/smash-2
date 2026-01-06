// Programme / Gantt Chart Types

import type { Job, Project } from './project';
import type { ProgrammeStage } from '@/config/programmeStages';

export interface ProgrammeTask {
  id: string;
  name: string;
  hasBar: boolean; // Whether task shows as a bar on timeline
  startWeek?: number; // Week offset from stage start
  duration?: number; // Duration in weeks
}

export interface ProgrammeStageInstance {
  stageId: number;
  name: string;
  color: string;
  startDate: Date;
  endDate: Date;
  duration: number; // in days
  durationWeeks: number;
  tasks: ProgrammeTask[];
  isExpanded: boolean;
  // For Stage 5, includes job bars
  jobs?: JobBar[];
}

export interface JobBar {
  job: Job;
  startDate: Date; // delivery_date - installation_duration
  endDate: Date; // delivery_date
  installationDays: number;
  isOutOfHours: boolean;
}

export interface ProgrammeData {
  projectId: string;
  projectStartDate: Date;
  stages: ProgrammeStageInstance[];
  totalDurationDays: number;
  projectEndDate: Date;
}

// Calculate installation start date
export function calculateInstallationStartDate(job: Job): Date | null {
  if (!job.deliveryDate) return null;

  const deliveryDate = new Date(job.deliveryDate);
  const duration = job.installationDuration || 1;
  const unit = job.installationDurationUnit || 'days';

  const daysToSubtract = unit === 'weeks' ? duration * 7 : duration;
  const startDate = new Date(deliveryDate);
  startDate.setDate(startDate.getDate() - daysToSubtract);

  return startDate;
}

// Get installation duration in days
export function getInstallationDurationInDays(job: Job): number {
  const duration = job.installationDuration || 1;
  const unit = job.installationDurationUnit || 'days';
  return unit === 'weeks' ? duration * 7 : duration;
}

// Calculate Stage 5 dates from jobs
export function calculateStage5Dates(jobs: Job[]): { startDate: Date | null; endDate: Date | null } {
  const jobsWithDelivery = jobs.filter(j => j.deliveryDate);
  if (jobsWithDelivery.length === 0) return { startDate: null, endDate: null };

  // Find earliest installation start
  let earliestStart: Date | null = null;
  let latestEnd: Date | null = null;

  for (const job of jobsWithDelivery) {
    const installStart = calculateInstallationStartDate(job);
    const deliveryDate = new Date(job.deliveryDate!);

    if (installStart) {
      if (!earliestStart || installStart < earliestStart) {
        earliestStart = installStart;
      }
    }

    if (!latestEnd || deliveryDate > latestEnd) {
      latestEnd = deliveryDate;
    }
  }

  // Add 2 weeks buffer at start for procurement lead time
  if (earliestStart) {
    earliestStart.setDate(earliestStart.getDate() - 14);
  }

  return { startDate: earliestStart, endDate: latestEnd };
}

// Create job bars for Stage 5
export function createJobBars(jobs: Job[]): JobBar[] {
  return jobs
    .filter(j => j.deliveryDate)
    .map(job => {
      const endDate = new Date(job.deliveryDate!);
      const startDate = calculateInstallationStartDate(job) || endDate;

      return {
        job,
        startDate,
        endDate,
        installationDays: getInstallationDurationInDays(job),
        isOutOfHours: job.installationType === 'out_of_hours',
      };
    })
    .sort((a, b) => a.startDate.getTime() - b.startDate.getTime());
}

// Add days to a date
export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

// Add weeks to a date
export function addWeeks(date: Date, weeks: number): Date {
  return addDays(date, weeks * 7);
}

// Get week number of year
export function getWeekNumber(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
}

// Get difference between two dates in days
export function getDaysDifference(start: Date, end: Date): number {
  const diffTime = end.getTime() - start.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

// Get difference between two dates in weeks
export function getWeeksDifference(start: Date, end: Date): number {
  return Math.ceil(getDaysDifference(start, end) / 7);
}

// Format date as "Mon DD"
export function formatDateShort(date: Date): string {
  return date.toLocaleDateString('en-GB', { month: 'short', day: 'numeric' });
}

// Get month name
export function getMonthName(date: Date): string {
  return date.toLocaleDateString('en-GB', { month: 'short' });
}

// Generate array of weeks between two dates
export function generateWeeksBetween(start: Date, end: Date): Date[] {
  const weeks: Date[] = [];
  const current = new Date(start);

  // Start from Monday of the week
  const dayOfWeek = current.getDay();
  const daysToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  current.setDate(current.getDate() + daysToMonday);

  while (current <= end) {
    weeks.push(new Date(current));
    current.setDate(current.getDate() + 7);
  }

  return weeks;
}

// Generate array of months between two dates
export function generateMonthsBetween(start: Date, end: Date): { month: string; year: number; weeks: number }[] {
  const months: { month: string; year: number; weeks: number }[] = [];
  const current = new Date(start.getFullYear(), start.getMonth(), 1);

  while (current <= end) {
    const monthStart = new Date(current);
    const monthEnd = new Date(current.getFullYear(), current.getMonth() + 1, 0);

    // Count weeks that fall in this month within our range
    const effectiveStart = monthStart < start ? start : monthStart;
    const effectiveEnd = monthEnd > end ? end : monthEnd;
    const weeks = Math.max(1, Math.ceil(getDaysDifference(effectiveStart, effectiveEnd) / 7));

    months.push({
      month: getMonthName(current),
      year: current.getFullYear(),
      weeks,
    });

    current.setMonth(current.getMonth() + 1);
  }

  return months;
}
