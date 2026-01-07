'use client';

import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  Image,
  pdf,
} from '@react-pdf/renderer';
import type { Project } from '@/types/project';
import type { ProgrammeStageInstance, JobBar } from '@/types/programme';
import { PROGRAMME_STAGES } from '@/config/programmeStages';
import {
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

// TFP Brand Colors
const colors = {
  primary: '#285742',
  text: '#333333',
  lightGray: '#f5f5f5',
  mediumGray: '#e0e0e0',
  darkGray: '#666666',
  // Stage colors
  stage1: '#3b82f6',
  stage2: '#8b5cf6',
  stage3: '#ec4899',
  stage4: '#f59e0b',
  stage5: '#10b981',
  stage6: '#06b6d4',
  // Job colors
  inHours: '#d1fae5',
  outOfHours: '#f3e8ff',
  outOfHoursBorder: '#8b5cf6',
  todayMarker: '#ef4444',
};

// A3 Landscape dimensions in points (mm * 2.83465)
const A3_WIDTH = 1190.55; // 420mm
const A3_HEIGHT = 841.89; // 297mm

// Layout constants
const MARGIN = 40;
const LEFT_PANEL_WIDTH = 200;
const HEADER_HEIGHT = 80;
const TIMELINE_HEADER_HEIGHT = 50;
const ROW_HEIGHT = 24;
const WEEK_WIDTH = 20;

// Styles
const styles = StyleSheet.create({
  page: {
    padding: MARGIN,
    fontSize: 9,
    fontFamily: 'Helvetica',
    backgroundColor: '#ffffff',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
    paddingBottom: 15,
    borderBottomWidth: 2,
    borderBottomColor: colors.primary,
  },
  logo: {
    width: 100,
    height: 35,
  },
  headerRight: {
    textAlign: 'right',
  },
  documentTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.primary,
    marginBottom: 4,
  },
  projectInfo: {
    fontSize: 10,
    color: colors.text,
  },
  dateRange: {
    fontSize: 9,
    color: colors.darkGray,
    marginTop: 2,
  },
  ganttContainer: {
    flexDirection: 'row',
    flex: 1,
  },
  leftPanel: {
    width: LEFT_PANEL_WIDTH,
    borderRightWidth: 1,
    borderRightColor: colors.mediumGray,
  },
  timelinePanel: {
    flex: 1,
  },
  monthHeader: {
    flexDirection: 'row',
    height: 20,
    backgroundColor: colors.lightGray,
    borderBottomWidth: 1,
    borderBottomColor: colors.mediumGray,
  },
  monthCell: {
    justifyContent: 'center',
    alignItems: 'center',
    borderRightWidth: 1,
    borderRightColor: '#e5e5e5',
  },
  monthText: {
    fontSize: 8,
    fontWeight: 'bold',
    color: colors.darkGray,
  },
  weekHeader: {
    flexDirection: 'row',
    height: 18,
    backgroundColor: '#fafafa',
    borderBottomWidth: 1,
    borderBottomColor: colors.mediumGray,
  },
  weekCell: {
    justifyContent: 'center',
    alignItems: 'center',
    borderRightWidth: 1,
    borderRightColor: '#f0f0f0',
  },
  weekText: {
    fontSize: 7,
    color: '#999',
  },
  stageRow: {
    flexDirection: 'row',
    height: ROW_HEIGHT,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  stageLabel: {
    width: LEFT_PANEL_WIDTH,
    paddingHorizontal: 8,
    paddingVertical: 4,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fafafa',
    borderRightWidth: 1,
    borderRightColor: colors.mediumGray,
  },
  stageColorBox: {
    width: 10,
    height: 10,
    borderRadius: 2,
    marginRight: 6,
  },
  stageLabelText: {
    fontSize: 8,
    fontWeight: 'bold',
    color: colors.text,
  },
  stageTimeline: {
    flex: 1,
    position: 'relative',
  },
  stageBar: {
    position: 'absolute',
    height: ROW_HEIGHT - 6,
    top: 3,
    borderRadius: 3,
    opacity: 0.9,
  },
  taskRow: {
    flexDirection: 'row',
    height: 18,
    borderBottomWidth: 1,
    borderBottomColor: '#f8f8f8',
  },
  taskLabel: {
    width: LEFT_PANEL_WIDTH,
    paddingLeft: 24,
    paddingRight: 8,
    paddingVertical: 2,
    justifyContent: 'center',
    borderRightWidth: 1,
    borderRightColor: colors.mediumGray,
  },
  taskLabelText: {
    fontSize: 7,
    color: colors.darkGray,
  },
  jobRow: {
    flexDirection: 'row',
    height: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f8f8f8',
  },
  jobLabel: {
    width: LEFT_PANEL_WIDTH,
    paddingLeft: 24,
    paddingRight: 8,
    paddingVertical: 2,
    flexDirection: 'row',
    alignItems: 'center',
    borderRightWidth: 1,
    borderRightColor: colors.mediumGray,
  },
  jobNumber: {
    fontSize: 7,
    fontWeight: 'bold',
    color: colors.darkGray,
    marginRight: 4,
  },
  jobName: {
    fontSize: 7,
    color: colors.text,
    flex: 1,
  },
  jobTimeline: {
    flex: 1,
    position: 'relative',
  },
  jobBar: {
    position: 'absolute',
    height: 14,
    top: 3,
    borderRadius: 2,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    marginTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.mediumGray,
  },
  footerText: {
    fontSize: 7,
    color: colors.darkGray,
  },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  legendBox: {
    width: 12,
    height: 12,
    borderRadius: 2,
    marginRight: 4,
  },
  legendText: {
    fontSize: 7,
    color: colors.darkGray,
  },
  todayMarker: {
    position: 'absolute',
    top: 0,
    width: 1,
    backgroundColor: colors.todayMarker,
  },
  todayLabel: {
    position: 'absolute',
    top: -12,
    fontSize: 6,
    color: colors.todayMarker,
    fontWeight: 'bold',
  },
});

// Format date for display
function formatDate(date: Date): string {
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

// Calculate programme stages from project data
function calculateProgrammeStages(
  project: Project,
  stageDurations: Record<number, number>
): ProgrammeStageInstance[] {
  const result: ProgrammeStageInstance[] = [];
  const projectStartDate = project.projectStartDate ? new Date(project.projectStartDate) : new Date();

  // Calculate Stage 5 from actual job dates
  const { startDate: stage5Start, endDate: stage5End } = calculateStage5Dates(project.jobs);
  const hasJobDates = stage5Start && stage5End;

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
    const totalPriorWeeks = [1, 2, 3, 4].reduce((sum, id) => sum + stageDurations[id], 0);
    stage5StartDate = addWeeks(projectStartDate, totalPriorWeeks);
    stage5Duration = stageDurations[5] * 7;
    stage5EndDate = addDays(stage5StartDate, stage5Duration);
  }

  // Calculate Stages 1-4 working BACKWARDS from Stage 5 start
  let backwardDate = new Date(stage5StartDate);

  for (let stageId = 4; stageId >= 1; stageId--) {
    const stageConfig = PROGRAMME_STAGES.find(s => s.id === stageId)!;
    const durationDays = stageDurations[stageId] * 7;
    const endDate = new Date(backwardDate);
    const startDate = addDays(backwardDate, -durationDays);

    result.unshift({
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
      isExpanded: true,
    });

    backwardDate = startDate;
  }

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
    isExpanded: true,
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
    isExpanded: true,
  });

  return result;
}

