// Programme Stages Configuration for Gantt Chart View

export interface ProgrammeStage {
  id: number;
  name: string;
  defaultDuration: number;
  durationUnit: 'days' | 'weeks';
  color: string;
  tasks: string[];
}

export const PROGRAMME_STAGES: ProgrammeStage[] = [
  {
    id: 1,
    name: 'Project Discovery',
    defaultDuration: 4,
    durationUnit: 'weeks',
    color: '#3b82f6', // Blue
    tasks: [
      'Project briefing & contracts',
      'Budget & timeline agreement',
      'Design & furniture standards',
      'Reuse strategy',
      'Sustainability goals',
      'Logistics approach',
      'Change control & KPIs'
    ]
  },
  {
    id: 2,
    name: 'Business Engagement',
    defaultDuration: 6,
    durationUnit: 'weeks',
    color: '#8b5cf6', // Purple
    tasks: [
      'Stakeholder engagement strategy',
      'Decision maker sign-off',
      'Communication rhythm',
      'Business/user group workshops',
      'Functional requirements',
      'Weekly furniture meetings',
      'Progress reporting'
    ]
  },
  {
    id: 3,
    name: 'Specification Development',
    defaultDuration: 8,
    durationUnit: 'weeks',
    color: '#ec4899', // Pink
    tasks: [
      'Furniture presentations',
      'Reviews & mock-ups',
      'Showroom tours & 3D renders',
      'Reuse/upcycle furniture allocation',
      'Space planning & fit checks',
      'AV/IT/M&E strategy',
      'Sustainability compliance'
    ]
  },
  {
    id: 4,
    name: 'Technical Design',
    defaultDuration: 6,
    durationUnit: 'weeks',
    color: '#f59e0b', // Amber
    tasks: [
      'Finalise specification & costings',
      'Future-proof design',
      'Space planning refinement',
      'Client sign off process',
      'Final furniture schedule',
      'Tender process'
    ]
  },
  {
    id: 5,
    name: 'Procurement, Delivery & Installation',
    defaultDuration: 12, // This is overridden by actual job dates
    durationUnit: 'weeks',
    color: '#10b981', // Green
    tasks: [
      'Order placement & tracking',
      'Manufacturer liaison',
      'Logistics planning',
      'Delivery schedule coordination'
    ]
    // Note: Individual jobs appear as sub-bars within this stage
  },
  {
    id: 6,
    name: 'Project Completion',
    defaultDuration: 2,
    durationUnit: 'weeks',
    color: '#06b6d4', // Cyan
    tasks: [
      'Handover & project reporting',
      'Sustainability report',
      'Final furniture snagging',
      'Client Services handover',
      'FM & user training',
      'O&M Manual delivery'
    ]
  }
];

// Helper to get stage by ID
export function getStageById(id: number): ProgrammeStage | undefined {
  return PROGRAMME_STAGES.find(s => s.id === id);
}

// Helper to get default stage durations in days
export function getStageDurationInDays(stage: ProgrammeStage): number {
  if (stage.durationUnit === 'weeks') {
    return stage.defaultDuration * 7;
  }
  return stage.defaultDuration;
}

// Calculate total programme duration (excluding Stage 5 which depends on jobs)
export function getFixedStagesDurationInDays(): number {
  return PROGRAMME_STAGES
    .filter(s => s.id !== 5) // Exclude procurement stage
    .reduce((total, stage) => total + getStageDurationInDays(stage), 0);
}
