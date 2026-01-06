// Mock Task Data

import {
  Task,
  TaskSection,
  TeamMember,
  ProjectTasks,
  DEFAULT_SECTIONS,
  TEAM_COLORS,
} from '@/types/task';

// Project team members
export const PROJECT_TEAM: TeamMember[] = [
  { id: 'sarah', name: 'Sarah M', initials: 'SM', role: 'FC', color: TEAM_COLORS[0] },
  { id: 'doug', name: 'Doug B', initials: 'DB', role: 'Tech', color: TEAM_COLORS[1] },
  { id: 'tom', name: 'Tom H', initials: 'TH', role: 'Ops', color: TEAM_COLORS[2] },
  { id: 'lisa', name: 'Lisa J', initials: 'LJ', role: 'PM', color: TEAM_COLORS[3] },
];

// Helper to get dates relative to today
function getDaysFromNow(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(0, 0, 0, 0);
  return date.toISOString();
}

// Mock tasks for Barclays project (proj-001)
const barclaysTasks: Task[] = [
  // To Do
  {
    id: 'task-001',
    text: 'Review floor plan with design team',
    completed: false,
    assigneeId: 'sarah',
    dueDate: getDaysFromNow(1), // Tomorrow
    sectionId: 'todo',
    order: 0,
    createdAt: getDaysFromNow(-3),
  },
  {
    id: 'task-002',
    text: 'Chase Herman Miller lead times',
    completed: false,
    assigneeId: 'tom',
    dueDate: getDaysFromNow(3), // A few days out
    sectionId: 'todo',
    order: 1,
    createdAt: getDaysFromNow(-2),
  },
  {
    id: 'task-003',
    text: 'Send budget update to client',
    completed: false,
    dueDate: getDaysFromNow(14), // 20 Jan equivalent
    sectionId: 'todo',
    order: 2,
    createdAt: getDaysFromNow(-1),
  },
  {
    id: 'task-004',
    text: 'Book showroom visit for client',
    completed: false,
    sectionId: 'todo',
    order: 3,
    createdAt: getDaysFromNow(-1),
  },
  {
    id: 'task-005',
    text: 'Confirm delivery access with building management',
    completed: false,
    assigneeId: 'lisa',
    sectionId: 'todo',
    order: 4,
    createdAt: getDaysFromNow(0),
  },
  // Completed
  {
    id: 'task-006',
    text: 'Initial site visit',
    completed: true,
    assigneeId: 'sarah',
    sectionId: 'completed',
    order: 0,
    createdAt: getDaysFromNow(-14),
    completedAt: getDaysFromNow(-10),
  },
  {
    id: 'task-007',
    text: 'Set up project folder',
    completed: true,
    assigneeId: 'lisa',
    sectionId: 'completed',
    order: 1,
    createdAt: getDaysFromNow(-14),
    completedAt: getDaysFromNow(-13),
  },
  {
    id: 'task-008',
    text: 'Introduce PM to client team',
    completed: true,
    assigneeId: 'lisa',
    sectionId: 'completed',
    order: 2,
    createdAt: getDaysFromNow(-12),
    completedAt: getDaysFromNow(-7),
  },
];

// Mock tasks for other projects
const legalAndGeneralTasks: Task[] = [
  {
    id: 'task-lg-001',
    text: 'Finalize spec sheet for meeting pods',
    completed: false,
    assigneeId: 'doug',
    dueDate: getDaysFromNow(2),
    sectionId: 'todo',
    order: 0,
    createdAt: getDaysFromNow(-1),
  },
  {
    id: 'task-lg-002',
    text: 'Schedule follow-up with stakeholders',
    completed: false,
    assigneeId: 'lisa',
    sectionId: 'todo',
    order: 1,
    createdAt: getDaysFromNow(0),
  },
];

// Mock project tasks map
export const mockProjectTasks: Record<string, ProjectTasks> = {
  'proj-001': {
    projectId: 'proj-001',
    tasks: barclaysTasks,
    sections: [...DEFAULT_SECTIONS],
  },
  'proj-002': {
    projectId: 'proj-002',
    tasks: legalAndGeneralTasks,
    sections: [...DEFAULT_SECTIONS],
  },
  'proj-004': {
    projectId: 'proj-004',
    tasks: [],
    sections: [...DEFAULT_SECTIONS],
  },
  'proj-005': {
    projectId: 'proj-005',
    tasks: [],
    sections: [...DEFAULT_SECTIONS],
  },
};

// Get tasks for a project
export function getTasksForProject(projectId: string): ProjectTasks {
  return (
    mockProjectTasks[projectId] || {
      projectId,
      tasks: [],
      sections: [...DEFAULT_SECTIONS],
    }
  );
}

// Get incomplete task count for a project
export function getIncompleteTaskCount(projectId: string): number {
  const projectTasks = mockProjectTasks[projectId];
  if (!projectTasks) return 0;
  return projectTasks.tasks.filter((t) => !t.completed).length;
}

// Get team member by ID
export function getTeamMember(id: string): TeamMember | undefined {
  return PROJECT_TEAM.find((m) => m.id === id);
}
