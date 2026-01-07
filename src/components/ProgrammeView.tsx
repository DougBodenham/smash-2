'use client';

import { useState, useMemo, useRef, useEffect } from 'react';
import Link from 'next/link';
import { Project, Job } from '@/types/project';
import { PROGRAMME_STAGES, getStageDurationInDays } from '@/config/programmeStages';
import {
  ProgrammeStageInstance,
  JobBar,
  calculateStage5Dates,
  createJobBars,
  addDays,
  addWeeks,
  getDaysDifference,
  getWeeksDifference,
  formatDateShort,
  generateWeeksBetween,
  generateMonthsBetween,
} from '@/types/programme';
import { exportProgrammeToPDF } from './ProgrammePDF';

interface ProgrammeViewProps {
  project: Project;
}

// Format date for display
function formatDate(date: Date): string {
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

// Week column width in pixels
const WEEK_WIDTH = 40;
const ROW_HEIGHT = 36;
const TASK_ROW_HEIGHT = 28;

export function ProgrammeView({ project }: ProgrammeViewProps) {
  const [projectStartDate, setProjectStartDate] = useState<Date>(() => {
    return project.projectStartDate ? new Date(project.projectStartDate) : new Date();
  });
  const [expandedStages, setExpandedStages] = useState<Set<number>>(new Set([5])); // Stage 5 expanded by default
  const [editMode, setEditMode] = useState(false);
  const [stageDurations, setStageDurations] = useState<Record<number, number>>(() => {
    const durations: Record<number, number> = {};
    PROGRAMME_STAGES.forEach(stage => {
      durations[stage.id] = stage.defaultDuration;
    });
    return durations;
  });

  const timelineRef = useRef<HTMLDivElement>(null);

  // Calculate programme stages
  // Logic: Stage 5 dates from job delivery dates, then work backwards for 1-4, forward for 6
  const stages = useMemo((): ProgrammeStageInstance[] => {
    const result: ProgrammeStageInstance[] = [];

    // First, calculate Stage 5 from actual job dates
    const { startDate: stage5Start, endDate: stage5End } = calculateStage5Dates(project.jobs);
    const hasJobDates = stage5Start && stage5End;

    // Stage 5 data
    let stage5StartDate: Date;
    let stage5EndDate: Date;
    let stage5Duration: number;
    let stage5Jobs: JobBar[] | undefined;

    if (hasJobDates) {
      stage5StartDate = stage5Start;
      stage5EndDate = stage5End;
      stage5Duration = getDaysDifference(stage5StartDate, stage5EndDate);
      stage5Jobs = createJobBars(project.jobs);
    } else {
      // No jobs with dates - calculate forward from project start + stages 1-4 duration
      const totalPriorWeeks = [1, 2, 3, 4].reduce((sum, id) => sum + stageDurations[id], 0);
      stage5StartDate = addWeeks(projectStartDate, totalPriorWeeks);
      stage5Duration = stageDurations[5] * 7;
      stage5EndDate = addDays(stage5StartDate, stage5Duration);
    }

    // Calculate Stages 1-4 working BACKWARDS from Stage 5 start
    const stagesBackward: ProgrammeStageInstance[] = [];
    let backwardDate = new Date(stage5StartDate);

    // Go in reverse order: 4, 3, 2, 1
    for (let stageId = 4; stageId >= 1; stageId--) {
      const stageConfig = PROGRAMME_STAGES.find(s => s.id === stageId)!;
      const durationDays = stageDurations[stageId] * 7;
      const endDate = new Date(backwardDate);
      const startDate = addDays(backwardDate, -durationDays);

      stagesBackward.unshift({
        stageId: stageConfig.id,
        name: stageConfig.name,
        color: stageConfig.color,
        startDate,
        endDate,
        duration: durationDays,
        durationWeeks: Math.ceil(durationDays / 7),
        tasks: stageConfig.tasks.map((task, idx) => ({
          id: `${stageConfig.id}-${idx}`,
          name: task,
          hasBar: false,
        })),
        isExpanded: expandedStages.has(stageConfig.id),
      });

      backwardDate = startDate;
    }

    // Add stages 1-4 to result
    result.push(...stagesBackward);

    // Add Stage 5
    const stage5Config = PROGRAMME_STAGES.find(s => s.id === 5)!;
    result.push({
      stageId: 5,
      name: stage5Config.name,
      color: stage5Config.color,
      startDate: stage5StartDate,
      endDate: stage5EndDate,
      duration: stage5Duration,
      durationWeeks: Math.ceil(stage5Duration / 7),
      tasks: stage5Config.tasks.map((task, idx) => ({
        id: `5-${idx}`,
        name: task,
        hasBar: false,
      })),
      isExpanded: expandedStages.has(5),
      jobs: stage5Jobs,
    });

    // Stage 6: starts after Stage 5 ends
    const stage6Config = PROGRAMME_STAGES.find(s => s.id === 6)!;
    const stage6Duration = stageDurations[6] * 7;
    result.push({
      stageId: 6,
      name: stage6Config.name,
      color: stage6Config.color,
      startDate: new Date(stage5EndDate),
      endDate: addDays(stage5EndDate, stage6Duration),
      duration: stage6Duration,
      durationWeeks: Math.ceil(stage6Duration / 7),
      tasks: stage6Config.tasks.map((task, idx) => ({
        id: `6-${idx}`,
        name: task,
        hasBar: false,
      })),
      isExpanded: expandedStages.has(6),
    });

    return result;
  }, [projectStartDate, project.jobs, stageDurations, expandedStages]);

  // Calculate timeline range
  const { timelineStart, timelineEnd, weeks, months, totalWeeks } = useMemo(() => {
    const allDates = stages.flatMap(s => [s.startDate, s.endDate]);
    const minDate = new Date(Math.min(...allDates.map(d => d.getTime())));
    const maxDate = new Date(Math.max(...allDates.map(d => d.getTime())));

    // Add buffer
    const start = addWeeks(minDate, -2);
    const end = addWeeks(maxDate, 4);

    const weeks = generateWeeksBetween(start, end);
    const months = generateMonthsBetween(start, end);

    return {
      timelineStart: start,
      timelineEnd: end,
      weeks,
      months,
      totalWeeks: weeks.length,
    };
  }, [stages]);

  // Calculate project end date
  const projectEndDate = useMemo(() => {
    const lastStage = stages[stages.length - 1];
    return lastStage?.endDate || new Date();
  }, [stages]);

  // Calculate total duration
  const totalDurationWeeks = useMemo(() => {
    return getWeeksDifference(projectStartDate, projectEndDate);
  }, [projectStartDate, projectEndDate]);

  // Get position (left offset) for a date
  const getDatePosition = (date: Date): number => {
    const weeksDiff = getDaysDifference(timelineStart, date) / 7;
    return weeksDiff * WEEK_WIDTH;
  };

  // Get width for a duration
  const getDurationWidth = (startDate: Date, endDate: Date): number => {
    const weeksDiff = getDaysDifference(startDate, endDate) / 7;
    return Math.max(weeksDiff * WEEK_WIDTH, 20);
  };

  // Toggle stage expansion
  const toggleStage = (stageId: number) => {
    setExpandedStages(prev => {
      const next = new Set(prev);
      if (next.has(stageId)) {
        next.delete(stageId);
      } else {
        next.add(stageId);
      }
      return next;
    });
  };

  // Update stage duration
  const updateStageDuration = (stageId: number, weeks: number) => {
    setStageDurations(prev => ({ ...prev, [stageId]: weeks }));
  };

  // Today marker position
  const today = new Date();
  const todayPosition = getDatePosition(today);
  const showTodayMarker = today >= timelineStart && today <= timelineEnd;

  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-200 bg-gray-50">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold" style={{ color: '#100c08' }}>
              Project Programme
            </h3>
            <p className="text-sm text-gray-500 mt-0.5">
              {project.clientName} - {project.projectName}
            </p>
          </div>
          <div className="flex items-center gap-4">
            {/* Project Start Date */}
            <div className="flex items-center gap-2">
              <label className="text-sm text-gray-600">Start:</label>
              <input
                type="date"
                value={projectStartDate.toISOString().split('T')[0]}
                onChange={(e) => setProjectStartDate(new Date(e.target.value))}
                className="text-sm px-2 py-1 rounded border border-gray-300"
              />
            </div>

            {/* Total Duration */}
            <div className="text-sm">
              <span className="text-gray-500">Duration:</span>
              <span className="ml-1 font-medium">{totalDurationWeeks} weeks</span>
            </div>

            {/* Edit Mode Toggle */}
            <button
              onClick={() => setEditMode(!editMode)}
              className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
                editMode
                  ? 'bg-amber-100 text-amber-700'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {editMode ? 'Editing' : 'Edit Mode'}
            </button>

            {/* Export PDF */}
            <button
              onClick={() => exportProgrammeToPDF(project, stageDurations)}
              className="px-3 py-1.5 text-sm font-medium rounded-md bg-green-700 text-white hover:bg-green-800 transition-colors flex items-center gap-2"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M6 2a2 2 0 00-2 2v12a2 2 0 002 2h8a2 2 0 002-2V7.414A2 2 0 0015.414 6L12 2.586A2 2 0 0010.586 2H6zm5 6a1 1 0 10-2 0v3.586l-1.293-1.293a1 1 0 10-1.414 1.414l3 3a1 1 0 001.414 0l3-3a1 1 0 00-1.414-1.414L11 11.586V8z" clipRule="evenodd" />
              </svg>
              Export PDF
            </button>
          </div>
        </div>
      </div>

      {/* Gantt Chart */}
      <div className="flex">
        {/* Stage Labels (Left Panel) */}
        <div className="flex-shrink-0 w-64 border-r border-gray-200 bg-gray-50">
          {/* Month/Week header placeholder */}
          <div className="h-16 border-b border-gray-200"></div>

          {/* Stage rows */}
          {stages.map((stage) => (
            <div key={stage.stageId}>
              {/* Stage header */}
              <div
                className="flex items-center gap-2 px-3 cursor-pointer hover:bg-gray-100 transition-colors border-b border-gray-100"
                style={{ height: ROW_HEIGHT }}
                onClick={() => toggleStage(stage.stageId)}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className={`h-4 w-4 text-gray-400 transition-transform ${stage.isExpanded ? 'rotate-90' : ''}`}
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
                </svg>
                <div
                  className="w-3 h-3 rounded-sm flex-shrink-0"
                  style={{ backgroundColor: stage.color }}
                />
                <span className="text-sm font-medium text-gray-700 truncate">
                  {stage.stageId}. {stage.name}
                </span>
                {editMode && stage.stageId !== 5 && (
                  <input
                    type="number"
                    value={stageDurations[stage.stageId]}
                    onChange={(e) => updateStageDuration(stage.stageId, parseInt(e.target.value) || 1)}
                    className="w-12 ml-auto text-xs px-1 py-0.5 border border-gray-300 rounded text-center"
                    min="1"
                    max="52"
                    onClick={(e) => e.stopPropagation()}
                  />
                )}
              </div>

              {/* Expanded tasks/jobs */}
              {stage.isExpanded && (
                <>
                  {/* Tasks */}
                  {stage.tasks.map((task) => (
                    <div
                      key={task.id}
                      className="flex items-center pl-9 pr-3 text-xs text-gray-500 border-b border-gray-50"
                      style={{ height: TASK_ROW_HEIGHT }}
                    >
                      <span className="truncate">{task.name}</span>
                    </div>
                  ))}

                  {/* Jobs (Stage 5 only) */}
                  {stage.jobs?.map((jobBar) => (
                    <Link
                      key={jobBar.job.id}
                      href={`/job/${jobBar.job.id}`}
                      className="flex items-center pl-9 pr-3 text-xs border-b border-gray-50 hover:bg-gray-100"
                      style={{ height: TASK_ROW_HEIGHT }}
                    >
                      <span className="font-mono text-gray-500 mr-2">{jobBar.job.jobNumber}</span>
                      <span className="text-gray-700 truncate">{jobBar.job.jobName}</span>
                      {jobBar.isOutOfHours && (
                        <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded bg-purple-100 text-purple-600">OOH</span>
                      )}
                    </Link>
                  ))}
                </>
              )}
            </div>
          ))}
        </div>

        {/* Timeline (Right Panel - Scrollable) */}
        <div className="flex-1 overflow-x-auto" ref={timelineRef}>
          <div style={{ width: totalWeeks * WEEK_WIDTH + 40, minWidth: '100%' }}>
            {/* Month headers */}
            <div className="h-8 border-b border-gray-200 flex">
              {months.map((month, idx) => (
                <div
                  key={idx}
                  className="text-xs font-medium text-gray-600 px-1 flex items-center border-r border-gray-100"
                  style={{ width: month.weeks * WEEK_WIDTH }}
                >
                  {month.month} {month.year !== new Date().getFullYear() && month.year}
                </div>
              ))}
            </div>

            {/* Week numbers */}
            <div className="h-8 border-b border-gray-200 flex">
              {weeks.map((week, idx) => (
                <div
                  key={idx}
                  className="text-[10px] text-gray-400 flex items-center justify-center border-r border-gray-100"
                  style={{ width: WEEK_WIDTH }}
                >
                  W{(idx % 4) + 1}
                </div>
              ))}
            </div>

            {/* Stage bars */}
            <div className="relative">
              {/* Today marker */}
              {showTodayMarker && (
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-red-500 z-20"
                  style={{ left: todayPosition }}
                >
                  <div className="absolute -top-4 left-1/2 -translate-x-1/2 text-[10px] font-medium text-red-500 bg-red-50 px-1 rounded">
                    TODAY
                  </div>
                </div>
              )}

              {/* Week grid lines */}
              <div className="absolute inset-0 flex pointer-events-none">
                {weeks.map((_, idx) => (
                  <div
                    key={idx}
                    className="border-r border-gray-100"
                    style={{ width: WEEK_WIDTH }}
                  />
                ))}
              </div>

              {/* Stage rows with bars */}
              {stages.map((stage) => {
                const barLeft = getDatePosition(stage.startDate);
                const barWidth = getDurationWidth(stage.startDate, stage.endDate);

                return (
                  <div key={stage.stageId}>
                    {/* Stage bar row */}
                    <div
                      className="relative border-b border-gray-100"
                      style={{ height: ROW_HEIGHT }}
                    >
                      <div
                        className="absolute top-1/2 -translate-y-1/2 rounded-md"
                        style={{
                          left: barLeft,
                          width: barWidth,
                          height: ROW_HEIGHT - 8,
                          backgroundColor: stage.color,
                          opacity: 0.9,
                        }}
                        title={`${stage.name}: ${formatDateShort(stage.startDate)} - ${formatDateShort(stage.endDate)} (${stage.durationWeeks} weeks)`}
                      />
                    </div>

                    {/* Expanded content */}
                    {stage.isExpanded && (
                      <>
                        {/* Task rows (no bars for now) */}
                        {stage.tasks.map((task) => (
                          <div
                            key={task.id}
                            className="relative border-b border-gray-50"
                            style={{ height: TASK_ROW_HEIGHT }}
                          />
                        ))}

                        {/* Job bars (Stage 5 only) */}
                        {stage.jobs?.map((jobBar) => {
                          const jobLeft = getDatePosition(jobBar.startDate);
                          const jobWidth = getDurationWidth(jobBar.startDate, jobBar.endDate);

                          return (
                            <div
                              key={jobBar.job.id}
                              className="relative border-b border-gray-50"
                              style={{ height: TASK_ROW_HEIGHT }}
                            >
                              <div
                                className={`absolute top-1/2 -translate-y-1/2 rounded ${
                                  jobBar.isOutOfHours ? 'border-2 border-dashed' : ''
                                }`}
                                style={{
                                  left: jobLeft,
                                  width: Math.max(jobWidth, 30),
                                  height: TASK_ROW_HEIGHT - 8,
                                  backgroundColor: jobBar.isOutOfHours ? '#f3e8ff' : '#d1fae5',
                                  borderColor: jobBar.isOutOfHours ? '#8b5cf6' : undefined,
                                }}
                                title={`${jobBar.job.jobNumber}: ${formatDateShort(jobBar.startDate)} - ${formatDateShort(jobBar.endDate)} (${jobBar.installationDays} days${jobBar.isOutOfHours ? ', out of hours' : ''})`}
                              />
                            </div>
                          );
                        })}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Footer with legend */}
      <div className="px-4 py-2 border-t border-gray-200 bg-gray-50 flex items-center gap-6 text-xs text-gray-500">
        <span className="font-medium text-gray-600">Legend:</span>
        {PROGRAMME_STAGES.slice(0, 4).map((stage) => (
          <div key={stage.id} className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: stage.color }} />
            <span>Stage {stage.id}</span>
          </div>
        ))}
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded-sm bg-green-200" />
          <span>In Hours</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded-sm bg-purple-100 border border-dashed border-purple-400" />
          <span>Out of Hours</span>
        </div>
        <div className="flex items-center gap-1.5 ml-auto">
          <div className="w-0.5 h-4 bg-red-500" />
          <span>Today</span>
        </div>
      </div>
    </div>
  );
}
