'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { Project, Job, ProjectStatus } from '@/types/project';
import {
  mockProjects,
  financialYears,
  getCurrentFY,
  getProjectsByStatus,
  groupProjectsByClient,
  calculateDashboardSummary,
} from '@/data/mockProjects';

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

// Format date for display
const formatDate = (dateStr: string | undefined): string => {
  if (!dateStr) return '—';
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};

// Summary Card Component
function SummaryCard({
  title,
  totalValue,
  avgMargin,
  projectCount,
  color,
  bgColor,
}: {
  title: string;
  totalValue: number;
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
      <div className="text-sm" style={{ color: '#6b7280' }}>
        Avg margin: <span className="font-medium" style={{ color }}>{avgMargin.toFixed(1)}%</span>
      </div>
    </div>
  );
}

// Project Row Component
function ProjectRow({
  project,
  isExpanded,
  onToggle,
  keyDateField,
}: {
  project: Project;
  isExpanded: boolean;
  onToggle: () => void;
  keyDateField: 'orderCloseDate' | 'deliveryDate';
}) {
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
        <div className="w-28 text-right">
          <span className="text-sm font-semibold" style={{ color: '#100c08' }}>
            {formatFullCurrency(project.totalValue)}
          </span>
        </div>

        {/* Margin */}
        <div className="w-20 text-right">
          <span
            className="text-sm font-medium"
            style={{
              color: project.marginPercent >= 30 ? '#166534' : project.marginPercent >= 25 ? '#92400e' : '#dc2626',
            }}
          >
            {project.marginPercent.toFixed(1)}%
          </span>
        </div>

        {/* Jobs Count */}
        <div className="w-16 text-right text-xs text-gray-500">
          {project.jobs.length} job{project.jobs.length !== 1 ? 's' : ''}
        </div>
      </div>

      {/* Expanded Jobs */}
      {isExpanded && (
        <div className="bg-gray-50/50 border-t border-gray-100">
          {project.jobs.map((job) => {
            const keyDate = keyDateField === 'orderCloseDate' ? job.orderCloseDate : job.deliveryDate;
            const dateStatus = getDateStatus(keyDate);
            const dateColors = {
              past: { bg: '#fef2f2', color: '#dc2626' },
              soon: { bg: '#fffbeb', color: '#d97706' },
              normal: { bg: 'transparent', color: '#6b7280' },
            };

            return (
              <Link
                key={job.id}
                href={`/quote/${job.id}`}
                className="flex items-center py-2.5 px-4 pl-12 hover:bg-gray-100/50 transition-colors border-b border-gray-100/50 last:border-b-0"
              >
                {/* Job Number */}
                <div className="w-24">
                  <span className="text-xs font-mono px-2 py-0.5 rounded" style={{ backgroundColor: '#f3f4f6', color: '#374151' }}>
                    {job.jobNumber}
                  </span>
                </div>

                {/* Job Name */}
                <div className="flex-1 text-sm text-gray-700 truncate pr-4">
                  {job.jobName}
                </div>

                {/* Value */}
                <div className="w-28 text-right">
                  <span className="text-sm text-gray-600">{formatFullCurrency(job.value)}</span>
                </div>

                {/* Key Date */}
                <div className="w-36 text-right">
                  <span
                    className="text-xs px-2 py-1 rounded"
                    style={{
                      backgroundColor: dateColors[dateStatus].bg,
                      color: dateColors[dateStatus].color,
                    }}
                  >
                    {formatDate(keyDate)}
                  </span>
                </div>
              </Link>
            );
          })}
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
  keyDateField,
  keyDateLabel,
}: {
  title: string;
  status: ProjectStatus;
  projects: Project[];
  defaultExpanded?: boolean;
  keyDateField: 'orderCloseDate' | 'deliveryDate';
  keyDateLabel: string;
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
            <div className="flex-1">Project</div>
            <div className="w-28 text-right">Value</div>
            <div className="w-20 text-right">Margin</div>
            <div className="w-16 text-right">Jobs</div>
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
                  keyDateField={keyDateField}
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

// Main Dashboard Component
export function Dashboard() {
  const [selectedFY, setSelectedFY] = useState(getCurrentFY());
  const summary = useMemo(() => calculateDashboardSummary(), []);

  const pipelineProjects = useMemo(() => getProjectsByStatus('pipeline'), []);
  const appointedProjects = useMemo(() => getProjectsByStatus('appointed'), []);
  const wonProjects = useMemo(() => getProjectsByStatus('won'), []);
  const deliveredProjects = useMemo(() => getProjectsByStatus('delivered'), []);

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

          {/* New Quote Button */}
          <Link
            href="/quote/new"
            className="px-4 py-2 text-sm font-medium rounded-lg transition-colors"
            style={{ backgroundColor: '#285742', color: '#ffffff' }}
            onMouseOver={(e) => (e.currentTarget.style.backgroundColor = '#1e4433')}
            onMouseOut={(e) => (e.currentTarget.style.backgroundColor = '#285742')}
          >
            + New Quote
          </Link>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <SummaryCard
          title="Pipeline"
          totalValue={summary.pipeline.totalValue}
          avgMargin={summary.pipeline.avgMargin}
          projectCount={summary.pipeline.projectCount}
          color="#7c3aed"
          bgColor="#faf5ff"
        />
        <SummaryCard
          title="Appointed"
          totalValue={summary.appointed.totalValue}
          avgMargin={summary.appointed.avgMargin}
          projectCount={summary.appointed.projectCount}
          color="#0891b2"
          bgColor="#ecfeff"
        />
        <SummaryCard
          title="Won"
          totalValue={summary.won.totalValue}
          avgMargin={summary.won.avgMargin}
          projectCount={summary.won.projectCount}
          color="#059669"
          bgColor="#ecfdf5"
        />
        <SummaryCard
          title="Delivered"
          totalValue={summary.delivered.totalValue}
          avgMargin={summary.delivered.avgMargin}
          projectCount={summary.delivered.projectCount}
          color="#6b7280"
          bgColor="#f9fafb"
        />
      </div>

      {/* Status Sections */}
      <div className="space-y-4">
        <StatusSection
          title="Pipeline"
          status="pipeline"
          projects={pipelineProjects}
          defaultExpanded={true}
          keyDateField="orderCloseDate"
          keyDateLabel="Order Close"
        />
        <StatusSection
          title="Appointed"
          status="appointed"
          projects={appointedProjects}
          keyDateField="orderCloseDate"
          keyDateLabel="Order Close"
        />
        <StatusSection
          title="Won"
          status="won"
          projects={wonProjects}
          keyDateField="deliveryDate"
          keyDateLabel="Delivery"
        />
        <StatusSection
          title="Delivered"
          status="delivered"
          projects={deliveredProjects}
          keyDateField="deliveryDate"
          keyDateLabel="Delivery"
        />
      </div>

      {/* Footer spacing */}
      <div className="h-8"></div>
    </div>
  );
}
