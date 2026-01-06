// Task Types for Project Tasks

export interface TeamMember {
  id: string;
  name: string;
  initials: string;
  role: string;
  color: string; // Avatar background color
}

export interface Task {
  id: string;
  text: string;
  completed: boolean;
  assigneeId?: string;
  dueDate?: string; // ISO date string
  sectionId: string;
  order: number;
  createdAt: string;
  completedAt?: string;
}

export interface TaskSection {
  id: string;
  name: string;
  isCollapsed: boolean;
  isDefault: boolean; // Default sections can't be deleted
  order: number;
}

export interface ProjectTasks {
  projectId: string;
  tasks: Task[];
  sections: TaskSection[];
}

// Parse natural language dates
export function parseNaturalDate(text: string): { cleanText: string; date: Date | null } {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const patterns: { pattern: RegExp; getDate: () => Date }[] = [
    {
      pattern: /\b(today)\b/i,
      getDate: () => today,
    },
    {
      pattern: /\b(tomorrow)\b/i,
      getDate: () => tomorrow,
    },
    {
      pattern: /\b(monday|mon)\b/i,
      getDate: () => getNextWeekday(1),
    },
    {
      pattern: /\b(tuesday|tue|tues)\b/i,
      getDate: () => getNextWeekday(2),
    },
    {
      pattern: /\b(wednesday|wed)\b/i,
      getDate: () => getNextWeekday(3),
    },
    {
      pattern: /\b(thursday|thu|thur|thurs)\b/i,
      getDate: () => getNextWeekday(4),
    },
    {
      pattern: /\b(friday|fri)\b/i,
      getDate: () => getNextWeekday(5),
    },
    {
      pattern: /\b(saturday|sat)\b/i,
      getDate: () => getNextWeekday(6),
    },
    {
      pattern: /\b(sunday|sun)\b/i,
      getDate: () => getNextWeekday(0),
    },
    {
      pattern: /\bnext week\b/i,
      getDate: () => {
        const d = new Date(today);
        d.setDate(d.getDate() + 7);
        return d;
      },
    },
  ];

  let cleanText = text;
  let date: Date | null = null;

  for (const { pattern, getDate } of patterns) {
    if (pattern.test(text)) {
      cleanText = text.replace(pattern, '').trim();
      date = getDate();
      break;
    }
  }

  // Clean up extra spaces
  cleanText = cleanText.replace(/\s+/g, ' ').trim();

  return { cleanText, date };
}

// Get next occurrence of a weekday
function getNextWeekday(targetDay: number): Date {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const currentDay = today.getDay();
  let daysUntil = targetDay - currentDay;
  if (daysUntil <= 0) daysUntil += 7;
  const result = new Date(today);
  result.setDate(result.getDate() + daysUntil);
  return result;
}

// Parse @mention from task text
export function parseAssignee(
  text: string,
  teamMembers: TeamMember[]
): { cleanText: string; assigneeId: string | null } {
  const mentionPattern = /@(\w+)/g;
  let cleanText = text;
  let assigneeId: string | null = null;

  const matches = text.match(mentionPattern);
  if (matches) {
    for (const match of matches) {
      const name = match.slice(1).toLowerCase();
      const member = teamMembers.find(
        (m) =>
          m.name.toLowerCase().includes(name) ||
          m.initials.toLowerCase() === name
      );
      if (member) {
        assigneeId = member.id;
        cleanText = cleanText.replace(match, '').trim();
        break;
      }
    }
  }

  // Clean up extra spaces
  cleanText = cleanText.replace(/\s+/g, ' ').trim();

  return { cleanText, assigneeId };
}

// Format due date for display
export function formatDueDate(dateStr: string): { text: string; isOverdue: boolean; isSoon: boolean } {
  const date = new Date(dateStr);
  date.setHours(0, 0, 0, 0);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const diffDays = Math.round((date.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  const isOverdue = diffDays < 0;
  const isSoon = diffDays >= 0 && diffDays <= 2;

  if (diffDays === 0) {
    return { text: 'Today', isOverdue: false, isSoon: true };
  }
  if (diffDays === 1) {
    return { text: 'Tomorrow', isOverdue: false, isSoon: true };
  }
  if (diffDays === -1) {
    return { text: 'Yesterday', isOverdue: true, isSoon: false };
  }
  if (isOverdue) {
    return { text: formatShortDate(date), isOverdue: true, isSoon: false };
  }
  if (diffDays <= 7) {
    // Show day name for this week
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return { text: dayNames[date.getDay()], isOverdue: false, isSoon: diffDays <= 2 };
  }

  return { text: formatShortDate(date), isOverdue: false, isSoon: false };
}

// Format date as "15 Jan"
function formatShortDate(date: Date): string {
  const day = date.getDate();
  const month = date.toLocaleDateString('en-GB', { month: 'short' });
  return `${day} ${month}`;
}

// Create a new task
export function createTask(
  text: string,
  sectionId: string,
  order: number,
  assigneeId?: string,
  dueDate?: Date
): Task {
  return {
    id: `task-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    text,
    completed: false,
    assigneeId,
    dueDate: dueDate?.toISOString(),
    sectionId,
    order,
    createdAt: new Date().toISOString(),
  };
}

// Create a new section
export function createSection(name: string, order: number): TaskSection {
  return {
    id: `section-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    name,
    isCollapsed: false,
    isDefault: false,
    order,
  };
}

// Default sections
export const DEFAULT_SECTIONS: TaskSection[] = [
  { id: 'todo', name: 'To Do', isCollapsed: false, isDefault: true, order: 0 },
  { id: 'completed', name: 'Completed', isCollapsed: true, isDefault: true, order: 999 },
];

// Team member colors
export const TEAM_COLORS = [
  '#3b82f6', // blue
  '#8b5cf6', // purple
  '#ec4899', // pink
  '#f59e0b', // amber
  '#10b981', // emerald
  '#06b6d4', // cyan
];