// PDF Document Component
interface ProgrammePDFDocumentProps {
  project: Project;
  stageDurations: Record<number, number>;
}

function ProgrammePDFDocument({ project, stageDurations }: ProgrammePDFDocumentProps) {
  const stages = calculateProgrammeStages(project, stageDurations);

  // Calculate timeline range
  const allDates = stages.flatMap(s => [s.startDate, s.endDate]);
  const minDate = new Date(Math.min(...allDates.map(d => d.getTime())));
  const maxDate = new Date(Math.max(...allDates.map(d => d.getTime())));

  const timelineStart = addWeeks(minDate, -2);
  const timelineEnd = addWeeks(maxDate, 4);

  const weeks = generateWeeksBetween(timelineStart, timelineEnd);
  const months = generateMonthsBetween(timelineStart, timelineEnd);
  const totalWeeks = weeks.length;

  // Calculate available width for timeline
  const timelineWidth = A3_WIDTH - (2 * MARGIN) - LEFT_PANEL_WIDTH;
  const weekWidth = Math.min(WEEK_WIDTH, timelineWidth / totalWeeks);

  // Get position for a date
  const getDatePosition = (date: Date): number => {
    const weeksDiff = getDaysDifference(timelineStart, date) / 7;
    return weeksDiff * weekWidth;
  };

  // Get width for a duration
  const getDurationWidth = (startDate: Date, endDate: Date): number => {
    const weeksDiff = getDaysDifference(startDate, endDate) / 7;
    return Math.max(weeksDiff * weekWidth, 10);
  };

  // Today marker
  const today = new Date();
  const showTodayMarker = today >= timelineStart && today <= timelineEnd;
  const todayPosition = getDatePosition(today);

  // Calculate project end date
  const projectEndDate = stages[stages.length - 1]?.endDate || new Date();
  const totalDurationWeeks = getWeeksDifference(stages[0].startDate, projectEndDate);

  return (
    <Document>
      <Page size="A3" orientation="landscape" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Image src="/tfp-logo.png" style={styles.logo} />
          </View>
          <View style={styles.headerRight}>
            <Text style={styles.documentTitle}>Project Programme</Text>
            <Text style={styles.projectInfo}>{project.clientName} - {project.projectName}</Text>
            <Text style={styles.dateRange}>
              {formatDate(stages[0].startDate)} - {formatDate(projectEndDate)} ({totalDurationWeeks} weeks)
            </Text>
          </View>
        </View>

        {/* Gantt Chart */}
        <View style={styles.ganttContainer}>
          <View style={styles.leftPanel}>
            {/* Empty header space */}
            <View style={{ height: TIMELINE_HEADER_HEIGHT }} />

            {/* Stage and task labels */}
            {stages.map((stage) => (
              <View key={stage.stageId}>
                {/* Stage row */}
                <View style={styles.stageLabel}>
                  <View style={[styles.stageColorBox, { backgroundColor: stage.color }]} />
                  <Text style={styles.stageLabelText}>
                    {stage.stageId}. {stage.name}
                  </Text>
                </View>

                {/* Task rows */}
                {stage.tasks.slice(0, 4).map((task) => (
                  <View key={task.id} style={styles.taskLabel}>
                    <Text style={styles.taskLabelText}>{task.name}</Text>
                  </View>
                ))}

                {/* Job rows (Stage 5 only) */}
                {stage.jobs?.map((jobBar) => (
                  <View key={jobBar.job.id} style={styles.jobLabel}>
                    <Text style={styles.jobNumber}>{jobBar.job.jobNumber}</Text>
                    <Text style={styles.jobName}>
                      {jobBar.job.jobName}
                    </Text>
                  </View>
                ))}
              </View>
            ))}
          </View>

          <View style={styles.timelinePanel}>
            {/* Month headers */}
            <View style={styles.monthHeader}>
              {months.map((month, idx) => (
                <View
                  key={idx}
                  style={[styles.monthCell, { width: month.weeks * weekWidth }]}
                >
                  <Text style={styles.monthText}>
                    {month.month} {month.year !== new Date().getFullYear() && month.year}
                  </Text>
                </View>
              ))}
            </View>

            {/* Week headers */}
            <View style={styles.weekHeader}>
              {weeks.map((week, idx) => (
                <View key={idx} style={[styles.weekCell, { width: weekWidth }]}>
                  <Text style={styles.weekText}>{(idx % 4) + 1}</Text>
                </View>
              ))}
            </View>

            {/* Today marker */}
            {showTodayMarker && (
              <View style={[styles.todayMarker, { left: todayPosition, height: '100%' }]}>
                <Text style={[styles.todayLabel, { left: -10 }]}>TODAY</Text>
              </View>
            )}

            {/* Stage rows with bars */}
            {stages.map((stage) => {
              const barLeft = getDatePosition(stage.startDate);
              const barWidth = getDurationWidth(stage.startDate, stage.endDate);

              return (
                <View key={stage.stageId}>
                  {/* Stage bar row */}
                  <View style={styles.stageRow}>
                    <View style={styles.stageTimeline}>
                      <View
                        style={[
                          styles.stageBar,
                          {
                            left: barLeft,
                            width: barWidth,
                            backgroundColor: stage.color,
                          },
                        ]}
                      />
                    </View>
                  </View>

                  {/* Task rows (no bars) */}
                  {stage.tasks.slice(0, 4).map((task) => (
                    <View key={task.id} style={styles.taskRow}>
                      <View style={styles.stageTimeline} />
                    </View>
                  ))}

                  {/* Job bars (Stage 5 only) */}
                  {stage.jobs?.map((jobBar) => {
                    const jobLeft = getDatePosition(jobBar.startDate);
                    const jobWidth = getDurationWidth(jobBar.startDate, jobBar.endDate);

                    return (
                      <View key={jobBar.job.id} style={styles.jobRow}>
                        <View style={styles.jobTimeline}>
                          <View
                            style={[
                              styles.jobBar,
                              {
                                left: jobLeft,
                                width: Math.max(jobWidth, 20),
                                backgroundColor: jobBar.isOutOfHours ? colors.outOfHours : colors.inHours,
                                borderWidth: jobBar.isOutOfHours ? 1 : 0,
                                borderStyle: jobBar.isOutOfHours ? 'dashed' : 'solid',
                                borderColor: jobBar.isOutOfHours ? colors.outOfHoursBorder : 'transparent',
                              },
                            ]}
                          />
                        </View>
                      </View>
                    );
                  })}
                </View>
              );
            })}
          </View>
        </View>

        {/* Footer with legend */}
        <View style={styles.footer}>
          <View style={styles.legend}>
            <Text style={[styles.legendText, { fontWeight: 'bold', marginRight: 10 }]}>Legend:</Text>
            {PROGRAMME_STAGES.map((stage) => (
              <View key={stage.id} style={styles.legendItem}>
                <View style={[styles.legendBox, { backgroundColor: stage.color }]} />
                <Text style={styles.legendText}>Stage {stage.id}</Text>
              </View>
            ))}
            <View style={styles.legendItem}>
              <View style={[styles.legendBox, { backgroundColor: colors.inHours }]} />
              <Text style={styles.legendText}>In Hours</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendBox, { backgroundColor: colors.outOfHours, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.outOfHoursBorder }]} />
              <Text style={styles.legendText}>Out of Hours</Text>
            </View>
          </View>
          <Text style={styles.footerText}>
            The Furniture Practice | Generated {formatDate(new Date())}
          </Text>
        </View>
      </Page>
    </Document>
  );
}

// Export function to generate and download PDF
export async function exportProgrammeToPDF(
  project: Project,
  stageDurations: Record<number, number>
): Promise<void> {
  const blob = await pdf(
    <ProgrammePDFDocument project={project} stageDurations={stageDurations} />
  ).toBlob();

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${project.projectName.replace(/\s+/g, '_')}_Programme_${new Date().toISOString().split('T')[0]}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
