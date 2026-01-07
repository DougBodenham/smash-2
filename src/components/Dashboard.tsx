'use client';

import { useState, useMemo, useRef, useEffect } from 'react';
import Link from 'next/link';
import { Project, Job, ProjectStatus, FinancialYear } from '@/types/project';
import {
  useProjects,
  financialYears,
  getCurrentFY,
  getProjectsByStatusAndFY,
  groupProjectsByClient,
  calculateDashboardSummary,
  calculateProfit,
  isProjectInFY,
} from '@/hooks/useProjects';
import { CreateProjectModal } from './CreateProjectModal';
import { QuickOrderModal } from './QuickOrderModal';

// Format currency
const formatCurrency = (value: number): string => {
  if (value >= 1000000) {
    return `£${(value / 1000000).toFixed(2)}M`;
  }
  if (value >= 1000) {
    return `£${(value / 1000).toFixed(0)}k`;
  }
  return `£${value.toFixed(0)}`;
};

// Format full currency
const formatFullCurrency = (value: number): string => {
  return `£${value.toLocaleString('en-GB', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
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

// Format date for display - compact format "15 Jan 26"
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

// Summary Card Component
function SummaryCard({
  title,
  totalValue,
  totalProfit,
  avgMargin,
  projectCount,
  color,
  bgColor,
}: {
  title: string;
  totalValue: number;
  totalProfit: number;
  avgMargin: number;
  projectCount: number;
  color: string;
  bgColor: string;
}) {
  return (
    <div
      className="rounded-lg p-5 border transition-shadow hover:shadow-md"
      style={{ backgroundColor: bgColor, borderColor: `${color}30` }}
    >
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold uppercase tracking-wide" style={{ color }}>
          {title}
        </h3>
        <span className="text-xs px-2 py-0.5 rounded-full" style={{ backgroundColor: `${color}20`, color }}>
          {projectCount} project{projectCount !== 1 ? 's' : ''}
        </span>
      </div>
      <div className="text-2xl font-bold mb-1" style={{ color: '#100c08' }}>
        {formatCurrency(totalValue)}
      </div>
      <div className="flex items-center gap-4 text-sm" style={{ color: '#6b7280' }}>
        <span>
          Profit: <span className="font-medium" style={{ color: '#166534' }}>{formatCurrency(totalProfit)}</span>
        </span>
        <span>
          Margin: <span className="font-medium" style={{ color }}>{avgMargin.toFixed(1)}%</span>
        </span>
      </div>
    </div>
  );
}

// Project Row Component
function ProjectRow({
  project,
  isExpanded,
  onToggle,
  onJobDateChange,
}: {
  project: Project;
  isExpanded: boolean;
  onToggle: () => void;
  onJobDateChange: (jobId: string, field: 'deliveryDate' | 'orderCloseDate', value: string) => void;
}) {
  const projectDeliveryDate = getProjectDeliveryDate(project);

  return (
    <div className="border-b border-gray-100 last:border-b-0">
      {/* Project Header */}
      <div
        className="flex items-center py-3 px-4 cursor-pointer hover:bg-gray-50 transition-colors"
        onClick={onToggle}
      >
        {/* Expand/Collapse Icon */}
        <button className="mr-3 text-gray-400 hover:text-gray-600 transition-colors">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className={`h-4 w-4 transition-transform duration-200 ${isExpanded ? 'rotate-90' : ''}`}
            viewBox="0 0 20 20"
            fill="currentColor"
          >
            <path
              fillRule="evenodd"
              d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z"
              clipRule="evenodd"
            />
          </svg>
        </button>

        {/* Project Info */}
        <div className="flex-1 min-w-0">
          <Link
            href={`/project/${project.id}`}
            className="text-sm font-medium hover:underline"
            style={{ color: '#100c08' }}
            onClick={(e) => e.stopPropagation()}
          >
            <span style={{ color: '#285742' }}>{project.clientName}</span>
            <span className="mx-2 text-gray-300">—</span>
            {project.projectName}
          </Link>
        </div>

        {/* Value */}
        <div className="w-24 text-right">
          <span className="text-sm font-semibold" style={{ color: '#100c08' }}>
            {formatFullCurrency(project.totalValue)}
          </span>
        </div>

        {/* Profit */}
        <div className="w-24 text-right">
          <span className="text-sm font-medium" style={{ color: '#166534' }}>
            {formatFullCurrency(calculateProfit(project.totalValue, project.marginPercent))}
          </span>
        </div>

        {/* Margin */}
        <div className="w-16 text-right">
          <span
            className="text-sm font-medium"
            style={{
              color: project.marginPercent >= 30 ? '#166534' : project.marginPercent >= 25 ? '#92400e' : '#dc2626',
            }}
          >
            {project.marginPercent.toFixed(1)}%
          </span>
        </div>

        {/* Client Delivery Date */}
        <div className="w-24 text-right">
          {projectDeliveryDate ? (
            <span
              className="text-xs px-2 py-1 rounded"
              style={{
                backgroundColor: dateColors[getDateStatus(projectDeliveryDate)].bg,
                color: dateColors[getDateStatus(projectDeliveryDate)].color,
              }}
            >
              {formatDate(projectDeliveryDate)}
            </span>
          ) : (
            <span className="text-xs text-gray-400">—</span>
          )}
        </div>

        {/* Close Date - blank at project level */}
        <div className="w-24 text-right">
          <span className="text-xs text-gray-400">—</span>
        </div>
      </div>

      {/* Expanded Jobs */}
      {isExpanded && (
        <div className="bg-gray-50/50 border-t border-gray-100">
          {project.jobs.map((job) => (
            <div
              key={job.id}
              className="flex items-center py-2.5 px-4 pl-12 hover:bg-gray-100/50 transition-colors border-b border-gray-100/50 last:border-b-0"
            >
              {/* Job Number + Name */}
              <Link
                href={`/job/${job.id}`}
                className="flex-1 min-w-0 flex items-center gap-2 hover:underline"
              >
                <span className="text-xs font-mono px-2 py-0.5 rounded flex-shrink-0" style={{ backgroundColor: '#f3f4f6', color: '#374151' }}>
                  {job.jobNumber}
                </span>
                <span className="text-sm text-gray-700 truncate">
                  {job.jobName}
                </span>
              </Link>

              {/* Value */}
              <div className="w-24 text-right">
                <span className="text-sm text-gray-600">{formatFullCurrency(job.value)}</span>
              </div>

              {/* Profit */}
              <div className="w-24 text-right">
                <span className="text-sm font-medium" style={{ color: '#166534' }}>
                  {formatFullCurrency(calculateProfit(job.value, job.marginPercent))}
                </span>
              </div>

              {/* Margin */}
              <div className="w-16 text-right">
                <span
                  className="text-sm font-medium"
                  style={{
                    color: job.marginPercent >= 30 ? '#166534' : job.marginPercent >= 25 ? '#92400e' : '#dc2626',
                  }}
                >
                  {job.marginPercent.toFixed(1)}%
                </span>
              </div>

              {/* Client Delivery Date */}
              <div className="w-24 text-right">
                <EditableDate
                  value={job.deliveryDate}
                  onChange={(newDate) => onJobDateChange(job.id, 'deliveryDate', newDate)}
                />
              </div>

              {/* Close Date */}
              <div className="w-24 text-right">
                <EditableDate
                  value={job.orderCloseDate}
                  onChange={(newDate) => onJobDateChange(job.id, 'orderCloseDate', newDate)}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Status Section Component
function StatusSection({
  title,
  status,
  projects,
  defaultExpanded,
  onJobDateChange,
}: {
  title: string;
  status: ProjectStatus;
  projects: Project[];
  defaultExpanded?: boolean;
  onJobDateChange: (jobId: string, field: 'deliveryDate' | 'orderCloseDate', value: string) => void;
}) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded ?? false);
  const [expandedProjects, setExpandedProjects] = useState<Set<string>>(new Set());
  const projectsByClient = useMemo(() => groupProjectsByClient(projects), [projects]);

  const toggleProject = (projectId: string) => {
    setExpandedProjects((prev) => {
      const next = new Set(prev);
      if (next.has(projectId)) {
        next.delete(projectId);
      } else {
        next.add(projectId);
      }
      return next;
    });
  };

  const statusColors: Record<ProjectStatus, { header: string; accent: string }> = {
    pipeline: { header: '#7c3aed', accent: '#8b5cf6' },
    appointed: { header: '#0891b2', accent: '#06b6d4' },
    won: { header: '#059669', accent: '#10b981' },
    delivered: { header: '#6b7280', accent: '#9ca3af' },
  };

  const colors = statusColors[status];

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
      {/* Section Header */}
      <div
        className="flex items-center justify-between px-5 py-4 cursor-pointer transition-colors"
        style={{ backgroundColor: `${colors.header}08` }}
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center gap-3">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className={`h-5 w-5 transition-transform duration-200 ${isExpanded ? 'rotate-90' : ''}`}
            style={{ color: colors.header }}
            viewBox="0 0 20 20"
            fill="currentColor"
          >
            <path
              fillRule="evenodd"
              d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z"
              clipRule="evenodd"
            />
          </svg>
          <h2 className="text-lg font-semibold uppercase tracking-wide" style={{ color: colors.header }}>
            {title}
          </h2>
          <span
            className="text-xs px-2.5 py-1 rounded-full font-medium"
            style={{ backgroundColor: `${colors.header}15`, color: colors.header }}
          >
            {projects.length} project{projects.length !== 1 ? 's' : ''}
          </span>
        </div>
        <div className="text-sm font-semibold" style={{ color: colors.header }}>
          {formatCurrency(projects.reduce((sum, p) => sum + p.totalValue, 0))}
        </div>
      </div>

      {/* Section Content */}
      {isExpanded && projects.length > 0 && (
        <div className="border-t border-gray-100">
          {/* Column Headers */}
          <div className="flex items-center py-2 px-4 text-xs font-medium uppercase tracking-wide text-gray-500 bg-gray-50/50 border-b border-gray-100">
            <div className="w-7"></div>
            <div className="flex-1">Project / Job</div>
            <div className="w-24 text-right">Value</div>
            <div className="w-24 text-right">Profit</div>
            <div className="w-16 text-right">Margin</div>
            <div className="w-24 text-right">Delivery</div>
            <div className="w-24 text-right">Close</div>
          </div>

          {/* Projects grouped by client */}
          {Object.entries(projectsByClient).map(([clientName, clientProjects]) => (
            <div key={clientName}>
              {clientProjects.map((project) => (
                <ProjectRow
                  key={project.id}
                  project={project}
                  isExpanded={expandedProjects.has(project.id)}
                  onToggle={() => toggleProject(project.id)}
                  onJobDateChange={onJobDateChange}
                />
              ))}
            </div>
          ))}
        </div>
      )}

      {isExpanded && projects.length === 0 && (
        <div className="py-8 text-center text-gray-500 text-sm border-t border-gray-100">
          No projects in {title.toLowerCase()}
        </div>
      )}
    </div>
  );
}

// Quick Orders Section Component
function QuickOrdersSection({
  jobs,
  onJobDateChange,
}: {
  jobs: Job[];
  onJobDateChange: (jobId: string, field: 'deliveryDate' | 'orderCloseDate', value: string) => void;
}) {
  const [isExpanded, setIsExpanded] = useState(true);

  const totalValue = jobs.reduce((sum, j) => sum + j.value, 0);

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
      {/* Section Header */}
      <div
        className="flex items-center justify-between px-5 py-4 cursor-pointer transition-colors"
        style={{ backgroundColor: '#f59e0b08' }}
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center gap-3">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className={`h-5 w-5 transition-transform duration-200 ${isExpanded ? 'rotate-90' : ''}`}
            style={{ color: '#f59e0b' }}
            viewBox="0 0 20 20"
            fill="currentColor"
          >
            <path
              fillRule="evenodd"
              d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z"
              clipRule="evenodd"
            />
          </svg>
          <h2 className="text-lg font-semibold uppercase tracking-wide" style={{ color: '#f59e0b' }}>
            Quick Orders
          </h2>
          <span
            className="text-xs px-2.5 py-1 rounded-full font-medium"
            style={{ backgroundColor: '#f59e0b15', color: '#f59e0b' }}
          >
            {jobs.length} job{jobs.length !== 1 ? 's' : ''}
          </span>
        </div>
        <div className="text-sm font-semibold" style={{ color: '#f59e0b' }}>
          {formatCurrency(totalValue)}
        </div>
      </div>

      {/* Section Content */}
      {isExpanded && jobs.length > 0 && (
        <div className="border-t border-gray-100">
          {/* Column Headers */}
          <div className="flex items-center py-2 px-4 text-xs font-medium uppercase tracking-wide text-gray-500 bg-gray-50/50 border-b border-gray-100">
            <div className="flex-1">Client / Job</div>
            <div className="w-24 text-right">Value</div>
            <div className="w-24 text-right">Profit</div>
            <div className="w-16 text-right">Margin</div>
            <div className="w-24 text-right">Delivery</div>
            <div className="w-24 text-right">Close</div>
          </div>

          {/* Jobs */}
          {jobs.map((job) => (
            <div
              key={job.id}
              className="flex items-center py-2.5 px-4 hover:bg-gray-50 transition-colors border-b border-gray-100/50 last:border-b-0"
            >
              {/* Client + Job Number + Name */}
              <Link
                href={`/job/${job.id}`}
                className="flex-1 min-w-0 flex items-center gap-2 hover:underline"
              >
                <span className="text-sm font-medium" style={{ color: '#f59e0b' }}>
                  {job.clientName}
                </span>
                <span className="text-gray-300">—</span>
                <span className="text-xs font-mono px-2 py-0.5 rounded flex-shrink-0" style={{ backgroundColor: '#fef3c7', color: '#92400e' }}>
                  {job.jobNumber}
                </span>
                <span className="text-sm text-gray-700 truncate">
                  {job.jobName}
                </span>
              </Link>

              {/* Value */}
              <div className="w-24 text-right">
                <span className="text-sm text-gray-600">{formatFullCurrency(job.value)}</span>
              </div>

              {/* Profit */}
              <div className="w-24 text-right">
                <span className="text-sm font-medium" style={{ color: '#166534' }}>
                  {formatFullCurrency(calculateProfit(job.value, job.marginPercent))}
                </span>
              </div>

              {/* Margin */}
              <div className="w-16 text-right">
                <span
                  className="text-sm font-medium"
                  style={{
                    color: job.marginPercent >= 30 ? '#166534' : job.marginPercent >= 25 ? '#92400e' : '#dc2626',
                  }}
                >
                  {job.marginPercent.toFixed(1)}%
                </span>
              </div>

              {/* Client Delivery Date */}
              <div className="w-24 text-right">
                <EditableDate
                  value={job.deliveryDate}
                  onChange={(newDate) => onJobDateChange(job.id, 'deliveryDate', newDate)}
                />
              </div>

              {/* Close Date */}
              <div className="w-24 text-right">
                <EditableDate
                  value={job.orderCloseDate}
                  onChange={(newDate) => onJobDateChange(job.id, 'orderCloseDate', newDate)}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {isExpanded && jobs.length === 0 && (
        <div className="py-8 text-center text-gray-500 text-sm border-t border-gray-100">
          No quick orders in this financial year
        </div>
      )}
    </div>
  );
}

// Main Dashboard Component
export function Dashboard() {
  const [selectedFY, setSelectedFY] = useState<FinancialYear>(getCurrentFY());
  const [jobDates, setJobDates] = useState<Record<string, { deliveryDate?: string; orderCloseDate?: string }>>({});
  const [showCreateProjectModal, setShowCreateProjectModal] = useState(false);
  const [showQuickOrderModal, setShowQuickOrderModal] = useState(false);

  // Fetch projects from Supabase
  const { projects: allProjects, loading, error, refetch } = useProjects();

  // Debug logging
  useEffect(() => {
    console.log('=== Dashboard Debug ===');
    console.log('Selected FY:', selectedFY);
    console.log('All projects:', allProjects.length);
    allProjects.forEach(p => {
      const inFY = isProjectInFY(p, selectedFY);
      console.log(`- ${p.projectName}: status=${p.status}, inFY=${inFY}`);
    });
  }, [allProjects, selectedFY]);

  // Calculate summary for selected FY
  const summary = useMemo(() => calculateDashboardSummary(allProjects, selectedFY), [allProjects, selectedFY]);

  // Check if there are any projects in selected FY
  const totalProjectsInFY = useMemo(() =>
    allProjects.filter(p => isProjectInFY(p, selectedFY)).length,
    [allProjects, selectedFY]
  );

  // Handler for job date changes (local state for now)
  const handleJobDateChange = (jobId: string, field: 'deliveryDate' | 'orderCloseDate', value: string) => {
    setJobDates((prev) => ({
      ...prev,
      [jobId]: {
        ...prev[jobId],
        [field]: value,
      },
    }));
    // TODO: Save to database
    console.log(`Updated job ${jobId} ${field} to ${value}`);
  };

  // Apply local date overrides to projects
  const applyDateOverrides = (projects: Project[]): Project[] => {
    return projects.map((project) => ({
      ...project,
      jobs: project.jobs.map((job) => ({
        ...job,
        deliveryDate: jobDates[job.id]?.deliveryDate ?? job.deliveryDate,
        orderCloseDate: jobDates[job.id]?.orderCloseDate ?? job.orderCloseDate,
      })),
    }));
  };

  // Filter projects by status AND selected FY
  const pipelineProjects = useMemo(() => applyDateOverrides(getProjectsByStatusAndFY(allProjects, 'pipeline', selectedFY)), [allProjects, jobDates, selectedFY]);
  const appointedProjects = useMemo(() => applyDateOverrides(getProjectsByStatusAndFY(allProjects, 'appointed', selectedFY)), [allProjects, jobDates, selectedFY]);
  const wonProjects = useMemo(() => applyDateOverrides(getProjectsByStatusAndFY(allProjects, 'won', selectedFY)), [allProjects, jobDates, selectedFY]);
  const deliveredProjects = useMemo(() => applyDateOverrides(getProjectsByStatusAndFY(allProjects, 'delivered', selectedFY)), [allProjects, jobDates, selectedFY]);

  // Quick Orders placeholder (standalone jobs would need separate table/handling)
  const standaloneJobs: Job[] = useMemo(() => [], []);

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 mx-auto" style={{ maxWidth: '1400px' }}>
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold" style={{ color: '#100c08' }}>
            Projects
          </h1>
          <p className="mt-1" style={{ color: '#285742' }}>
            The Furniture Practice
          </p>
        </div>

        <div className="flex items-center gap-4">
          {/* FY Selector */}
          <div className="flex items-center gap-2">
            <label className="text-sm text-gray-600">Financial Year:</label>
            <select
              value={selectedFY.label}
              onChange={(e) => {
                const fy = financialYears.find((f) => f.label === e.target.value);
                if (fy) setSelectedFY(fy);
              }}
              className="px-3 py-1.5 text-sm border border-gray-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500"
            >
              {financialYears.map((fy) => (
                <option key={fy.label} value={fy.label}>
                  {fy.label}
                </option>
              ))}
            </select>
          </div>

          {/* Quick Order Button (subtle) */}
          <button
            onClick={() => setShowQuickOrderModal(true)}
            className="px-3 py-2 text-sm font-medium rounded-lg transition-colors border"
            style={{ color: '#285742', borderColor: '#28574240', backgroundColor: 'transparent' }}
            onMouseOver={(e) => (e.currentTarget.style.backgroundColor = 'rgba(40, 87, 66, 0.08)')}
            onMouseOut={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
          >
            + Quick Order
          </button>

          {/* New Project Button (primary) */}
          <button
            onClick={() => setShowCreateProjectModal(true)}
            className="px-4 py-2 text-sm font-medium rounded-lg transition-colors"
            style={{ backgroundColor: '#285742', color: '#ffffff' }}
            onMouseOver={(e) => (e.currentTarget.style.backgroundColor = '#1e4433')}
            onMouseOut={(e) => (e.currentTarget.style.backgroundColor = '#285742')}
          >
            + New Project
          </button>
        </div>
      </div>

      {/* Create Project Modal */}
      <CreateProjectModal
        isOpen={showCreateProjectModal}
        onClose={() => setShowCreateProjectModal(false)}
        onProjectCreated={() => {
          refetch();
        }}
      />

      {/* Quick Order Modal */}
      <QuickOrderModal
        isOpen={showQuickOrderModal}
        onClose={() => setShowQuickOrderModal(false)}
      />

      {/* Loading State */}
      {loading && (
        <div className="bg-white rounded-lg border border-gray-200 p-12 text-center mb-8">
          <div className="w-12 h-12 mx-auto mb-4 border-4 border-gray-200 border-t-green-600 rounded-full animate-spin"></div>
          <p className="text-sm text-gray-500">Loading projects from Supabase...</p>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="bg-red-50 rounded-lg border border-red-200 p-6 mb-8">
          <div className="flex items-center gap-3">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <div>
              <h3 className="font-medium text-red-800">Failed to load projects</h3>
              <p className="text-sm text-red-600">{error}</p>
            </div>
          </div>
          <button
            onClick={() => refetch()}
            className="mt-4 px-4 py-2 text-sm font-medium text-red-700 bg-red-100 rounded-lg hover:bg-red-200 transition-colors"
          >
            Try Again
          </button>
        </div>
      )}

      {/* Summary Cards */}
      {!loading && !error && (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <SummaryCard
          title="Pipeline"
          totalValue={summary.pipeline.totalValue}
          totalProfit={summary.pipeline.totalProfit}
          avgMargin={summary.pipeline.avgMargin}
          projectCount={summary.pipeline.projectCount}
          color="#7c3aed"
          bgColor="#faf5ff"
        />
        <SummaryCard
          title="Appointed"
          totalValue={summary.appointed.totalValue}
          totalProfit={summary.appointed.totalProfit}
          avgMargin={summary.appointed.avgMargin}
          projectCount={summary.appointed.projectCount}
          color="#0891b2"
          bgColor="#ecfeff"
        />
        <SummaryCard
          title="Won"
          totalValue={summary.won.totalValue}
          totalProfit={summary.won.totalProfit}
          avgMargin={summary.won.avgMargin}
          projectCount={summary.won.projectCount}
          color="#059669"
          bgColor="#ecfdf5"
        />
        <SummaryCard
          title="Delivered"
          totalValue={summary.delivered.totalValue}
          totalProfit={summary.delivered.totalProfit}
          avgMargin={summary.delivered.avgMargin}
          projectCount={summary.delivered.projectCount}
          color="#6b7280"
          bgColor="#f9fafb"
        />
      </div>
      )}

      {/* Status Sections or Empty State */}
      {!loading && !error && totalProjectsInFY === 0 ? (
        <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gray-100 flex items-center justify-center">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-gray-700 mb-2">No Projects in {selectedFY.label}</h3>
          <p className="text-sm text-gray-500 mb-4">
            There are no projects with client delivery dates in this financial year.
          </p>
          <p className="text-xs text-gray-400">
            Try selecting a different financial year to view projects.
          </p>
        </div>
      ) : !loading && !error ? (
        <div className="space-y-4">
          <StatusSection
            title="Pipeline"
            status="pipeline"
            projects={pipelineProjects}
            defaultExpanded={true}
            onJobDateChange={handleJobDateChange}
          />
          <StatusSection
            title="Appointed"
            status="appointed"
            projects={appointedProjects}
            onJobDateChange={handleJobDateChange}
          />
          <StatusSection
            title="Won"
            status="won"
            projects={wonProjects}
            onJobDateChange={handleJobDateChange}
          />
          <StatusSection
            title="Delivered"
            status="delivered"
            projects={deliveredProjects}
            onJobDateChange={handleJobDateChange}
          />

          {/* Quick Orders Section - only show if there are any */}
          {standaloneJobs.length > 0 && (
            <QuickOrdersSection
              jobs={standaloneJobs}
              onJobDateChange={handleJobDateChange}
            />
          )}
        </div>
      ) : null}

      {/* Footer spacing */}
      <div className="h-8"></div>
    </div>
  );
}
