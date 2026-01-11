'use client';

import { useState, useMemo, useRef, useEffect } from 'react';
import Link from 'next/link';
import { Project, Job, ProjectStatus } from '@/types/project';
import { NewJobModal } from './NewJobModal';
import {
  getJobLineItemCounts,
  getScheduleHeadings,
  hasMasterSchedule as checkHasMasterSchedule,
  calculateJobValueFromSchedule,
} from '@/data/scheduleStore';
import { getPOsForJob } from '@/data/poStore';
import { PurchaseOrder, PO_CURRENCY_SYMBOLS, formatPODate } from '@/types/purchaseOrder';
import { ProgrammeView } from './ProgrammeView';
import { MoodboardView } from './MoodboardView';
import { TasksView, getIncompleteTaskCount } from './TasksView';
import { FloorPlansView } from './FloorPlansView';
import { ResourceSchedule } from './ResourceSchedule';
import {
  useProject,
  useSubsidiaries,
  useBudgets,
  useUpdateProject,
  useUpdateJob,
  useCreateJob,
  useProjectQuotes,
  type ProjectWithDetails,
} from '@/hooks/useProjects';
import {
  useProjectLivingBudgets,
  useCreateLivingBudget,
} from '@/hooks/useLivingBudget';

// Format currency
const formatCurrency = (value: number): string => {
  return `£${value.toLocaleString('en-GB', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
};

// Format date - compact format "15 Jan 26"
const formatDate = (dateStr: string | undefined): string => {
  if (!dateStr) return '—';
  const date = new Date(dateStr);
  const day = date.getDate();
  const month = date.toLocaleDateString('en-GB', { month: 'short' });
  const year = date.getFullYear().toString().slice(-2);
  return `${day} ${month} ${year}`;
};

// Convert date string to input format (YYYY-MM-DD)
const toInputFormat = (dateStr: string | undefined): string => {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return date.toISOString().split('T')[0];
};

// Get date status for colour coding
const getDateStatus = (dateStr: string | undefined): 'past' | 'soon' | 'normal' => {
  if (!dateStr) return 'normal';
  const date = new Date(dateStr);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((date.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return 'past';
  if (diffDays <= 7) return 'soon';
  return 'normal';
};

// Get latest delivery date from project jobs
const getProjectDeliveryDate = (project: Project): string | undefined => {
  const dates = project.jobs
    .map((j) => j.deliveryDate)
    .filter((d): d is string => !!d)
    .sort((a, b) => new Date(b).getTime() - new Date(a).getTime());
  return dates[0];
};

// Date colors for status
const dateColors = {
  past: { bg: '#fef2f2', color: '#dc2626' },
  soon: { bg: '#fffbeb', color: '#d97706' },
  normal: { bg: 'transparent', color: '#6b7280' },
};

// Status options
const STATUS_OPTIONS: { value: ProjectStatus; label: string; color: string }[] = [
  { value: 'pipeline', label: 'Pipeline', color: '#7c3aed' },
  { value: 'appointed', label: 'Appointed', color: '#0891b2' },
  { value: 'won', label: 'Won', color: '#059669' },
  { value: 'delivered', label: 'Delivered', color: '#6b7280' },
];

// Subsidiary options will now be fetched from Supabase

// Tab type
type TabId = 'overview' | 'budgets' | 'options' | 'programme' | 'resources' | 'moodboard' | 'tasks' | 'floor-plans' | 'quotes' | 'purchasing' | 'delivery' | 'invoicing';

interface Tab {
  id: TabId;
  label: string;
  disabled?: boolean;
  showCount?: boolean; // For tasks tab
}

const TABS: Tab[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'budgets', label: 'Budgets' },
  { id: 'options', label: 'Options' },
  { id: 'programme', label: 'Programme' },
  { id: 'resources', label: 'Resources' },
  { id: 'moodboard', label: 'Moodboard' },
  { id: 'tasks', label: 'Tasks', showCount: true },
  { id: 'floor-plans', label: 'Floor Plans' },
  { id: 'quotes', label: 'Quotes' },
  { id: 'purchasing', label: 'Purchasing' },
  { id: 'delivery', label: 'Delivery', disabled: true },
  { id: 'invoicing', label: 'Invoicing', disabled: true },
];

// Editable Date Component
function EditableDate({
  value,
  onChange,
  placeholder = '—',
}: {
  value: string | undefined;
  onChange: (newDate: string) => void;
  placeholder?: string;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(toInputFormat(value));
  const inputRef = useRef<HTMLInputElement>(null);
  const dateStatus = getDateStatus(value);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isEditing]);

  useEffect(() => {
    setEditValue(toInputFormat(value));
  }, [value]);

  const handleSave = () => {
    setIsEditing(false);
    if (editValue) {
      onChange(editValue);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSave();
    } else if (e.key === 'Escape') {
      setIsEditing(false);
      setEditValue(toInputFormat(value));
    }
  };

  if (isEditing) {
    return (
      <input
        ref={inputRef}
        type="date"
        value={editValue}
        onChange={(e) => setEditValue(e.target.value)}
        onBlur={handleSave}
        onKeyDown={handleKeyDown}
        className="text-xs px-1 py-0.5 border border-gray-300 rounded w-28 focus:outline-none focus:ring-1 focus:ring-green-500 focus:border-green-500"
        onClick={(e) => e.stopPropagation()}
      />
    );
  }

  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
        setIsEditing(true);
      }}
      className="group relative text-xs px-2 py-1 rounded transition-all hover:ring-1 hover:ring-gray-300"
      style={{
        backgroundColor: dateColors[dateStatus].bg,
        color: dateColors[dateStatus].color,
      }}
    >
      {value ? formatDate(value) : placeholder}
      <svg
        xmlns="http://www.w3.org/2000/svg"
        className="h-3 w-3 absolute -right-0.5 -top-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
        style={{ color: '#6b7280' }}
        viewBox="0 0 20 20"
        fill="currentColor"
      >
        <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
      </svg>
    </button>
  );
}

// Jobs Table Component
function JobsTable({
  jobs,
  projectId,
  onJobDateChange,
}: {
  jobs: Job[];
  projectId: string;
  onJobDateChange: (jobId: string, field: 'deliveryDate' | 'orderCloseDate', value: string) => void;
}) {
  // Get schedule line item counts for each job
  const lineItemCounts = useMemo(() => getJobLineItemCounts(projectId), [projectId]);
  const headings = useMemo(() => getScheduleHeadings(projectId), [projectId]);

  // Check if job has a heading in the schedule
  const hasHeading = (job: Job) => {
    return headings.some(h => h.jobId === job.id || h.jobNumber === job.jobNumber);
  };

  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
      {/* Table Header */}
      <div className="grid grid-cols-14 gap-3 px-4 py-3 bg-gray-50 border-b border-gray-200 text-xs font-medium uppercase tracking-wide text-gray-500">
        <div className="col-span-2">Job #</div>
        <div className="col-span-2">Name</div>
        <div className="col-span-2 text-right">Value</div>
        <div className="col-span-1 text-right">Margin</div>
        <div className="col-span-2 text-center">Schedule</div>
        <div className="col-span-2 text-right">Delivery</div>
        <div className="col-span-2 text-right">Close</div>
        <div className="col-span-1"></div>
      </div>

      {/* Table Body */}
      {jobs.map((job) => {
        const itemCount = lineItemCounts[job.jobNumber] || 0;
        const jobHasHeading = hasHeading(job);
        // Calculate value from schedule if there are line items
        const scheduleValue = itemCount > 0 ? calculateJobValueFromSchedule(projectId, job.jobNumber) : null;
        const displayValue = scheduleValue?.value || job.value;
        const displayMargin = scheduleValue?.marginPercent || job.marginPercent;

        return (
          <div
            key={job.id}
            className="grid grid-cols-14 gap-3 px-4 py-3 border-b border-gray-100 last:border-b-0 hover:bg-gray-50 transition-colors items-center"
          >
            <div className="col-span-2">
              <Link href={`/job/${job.id}`} className="hover:underline">
                <span className="text-sm font-mono px-2 py-1 rounded" style={{ backgroundColor: '#f3f4f6', color: '#374151' }}>
                  {job.jobNumber}
                </span>
              </Link>
            </div>
            <div className="col-span-2">
              <Link href={`/job/${job.id}`} className="text-sm text-gray-700 truncate hover:underline block">
                {job.jobName}
              </Link>
            </div>
            <div className="col-span-2 text-right text-sm font-medium" style={{ color: '#100c08' }}>
              {formatCurrency(displayValue)}
              {scheduleValue && (
                <span className="text-xs text-gray-400 ml-1" title="Calculated from schedule">*</span>
              )}
            </div>
            <div className="col-span-1 text-right">
              <span
                className="text-sm font-medium"
                style={{
                  color: displayMargin >= 30 ? '#166534' : displayMargin >= 25 ? '#92400e' : '#dc2626',
                }}
              >
                {displayMargin.toFixed(1)}%
              </span>
            </div>
            <div className="col-span-2 text-center">
              {itemCount > 0 ? (
                <span className="text-xs px-2 py-1 rounded-full" style={{ backgroundColor: '#dcfce7', color: '#166534' }}>
                  {itemCount} item{itemCount !== 1 ? 's' : ''}
                </span>
              ) : jobHasHeading ? (
                <span className="text-xs text-gray-400">Empty heading</span>
              ) : (
                <span className="text-xs text-gray-400">No items yet</span>
              )}
            </div>
            <div className="col-span-2 text-right">
              <EditableDate
                value={job.deliveryDate}
                onChange={(newDate) => onJobDateChange(job.id, 'deliveryDate', newDate)}
              />
            </div>
            <div className="col-span-2 text-right">
              <EditableDate
                value={job.orderCloseDate}
                onChange={(newDate) => onJobDateChange(job.id, 'orderCloseDate', newDate)}
              />
            </div>
            <div className="col-span-1 text-right">
              <Link
                href={`/quote/${projectId}`}
                className="text-xs px-2 py-1 rounded text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition-colors"
                title="Edit in Master Schedule"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 inline" viewBox="0 0 20 20" fill="currentColor">
                  <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                </svg>
              </Link>
            </div>
          </div>
        );
      })}

      {jobs.length === 0 && (
        <div className="py-8 text-center text-gray-500 text-sm">
          No jobs in this project yet
        </div>
      )}
    </div>
  );
}

// Overview Tab Content
function OverviewTab({
  project,
  onJobDateChange,
  onAddJob,
}: {
  project: Project;
  onJobDateChange: (jobId: string, field: 'deliveryDate' | 'orderCloseDate', value: string) => void;
  onAddJob: () => void;
}) {
  return (
    <div className="space-y-6">
      {/* Jobs Section */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold" style={{ color: '#100c08' }}>
            Jobs
          </h3>
          <button
            onClick={onAddJob}
            className="px-3 py-1.5 text-sm font-medium rounded-md transition-colors"
            style={{ color: '#285742', backgroundColor: 'rgba(40, 87, 66, 0.1)' }}
            onMouseOver={(e) => (e.currentTarget.style.backgroundColor = 'rgba(40, 87, 66, 0.2)')}
            onMouseOut={(e) => (e.currentTarget.style.backgroundColor = 'rgba(40, 87, 66, 0.1)')}
          >
            + Add Job
          </button>
        </div>
        <JobsTable jobs={project.jobs} projectId={project.id} onJobDateChange={onJobDateChange} />
      </div>
    </div>
  );
}

// Quotes Tab Content
function QuotesTab({ project, hasMasterSchedule }: { project: Project; hasMasterSchedule: boolean }) {
  const { quotes, loading } = useProjectQuotes(project.id);

  // Separate project-level quotes (no job_id) and job-level quotes
  // Project-level includes Living Budget quotes AND direct project quotes
  const projectLevelQuotes = quotes.filter(q => !q.jobId);
  const jobLevelQuotes = quotes.filter(q => q.jobId);

  const statusColors: Record<string, { bg: string; color: string }> = {
    Draft: { bg: '#f3f4f6', color: '#6b7280' },
    Issued: { bg: '#dbeafe', color: '#1d4ed8' },
    Accepted: { bg: '#dcfce7', color: '#166534' },
    Declined: { bg: '#fef2f2', color: '#dc2626' },
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-gray-500">Loading quotes...</div>
      </div>
    );
  }

  // If no quotes exist, show prompt with Create Quote button
  if (quotes.length === 0 && !hasMasterSchedule) {
    return (
      <div className="bg-white rounded-lg border border-gray-200 p-8 text-center">
        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gray-100 flex items-center justify-center">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        </div>
        <h3 className="text-lg font-semibold text-gray-700 mb-2">No Quotes Yet</h3>
        <p className="text-sm text-gray-500 mb-6 max-w-md mx-auto">
          Create a project quote, a Living Budget to generate a Master Schedule quote, or create quotes for individual jobs.
        </p>
        <Link
          href={`/quote/new?projectId=${project.id}`}
          className="inline-flex items-center px-4 py-2 text-sm font-medium text-white rounded-md transition-colors"
          style={{ backgroundColor: '#285742' }}
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Create Quote
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with Create Quote button */}
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold" style={{ color: '#100c08' }}>Quotes</h2>
        <Link
          href={`/quote/new?projectId=${project.id}`}
          className="inline-flex items-center px-4 py-2 text-sm font-medium text-white rounded-md transition-colors"
          style={{ backgroundColor: '#285742' }}
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Create Quote
        </Link>
      </div>

      {/* Project-Level Quotes */}
      {projectLevelQuotes.length > 0 && (
        <div>
          <h3 className="text-lg font-semibold mb-4" style={{ color: '#100c08' }}>
            Project Quotes
          </h3>
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            {/* Table Header */}
            <div className="grid grid-cols-12 gap-4 px-4 py-3 bg-gray-50 border-b border-gray-200 text-xs font-medium uppercase tracking-wide text-gray-500">
              <div className="col-span-3">Reference</div>
              <div className="col-span-2">Version</div>
              <div className="col-span-2">Status</div>
              <div className="col-span-2">Value</div>
              <div className="col-span-3 text-right">Actions</div>
            </div>

            {/* Table Body */}
            {projectLevelQuotes.map((quote) => (
              <div
                key={quote.id}
                className="grid grid-cols-12 gap-4 px-4 py-3 border-b border-gray-100 last:border-b-0 items-center"
              >
                <div className="col-span-3">
                  <span className="text-sm font-mono px-2 py-1 rounded" style={{ backgroundColor: '#f3f4f6', color: '#374151' }}>
                    {quote.quoteReference}
                  </span>
                </div>
                <div className="col-span-2 text-sm text-gray-700">
                  v{quote.version}
                </div>
                <div className="col-span-2">
                  <span
                    className="text-xs px-2 py-1 rounded-full font-medium"
                    style={{
                      backgroundColor: statusColors[quote.status]?.bg || '#f3f4f6',
                      color: statusColors[quote.status]?.color || '#6b7280',
                    }}
                  >
                    {quote.status}
                  </span>
                </div>
                <div className="col-span-2 text-sm font-medium" style={{ color: '#285742' }}>
                  {formatCurrency(quote.value)}
                </div>
                <div className="col-span-3 text-right space-x-2">
                  <Link
                    href={`/quote/${quote.id}`}
                    className="text-xs px-3 py-1 rounded font-medium transition-colors inline-block"
                    style={{ color: '#285742', backgroundColor: 'rgba(40, 87, 66, 0.1)' }}
                  >
                    View Quote
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Job-Level Quotes */}
      {jobLevelQuotes.length > 0 && (
        <div>
          <h3 className="text-lg font-semibold mb-4" style={{ color: '#100c08' }}>
            Job Quotes
          </h3>
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            {/* Table Header */}
            <div className="grid grid-cols-12 gap-4 px-4 py-3 bg-gray-50 border-b border-gray-200 text-xs font-medium uppercase tracking-wide text-gray-500">
              <div className="col-span-3">Reference</div>
              <div className="col-span-2">Version</div>
              <div className="col-span-2">Status</div>
              <div className="col-span-2">Value</div>
              <div className="col-span-3 text-right">Actions</div>
            </div>

            {/* Table Body */}
            {jobLevelQuotes.map((quote) => (
              <div
                key={quote.id}
                className="grid grid-cols-12 gap-4 px-4 py-3 border-b border-gray-100 last:border-b-0 items-center"
              >
                <div className="col-span-3">
                  <span className="text-sm font-mono px-2 py-1 rounded" style={{ backgroundColor: '#f3f4f6', color: '#374151' }}>
                    {quote.quoteReference}
                  </span>
                </div>
                <div className="col-span-2 text-sm text-gray-700">
                  v{quote.version}
                </div>
                <div className="col-span-2">
                  <span
                    className="text-xs px-2 py-1 rounded-full font-medium"
                    style={{
                      backgroundColor: statusColors[quote.status]?.bg || '#f3f4f6',
                      color: statusColors[quote.status]?.color || '#6b7280',
                    }}
                  >
                    {quote.status}
                  </span>
                </div>
                <div className="col-span-2 text-sm font-medium" style={{ color: '#285742' }}>
                  {formatCurrency(quote.value)}
                </div>
                <div className="col-span-3 text-right space-x-2">
                  <Link
                    href={`/quote/${quote.id}`}
                    className="text-xs px-3 py-1 rounded font-medium transition-colors inline-block"
                    style={{ color: '#285742', backgroundColor: 'rgba(40, 87, 66, 0.1)' }}
                  >
                    View Quote
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// Budgets Tab Content
function BudgetsTab({ project }: { project: Project }) {
  const { budgets: rawBudgets, loading: budgetsLoading } = useBudgets(project.id);
  const { budgets: livingBudgets, loading: livingLoading } = useProjectLivingBudgets(project.id);
  const { createBudget: createLivingBudget, creating: creatingLiving } = useCreateLivingBudget();
  const [showTypeSelector, setShowTypeSelector] = useState(false);

  // Transform workplace budgets to match the expected format
  const workplaceBudgets = useMemo(() => rawBudgets.map(b => ({
    id: b.id,
    title: b.name,
    type: b.budgetType as 'standard' | 'multi-floor',
    category: 'workplace' as const,
    status: b.status.toLowerCase() as 'draft' | 'issued' | 'approved',
    updatedAt: b.updatedAt,
  })), [rawBudgets]);

  // Transform living budgets to match the expected format
  const apartmentBudgets = useMemo(() => livingBudgets.map(b => ({
    id: b.id,
    title: b.name,
    type: 'apartment' as const,
    category: 'living' as const,
    status: b.status.toLowerCase() as 'draft' | 'issued' | 'approved',
    updatedAt: b.updated_at,
  })), [livingBudgets]);

  // Combine all budgets
  const allBudgets = useMemo(() => [...workplaceBudgets, ...apartmentBudgets], [workplaceBudgets, apartmentBudgets]);

  const statusColors = {
    draft: { bg: '#f3f4f6', color: '#6b7280' },
    issued: { bg: '#dbeafe', color: '#1d4ed8' },
    approved: { bg: '#dcfce7', color: '#166534' },
  };

  const typeColors: Record<string, { bg: string; color: string }> = {
    standard: { bg: '#f3e8ff', color: '#7c3aed' },
    'multi-floor': { bg: '#dbeafe', color: '#1e40af' },
    apartment: { bg: '#fef3c7', color: '#92400e' },
  };

  const isLoading = budgetsLoading || livingLoading;

  // Handle creating a new apartment budget
  const handleCreateApartmentBudget = async () => {
    const result = await createLivingBudget(project.id);
    if (result) {
      // Redirect to the new budget
      window.location.href = `/living-budget/${result.id}`;
    }
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="bg-white rounded-lg border border-gray-200 p-8 text-center">
        <div className="animate-spin w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full mx-auto mb-4"></div>
        <p className="text-gray-500">Loading budgets...</p>
      </div>
    );
  }

  if (allBudgets.length === 0 && !showTypeSelector) {
    return (
      <div className="bg-white rounded-lg border border-gray-200 p-8 text-center">
        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-purple-50 flex items-center justify-center">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-purple-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
          </svg>
        </div>
        <h3 className="text-lg font-semibold text-gray-700 mb-2">No Budgets Yet</h3>
        <p className="text-sm text-gray-500 mb-6 max-w-md mx-auto">
          Create an early-stage budget to estimate project costs with Bronze, Silver, and Gold pricing tiers.
        </p>
        <button
          onClick={() => setShowTypeSelector(true)}
          className="inline-flex items-center px-5 py-2.5 text-sm font-medium rounded-lg transition-colors"
          style={{ backgroundColor: '#7c3aed', color: '#ffffff' }}
          onMouseOver={(e) => (e.currentTarget.style.backgroundColor = '#6d28d9')}
          onMouseOut={(e) => (e.currentTarget.style.backgroundColor = '#7c3aed')}
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-2" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
          </svg>
          New Budget
        </button>
      </div>
    );
  }

  // Budget type selector modal
  if (showTypeSelector) {
    return (
      <div className="bg-white rounded-lg border border-gray-200 p-8">
        <h3 className="text-lg font-semibold text-gray-800 mb-6 text-center">Select Budget Type</h3>
        <div className="grid grid-cols-3 gap-6 max-w-3xl mx-auto">
          <Link
            href={`/budget/new-standard-${project.id}`}
            className="p-6 rounded-lg border-2 border-gray-200 hover:border-purple-400 transition-colors text-center group"
          >
            <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-purple-100 flex items-center justify-center group-hover:bg-purple-200 transition-colors">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-purple-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <h4 className="font-semibold text-gray-800 mb-2">Standard Budget</h4>
            <p className="text-sm text-gray-500">Single location with collapsible sections for different areas</p>
          </Link>
          <Link
            href={`/budget/new-multifloor-${project.id}`}
            className="p-6 rounded-lg border-2 border-gray-200 hover:border-blue-400 transition-colors text-center group"
          >
            <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-blue-100 flex items-center justify-center group-hover:bg-blue-200 transition-colors">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
            </div>
            <h4 className="font-semibold text-gray-800 mb-2">Multi-Floor Budget</h4>
            <p className="text-sm text-gray-500">Multiple floors with quantities spread across floor columns</p>
          </Link>
          <button
            onClick={handleCreateApartmentBudget}
            disabled={creatingLiving}
            className="p-6 rounded-lg border-2 border-gray-200 hover:border-amber-400 transition-colors text-center group disabled:opacity-50"
          >
            <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-amber-100 flex items-center justify-center group-hover:bg-amber-200 transition-colors">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
              </svg>
            </div>
            <h4 className="font-semibold text-gray-800 mb-2">Apartment Budget</h4>
            <p className="text-sm text-gray-500">{creatingLiving ? 'Creating...' : 'Residential units with typology grid for BTR/PBSA projects'}</p>
          </button>
        </div>
        <div className="text-center mt-6">
          <button
            onClick={() => setShowTypeSelector(false)}
            className="text-sm text-gray-500 hover:text-gray-700"
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with New Budget button */}
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold" style={{ color: '#100c08' }}>
          Project Budgets
        </h3>
        <button
          onClick={() => setShowTypeSelector(true)}
          className="px-3 py-1.5 text-sm font-medium rounded-md transition-colors"
          style={{ color: '#7c3aed', backgroundColor: 'rgba(124, 58, 237, 0.1)' }}
          onMouseOver={(e) => (e.currentTarget.style.backgroundColor = 'rgba(124, 58, 237, 0.2)')}
          onMouseOut={(e) => (e.currentTarget.style.backgroundColor = 'rgba(124, 58, 237, 0.1)')}
        >
          + New Budget
        </button>
      </div>

      {/* Budgets Table */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="grid grid-cols-12 gap-4 px-4 py-3 bg-gray-50 border-b border-gray-200 text-xs font-medium uppercase tracking-wide text-gray-500">
          <div className="col-span-4">Budget Name</div>
          <div className="col-span-2">Type</div>
          <div className="col-span-2">Status</div>
          <div className="col-span-2">Last Updated</div>
          <div className="col-span-2 text-right">Actions</div>
        </div>

        {allBudgets.map((budget) => {
          const budgetUrl = budget.category === 'living' ? `/living-budget/${budget.id}` : `/budget/${budget.id}`;
          const typeLabel = budget.type === 'multi-floor' ? 'Multi-Floor' : budget.type === 'apartment' ? 'Apartment' : 'Standard';

          return (
            <Link
              key={budget.id}
              href={budgetUrl}
              className="grid grid-cols-12 gap-4 px-4 py-3 border-b border-gray-100 last:border-b-0 items-center hover:bg-purple-50 transition-colors"
            >
              <div className="col-span-4">
                <span className="text-sm font-medium text-gray-800">{budget.title}</span>
              </div>
              <div className="col-span-2">
                <span
                  className="text-xs px-2 py-1 rounded-full font-medium"
                  style={{
                    backgroundColor: typeColors[budget.type]?.bg || '#f3f4f6',
                    color: typeColors[budget.type]?.color || '#6b7280',
                  }}
                >
                  {typeLabel}
                </span>
              </div>
              <div className="col-span-2">
                <span
                  className="text-xs px-2 py-1 rounded-full font-medium capitalize"
                  style={{
                    backgroundColor: statusColors[budget.status]?.bg || '#f3f4f6',
                    color: statusColors[budget.status]?.color || '#6b7280',
                  }}
                >
                  {budget.status}
                </span>
              </div>
              <div className="col-span-2 text-sm text-gray-500">
                {formatDate(budget.updatedAt)}
              </div>
              <div className="col-span-2 text-right">
                <span
                  className="text-xs px-3 py-1 rounded font-medium transition-colors"
                  style={{ color: budget.category === 'living' ? '#92400e' : '#7c3aed' }}
                >
                  Edit →
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

// Options Tab - Shows product options boards for budgets
function OptionsTab({ project }: { project: Project }) {
  const { budgets, loading } = useBudgets(project.id);

  const statusColors: Record<string, { bg: string; color: string }> = {
    draft: { bg: '#f3f4f6', color: '#6b7280' },
    in_progress: { bg: '#dbeafe', color: '#1d4ed8' },
    complete: { bg: '#dcfce7', color: '#166534' },
    approved: { bg: '#fef3c7', color: '#92400e' },
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-gray-500">Loading options boards...</div>
      </div>
    );
  }

  if (budgets.length === 0) {
    return (
      <div className="bg-white rounded-lg border border-gray-200 p-8 text-center">
        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gray-100 flex items-center justify-center">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
          </svg>
        </div>
        <h3 className="text-lg font-semibold text-gray-700 mb-2">No Product Options Boards Yet</h3>
        <p className="text-sm text-gray-500 mb-4">
          Create a budget first, then use the &quot;Product Options&quot; button to start selecting products.
        </p>
        <Link
          href={`/budget/new-standard-${project.id}`}
          className="inline-flex items-center px-4 py-2 text-sm font-medium text-white rounded-md transition-colors"
          style={{ backgroundColor: '#7c3aed' }}
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Create Budget
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold" style={{ color: '#100c08' }}>Product Options</h2>
        <p className="text-sm text-gray-500">Select products for each budget item across Bronze, Silver, and Gold tiers</p>
      </div>

      {/* Options Boards Table */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="grid grid-cols-12 gap-4 px-4 py-3 bg-gray-50 border-b border-gray-200 text-xs font-medium uppercase tracking-wide text-gray-500">
          <div className="col-span-4">Budget</div>
          <div className="col-span-2">Status</div>
          <div className="col-span-3">Progress</div>
          <div className="col-span-3 text-right">Actions</div>
        </div>

        {budgets.map((budget) => {
          // For now, we show all budgets and link to their options board
          // The board will be created automatically when first accessed
          return (
            <div
              key={budget.id}
              className="grid grid-cols-12 gap-4 px-4 py-3 border-b border-gray-100 last:border-b-0 items-center hover:bg-gray-50 transition-colors"
            >
              <div className="col-span-4">
                <span className="text-sm font-medium text-gray-800">{budget.name}</span>
                <span className="block text-xs text-gray-400 mt-0.5">
                  {budget.budgetType === 'multi-floor' ? 'Multi-Floor' : 'Standard'} Budget
                </span>
              </div>
              <div className="col-span-2">
                <span
                  className="text-xs px-2 py-1 rounded-full font-medium"
                  style={{
                    backgroundColor: statusColors['draft']?.bg || '#f3f4f6',
                    color: statusColors['draft']?.color || '#6b7280',
                  }}
                >
                  Ready
                </span>
              </div>
              <div className="col-span-3">
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-green-500 transition-all"
                      style={{ width: '0%' }}
                    />
                  </div>
                  <span className="text-xs text-gray-500">—</span>
                </div>
              </div>
              <div className="col-span-3 text-right">
                <Link
                  href={`/options-board/${budget.id}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-md transition-colors"
                  style={{ backgroundColor: '#0D5C4B', color: '#ffffff' }}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                  </svg>
                  Select Products
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      {/* Help text */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <div className="flex gap-3">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-blue-500 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div className="text-sm text-blue-800">
            <p className="font-medium mb-1">How Product Options Work</p>
            <p className="text-blue-600">
              For each budget item, you can select specific products at Bronze, Silver, and Gold price points.
              Once you&apos;ve made your selections, choose a preferred option for each item and generate a quote.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// Purchasing Tab - Shows all POs for the project
function PurchasingTab({ project }: { project: Project }) {
  // Get all POs for all jobs in this project
  const projectPOs = useMemo(() => {
    const allPOs: Array<PurchaseOrder & { jobName: string }> = [];
    for (const job of project.jobs) {
      const jobPOs = getPOsForJob(job.jobNumber);
      for (const po of jobPOs) {
        allPOs.push({ ...po, jobName: job.jobName });
      }
    }
    return allPOs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [project.jobs]);

  // Status colors
  const statusColors: Record<string, { bg: string; color: string }> = {
    draft: { bg: '#f3f4f6', color: '#6b7280' },
    sent: { bg: '#dbeafe', color: '#1d4ed8' },
    acknowledged: { bg: '#fef3c7', color: '#92400e' },
    received: { bg: '#dcfce7', color: '#166534' },
  };

  // Format currency with symbol
  const formatPOCurrency = (value: number, currency: string): string => {
    const symbol = PO_CURRENCY_SYMBOLS[currency as keyof typeof PO_CURRENCY_SYMBOLS] || '£';
    return `${symbol}${value.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  // Calculate totals
  const totals = useMemo(() => {
    const byStatus = {
      draft: 0,
      sent: 0,
      acknowledged: 0,
      received: 0,
    };
    let total = 0;
    for (const po of projectPOs) {
      byStatus[po.status] += po.totalExVat;
      total += po.totalExVat;
    }
    return { byStatus, total };
  }, [projectPOs]);

  if (projectPOs.length === 0) {
    return (
      <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-purple-50 flex items-center justify-center">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-purple-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        </div>
        <h3 className="text-lg font-semibold text-gray-700 mb-2">No Purchase Orders Yet</h3>
        <p className="text-sm text-gray-500">Generate POs from the Master Schedule</p>
        <Link
          href={`/quote/${project.id}?tab=schedule`}
          className="inline-block mt-4 px-4 py-2 text-sm font-medium rounded-lg transition-colors"
          style={{ backgroundColor: '#7c3aed', color: '#ffffff' }}
        >
          Go to Master Schedule
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-5 gap-4">
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <div className="text-xs uppercase tracking-wide text-gray-500 mb-1">Total POs</div>
          <div className="text-2xl font-bold" style={{ color: '#7c3aed' }}>{projectPOs.length}</div>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <div className="text-xs uppercase tracking-wide text-gray-500 mb-1">Draft</div>
          <div className="text-xl font-semibold text-gray-500">
            {projectPOs.filter(p => p.status === 'draft').length}
          </div>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <div className="text-xs uppercase tracking-wide text-gray-500 mb-1">Sent</div>
          <div className="text-xl font-semibold text-blue-600">
            {projectPOs.filter(p => p.status === 'sent').length}
          </div>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <div className="text-xs uppercase tracking-wide text-gray-500 mb-1">Acknowledged</div>
          <div className="text-xl font-semibold text-amber-600">
            {projectPOs.filter(p => p.status === 'acknowledged').length}
          </div>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <div className="text-xs uppercase tracking-wide text-gray-500 mb-1">Total Value</div>
          <div className="text-xl font-bold" style={{ color: '#285742' }}>
            £{totals.total.toLocaleString('en-GB', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
          </div>
        </div>
      </div>

      {/* PO Table */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="grid grid-cols-12 gap-4 px-4 py-3 bg-purple-50 border-b border-purple-100 text-xs font-medium uppercase tracking-wide" style={{ color: '#7c3aed' }}>
          <div className="col-span-2">PO Reference</div>
          <div className="col-span-2">Job</div>
          <div className="col-span-2">Vendor</div>
          <div className="col-span-2 text-right">Value (Ex VAT)</div>
          <div className="col-span-1">Status</div>
          <div className="col-span-1">Date</div>
          <div className="col-span-2">Required W/E</div>
        </div>

        {projectPOs.map((po) => (
          <Link
            key={po.id}
            href={`/po/${po.id}`}
            className="grid grid-cols-12 gap-4 px-4 py-3 border-b border-gray-100 last:border-b-0 items-center hover:bg-purple-50 transition-colors cursor-pointer"
          >
            <div className="col-span-2">
              <span className="text-sm font-mono font-medium" style={{ color: '#7c3aed' }}>{po.poReference}</span>
            </div>
            <div className="col-span-2">
              <span className="text-sm text-gray-700">{po.jobNumber}</span>
              <span className="block text-xs text-gray-400 truncate">{po.jobName}</span>
            </div>
            <div className="col-span-2 text-sm text-gray-700 truncate" title={po.vendorName}>{po.vendorName}</div>
            <div className="col-span-2 text-right text-sm font-medium" style={{ color: '#100c08' }}>
              {formatPOCurrency(po.totalExVat, po.currency)}
            </div>
            <div className="col-span-1">
              <span
                className="text-xs px-2 py-1 rounded-full font-medium capitalize"
                style={{
                  backgroundColor: statusColors[po.status]?.bg || '#f3f4f6',
                  color: statusColors[po.status]?.color || '#6b7280',
                }}
              >
                {po.status}
              </span>
            </div>
            <div className="col-span-1 text-xs text-gray-500">{formatPODate(po.orderDate)}</div>
            <div className="col-span-2 text-xs text-gray-500">{formatPODate(po.requiredWeekEnding)}</div>
          </Link>
        ))}
      </div>
    </div>
  );
}

function ComingSoonTab({ tabName }: { tabName: string }) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
      <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gray-100 flex items-center justify-center">
        <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
        </svg>
      </div>
      <h3 className="text-lg font-semibold text-gray-700 mb-2">{tabName}</h3>
      <p className="text-sm text-gray-500">Coming Soon</p>
      <p className="text-xs text-gray-400 mt-2">This feature is under development</p>
    </div>
  );
}

// Main ProjectHub Component
export function ProjectHub({ projectId }: { projectId: string }) {
  const [showNewJobModal, setShowNewJobModal] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>('overview');

  // Fetch project data from Supabase
  const { project: projectData, loading, error, refetch } = useProject(projectId);

  // Fetch subsidiaries for dropdown
  const { subsidiaries } = useSubsidiaries();

  // Mutation hooks
  const { updateProject } = useUpdateProject();
  const { updateJob } = useUpdateJob();
  const { createJob } = useCreateJob();

  // Check if master schedule exists (from schedule store)
  const hasMasterSchedule = useMemo(() => checkHasMasterSchedule(projectId), [projectId]);

  // Local state for status and subsidiary (synced from project data)
  const [status, setStatus] = useState<ProjectStatus>('pipeline');
  const [subsidiaryId, setSubsidiaryId] = useState<string>('');

  // Sync local state when project data loads
  useEffect(() => {
    if (projectData) {
      setStatus(projectData.status);
      setSubsidiaryId(projectData.subsidiary?.id || '');
    }
  }, [projectData]);

  // Transform ProjectWithDetails to Project for child components
  const project: Project | null = useMemo(() => {
    if (!projectData) return null;
    return {
      id: projectData.id,
      clientName: projectData.clientName,
      projectName: projectData.projectName,
      status: projectData.status,
      totalValue: projectData.totalValue,
      marginPercent: projectData.marginPercent,
      jobs: projectData.jobs,
      createdAt: projectData.createdAt,
      projectStartDate: projectData.projectStartDate,
    };
  }, [projectData]);

  // Handler for job date changes - save to Supabase
  const handleJobDateChange = async (jobId: string, field: 'deliveryDate' | 'orderCloseDate', value: string) => {
    const updateData = field === 'deliveryDate'
      ? { clientDeliveryDate: value }
      : { orderCloseDate: value };

    const success = await updateJob(jobId, updateData);
    if (success) {
      refetch(); // Refresh project data
    }
  };

  // Handler for status change - save to Supabase
  const handleStatusChange = async (newStatus: ProjectStatus) => {
    setStatus(newStatus);
    const dbStatus = newStatus.charAt(0).toUpperCase() + newStatus.slice(1) as 'Pipeline' | 'Appointed' | 'Won' | 'Delivered';
    await updateProject(projectId, { status: dbStatus });
    refetch();
  };

  // Handler for subsidiary change - save to Supabase
  const handleSubsidiaryChange = async (newSubsidiaryId: string) => {
    setSubsidiaryId(newSubsidiaryId);
    await updateProject(projectId, { subsidiaryId: newSubsidiaryId });
    refetch();
  };

  // Handler for adding new job - save to Supabase
  const handleJobCreated = async (job: Job) => {
    const jobId = await createJob({
      projectId,
      jobNumber: job.jobNumber,
      jobName: job.jobName,
      value: job.value,
      marginPercent: job.marginPercent,
      clientDeliveryDate: job.deliveryDate,
      orderCloseDate: job.orderCloseDate,
    });
    if (jobId) {
      refetch(); // Refresh project data to show new job
    }
  };

  // Loading state
  if (loading) {
    return (
      <div className="w-full px-4 sm:px-6 lg:px-8 mx-auto" style={{ maxWidth: '1200px' }}>
        <div className="mb-8">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium mb-3 transition-colors hover:opacity-80"
            style={{ color: '#285742' }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M9.707 16.707a1 1 0 01-1.414 0l-6-6a1 1 0 010-1.414l6-6a1 1 0 011.414 1.414L5.414 9H17a1 1 0 110 2H5.414l4.293 4.293a1 1 0 010 1.414z" clipRule="evenodd" />
            </svg>
            Back to Dashboard
          </Link>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
          <div className="animate-spin w-10 h-10 border-3 border-green-600 border-t-transparent rounded-full mx-auto mb-4"></div>
          <p className="text-gray-500">Loading project...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="w-full px-4 sm:px-6 lg:px-8 mx-auto" style={{ maxWidth: '1200px' }}>
        <div className="mb-8">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium mb-3 transition-colors hover:opacity-80"
            style={{ color: '#285742' }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M9.707 16.707a1 1 0 01-1.414 0l-6-6a1 1 0 010-1.414l6-6a1 1 0 011.414 1.414L5.414 9H17a1 1 0 110 2H5.414l4.293 4.293a1 1 0 010 1.414z" clipRule="evenodd" />
            </svg>
            Back to Dashboard
          </Link>
        </div>
        <div className="bg-white rounded-lg border border-red-200 p-12 text-center">
          <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-red-100 flex items-center justify-center">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h2 className="text-xl font-semibold text-gray-700 mb-2">Error Loading Project</h2>
          <p className="text-gray-500 mb-4">{error}</p>
          <button
            onClick={() => refetch()}
            className="px-4 py-2 text-sm font-medium rounded-lg transition-colors"
            style={{ backgroundColor: '#285742', color: '#ffffff' }}
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  // Project not found
  if (!project) {
    return (
      <div className="w-full px-4 sm:px-6 lg:px-8 mx-auto" style={{ maxWidth: '1200px' }}>
        <div className="mb-8">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium mb-3 transition-colors hover:opacity-80"
            style={{ color: '#285742' }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M9.707 16.707a1 1 0 01-1.414 0l-6-6a1 1 0 010-1.414l6-6a1 1 0 011.414 1.414L5.414 9H17a1 1 0 110 2H5.414l4.293 4.293a1 1 0 010 1.414z" clipRule="evenodd" />
            </svg>
            Back to Dashboard
          </Link>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
          <h2 className="text-xl font-semibold text-gray-700 mb-2">Project Not Found</h2>
          <p className="text-gray-500">The requested project could not be found.</p>
        </div>
      </div>
    );
  }

  const statusOption = STATUS_OPTIONS.find((s) => s.value === status);
  const projectDeliveryDate = getProjectDeliveryDate(project);

  // Use wider container for Programme tab
  const containerMaxWidth = (activeTab === 'programme' || activeTab === 'resources') ? '95vw' : '1200px';

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 mx-auto" style={{ maxWidth: containerMaxWidth }}>
      {/* Header */}
      <div className="mb-6">
        {/* Breadcrumb Navigation */}
        <div className="flex items-center gap-2 mb-3">
          <Link
            href="/"
            className="p-1.5 rounded-md hover:bg-gray-100 transition-colors"
            title="Dashboard"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" style={{ color: '#285742' }} viewBox="0 0 20 20" fill="currentColor">
              <path d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l.293.293a1 1 0 001.414-1.414l-7-7z" />
            </svg>
          </Link>
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-gray-300" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
          </svg>
          <span className="text-sm text-gray-500">{project.projectName}</span>
        </div>

        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold" style={{ color: '#100c08' }}>
              {project.projectName}
            </h1>
            <p className="text-lg mt-1" style={{ color: '#285742' }}>
              {project.clientName}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {/* Status Dropdown */}
            <select
              value={status}
              onChange={(e) => handleStatusChange(e.target.value as ProjectStatus)}
              className="px-3 py-2 text-sm font-medium rounded-lg border-2 transition-colors cursor-pointer"
              style={{
                borderColor: statusOption?.color,
                color: statusOption?.color,
                backgroundColor: `${statusOption?.color}10`,
              }}
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            {/* Subsidiary Dropdown */}
            <select
              value={subsidiaryId}
              onChange={(e) => handleSubsidiaryChange(e.target.value)}
              className="px-3 py-2 text-sm font-medium rounded-lg border border-gray-200 bg-gray-50 text-gray-700 cursor-pointer"
            >
              {subsidiaries.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Key Details Row */}
      <div className="bg-white rounded-lg border border-gray-200 p-4 mb-6">
        <div className="grid grid-cols-5 gap-6">
          <div>
            <div className="text-xs uppercase tracking-wide text-gray-500 mb-1">Total Project Value</div>
            <div className="text-xl font-bold" style={{ color: '#285742' }}>
              {formatCurrency(project.totalValue)}
            </div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wide text-gray-500 mb-1">Overall Margin</div>
            <div
              className="text-xl font-bold"
              style={{
                color: project.marginPercent >= 30 ? '#166534' : project.marginPercent >= 25 ? '#92400e' : '#dc2626',
              }}
            >
              {project.marginPercent.toFixed(1)}%
            </div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wide text-gray-500 mb-1">Client Delivery</div>
            <div className="text-lg font-medium">
              {projectDeliveryDate ? (
                <span
                  className="text-sm px-2 py-1 rounded"
                  style={{
                    backgroundColor: dateColors[getDateStatus(projectDeliveryDate)].bg,
                    color: dateColors[getDateStatus(projectDeliveryDate)].color,
                  }}
                >
                  {formatDate(projectDeliveryDate)}
                </span>
              ) : (
                <span className="text-gray-400">—</span>
              )}
            </div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wide text-gray-500 mb-1">Furniture Consultant</div>
            <div className="text-lg font-medium" style={{ color: '#100c08' }}>
              {projectData?.furnitureConsultant?.name || '—'}
            </div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wide text-gray-500 mb-1">Created</div>
            <div className="text-lg font-medium" style={{ color: '#100c08' }}>
              {formatDate(project.createdAt)}
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200 mb-6">
        <nav className="flex gap-6">
          {TABS.map((tab) => {
            const taskCount = tab.showCount ? getIncompleteTaskCount(project.id) : 0;
            return (
              <button
                key={tab.id}
                onClick={() => !tab.disabled && setActiveTab(tab.id)}
                disabled={tab.disabled}
                className={`pb-3 text-sm font-medium border-b-2 transition-colors ${
                  tab.disabled
                    ? 'text-gray-400 border-transparent cursor-not-allowed'
                    : activeTab === tab.id
                    ? 'border-green-600'
                    : 'text-gray-500 border-transparent hover:text-gray-700 hover:border-gray-300'
                }`}
                style={activeTab === tab.id && !tab.disabled ? { color: '#285742', borderColor: '#285742' } : undefined}
              >
                {tab.label}
                {tab.showCount && taskCount > 0 && (
                  <span className="ml-1.5 text-xs px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-600">{taskCount}</span>
                )}
                {tab.disabled && (
                  <span className="ml-1.5 text-xs px-1.5 py-0.5 rounded bg-gray-100 text-gray-400">Soon</span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Tab Content */}
      <div>
        {activeTab === 'overview' && (
          <OverviewTab
            project={project}
            onJobDateChange={handleJobDateChange}
            onAddJob={() => setShowNewJobModal(true)}
          />
        )}
        {activeTab === 'budgets' && <BudgetsTab project={project} />}
        {activeTab === 'options' && <OptionsTab project={project} />}
        {activeTab === 'programme' && <ProgrammeView project={project} />}
        {activeTab === 'resources' && <ResourceSchedule projectId={project.id} />}
        {activeTab === 'moodboard' && <MoodboardView project={project} />}
        {activeTab === 'tasks' && <TasksView project={project} />}
        {activeTab === 'floor-plans' && <FloorPlansView project={project} />}
        {activeTab === 'quotes' && <QuotesTab project={project} hasMasterSchedule={hasMasterSchedule} />}
        {activeTab === 'purchasing' && <PurchasingTab project={project} />}
        {activeTab === 'delivery' && <ComingSoonTab tabName="Delivery" />}
        {activeTab === 'invoicing' && <ComingSoonTab tabName="Invoicing" />}
      </div>

      {/* Footer spacing */}
      <div className="h-8"></div>

      {/* New Job Modal */}
      <NewJobModal
        isOpen={showNewJobModal}
        onClose={() => setShowNewJobModal(false)}
        projectId={projectId}
        existingJobs={project.jobs}
        onJobCreated={handleJobCreated}
      />
    </div>
  );
}
