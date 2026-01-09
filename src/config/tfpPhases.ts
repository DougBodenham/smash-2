export const TFP_PHASES = [
  { id: 'discovery', name: 'Product Discovery', order: 1 },
  { id: 'engagement', name: 'Business Engagement', order: 2 },
  { id: 'design', name: 'Design Development', order: 3 },
  { id: 'procurement', name: 'Procurement', order: 4 },
  { id: 'delivery', name: 'Delivery & Installation', order: 5 },
  { id: 'completion', name: 'Project Completion', order: 6 },
] as const;

export type TFPPhase = typeof TFP_PHASES[number]['id'];
