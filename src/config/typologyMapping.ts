/**
 * Mapping from AI-detected typologies to budget standard typologies
 */

// AI typology format: "Category - Specific Type"
// Budget typology format: Standard product name

export const AI_TO_BUDGET_TYPOLOGY: Record<string, string> = {
  // ==================== CHAIRS ====================
  'Chair - Task Chair': 'Task Chair',
  'Chair - Side Chair': 'Meeting Chair',
  'Chair - Lounge Chair': 'Lounge Chair',
  'Chair - Executive Task Chair': 'Executive Task Chair',
  'Chair - Stacking Chair': 'Stacking Chair',
  'Chair - Bar Stool': 'Bar Stool',
  'Chair - High Stool': 'High Stool',
  'Chair - Visitor Chair': 'Visitor Chair',
  'Chair - Training Chair': 'Training Chair',
  'Chair - Drafting Chair': 'Drafting Chair',

  // ==================== WORKSTATIONS ====================
  'Workstation - Single Sit Stand Workstation': 'Single Sit Stand Workstation',
  'Workstation - Back to Back Sit Stand Workstation': 'Back to Back Workstation (Sit Stand)',
  'Workstation - Single Static Workstation': 'Single Open Plan Workstation',
  'Workstation - Back to Back Static Workstation': 'Back to Back Workstation (Static)',
  'Workstation - 120 Degree Workstation': '120 Degree Workstation',
  'Workstation - Bench Workstation': 'Bench Workstation',
  'Workstation - Executive Desk': 'Executive Desk',
  'Workstation - Reception Desk': 'Reception Desk',
  'Workstation - Hot Desk': 'Hot Desk Station',

  // ==================== TABLES ====================
  'Table - Rectangular Meeting Table': '6-Person Meeting Table',
  'Table - Rectangular Table': '6-Person Meeting Table',
  'Table - Circular Table': '4-Person Round Table',
  'Table - Round Table': '4-Person Round Table',
  'Table - Boardroom Table': 'Boardroom Table',
  'Table - Conference Table': 'Conference Table',
  'Table - Coffee Table': 'Coffee Table',
  'Table - Side Table': 'Side Table',
  'Table - High Table': 'High Collaboration Table',
  'Table - Training Table': 'Training Table',
  'Table - Dining Table': 'Dining Table',
  'Table - Café Table': 'Cafe Table',

  // ==================== SOFT SEATING ====================
  'Sofa - Straight Sofa': '3-Seater Sofa',
  'Sofa - 2-Seater Sofa': '2-Seater Sofa',
  'Sofa - 3-Seater Sofa': '3-Seater Sofa',
  'Sofa - Modular Sofa': 'Modular Soft Seating (per seat)',
  'Sofa - L-Shaped Sofa': 'L-Shaped Sofa Configuration',
  'Sofa - U-Shaped Sofa': 'U-Shaped Sofa Configuration',
  'Soft Seating - Ottoman': 'Ottoman',
  'Soft Seating - Pouf': 'Pouf',
  'Soft Seating - Bench': 'Upholstered Bench',
  'Soft Seating - Lounge Chair': 'Lounge Chair',

  // ==================== ALTERNATIVE SETTINGS ====================
  'Alternative Setting - Phone Booth': 'Phone Booth - Single',
  'Alternative Setting - Phone Pod': 'Phone Booth - Single',
  'Alternative Setting - Meeting Pod': 'Meeting Pod - 4 Person',
  'Alternative Setting - Meeting Booth': 'Meeting Booth - 4 Person',
  'Alternative Setting - Focus Booth': 'Focus Booth - Single',
  'Alternative Setting - Collaboration Pod': 'Collaboration Pod - 6 Person',
  'Alternative Setting - Huddle Room': 'Huddle Space',
  'Alternative Setting - Quiet Room': 'Quiet Room Pod',

  // ==================== STORAGE ====================
  'Storage - Pedestal': 'Storage Pedestal',
  'Storage - Mobile Pedestal': 'Mobile Pedestal',
  'Storage - Fixed Pedestal': 'Fixed Pedestal',
  'Storage - Lockers (Freestanding)': 'Bank of Lockers',
  'Storage - Lockers (Built-in)': 'Built-in Lockers',
  'Storage - Personal Locker': 'Personal Locker',
  'Storage - Bookcase': 'Bookcase',
  'Storage - Shelving Unit': 'Shelving Unit',
  'Storage - Credenza': 'Credenza',
  'Storage - Filing Cabinet': 'Filing Cabinet',
  'Storage - Coat Storage': 'Coat Storage',
  'Storage - Bag Drop': 'Bag Drop Unit',

  // ==================== SCREENS & DIVIDERS ====================
  'Screen - Desk Screen': 'Desk Mounted Screen',
  'Screen - Floor Screen': 'Floor Standing Screen',
  'Screen - Acoustic Screen': 'Acoustic Screen Panel',
  'Screen - Privacy Screen': 'Privacy Screen',
  'Divider - Room Divider': 'Room Divider',
  'Divider - Planter Divider': 'Planter Divider',

  // ==================== ACCESSORIES ====================
  'Accessory - Monitor Arm': 'Monitor Arm - Single',
  'Accessory - Dual Monitor Arm': 'Monitor Arm - Dual',
  'Accessory - Laptop Stand': 'Laptop Stand',
  'Accessory - Keyboard Tray': 'Keyboard Tray',
  'Accessory - CPU Holder': 'CPU Holder',
  'Accessory - Cable Management': 'Cable Management Kit',
  'Accessory - Task Light': 'Task Light',
  'Accessory - Desk Lamp': 'Desk Lamp',
  'Accessory - Footrest': 'Footrest',
  'Accessory - Waste Bin': 'Waste Bin',
  'Accessory - Recycling Bin': 'Recycling Bin',
  'Accessory - Whiteboard': 'Whiteboard',
  'Accessory - Noticeboard': 'Noticeboard',

  // ==================== TECHNOLOGY ====================
  'Technology - Video Conference Unit': 'Video Conference Unit',
  'Technology - Display Screen': 'Display Screen',
  'Technology - Interactive Display': 'Interactive Display',
  'Technology - Booking Panel': 'Room Booking Panel',

  // ==================== BREAKOUT / KITCHEN ====================
  'Breakout - Kitchen Unit': 'Kitchen Unit',
  'Breakout - Coffee Point': 'Coffee Point Station',
  'Breakout - Vending Area': 'Vending Area',
  'Breakout - Water Point': 'Water Point',
  'Breakout - Microwave Station': 'Microwave Station',
  'Breakout - Sink Unit': 'Sink Unit',
};

// Reverse mapping for budget to AI typology lookup
export const BUDGET_TO_AI_TYPOLOGY: Record<string, string[]> = {};
for (const [ai, budget] of Object.entries(AI_TO_BUDGET_TYPOLOGY)) {
  if (!BUDGET_TO_AI_TYPOLOGY[budget]) {
    BUDGET_TO_AI_TYPOLOGY[budget] = [];
  }
  BUDGET_TO_AI_TYPOLOGY[budget].push(ai);
}

/**
 * Get the category from an AI typology string
 */
export function getCategoryFromAITypology(aiTypology: string): string {
  const dashIndex = aiTypology.indexOf(' - ');
  if (dashIndex > 0) {
    return aiTypology.substring(0, dashIndex);
  }
  return aiTypology;
}

/**
 * Map an AI-detected typology to a budget typology
 * Returns null if no mapping found
 */
export function mapTypologyToBudget(aiTypology: string): string | null {
  // Exact match
  if (AI_TO_BUDGET_TYPOLOGY[aiTypology]) {
    return AI_TO_BUDGET_TYPOLOGY[aiTypology];
  }

  // Normalize for fuzzy matching
  const normalizedInput = aiTypology.toLowerCase().trim();

  // Try exact match with normalized strings
  for (const [key, value] of Object.entries(AI_TO_BUDGET_TYPOLOGY)) {
    if (key.toLowerCase() === normalizedInput) {
      return value;
    }
  }

  // Try partial match - AI typology contains budget typology key
  for (const [key, value] of Object.entries(AI_TO_BUDGET_TYPOLOGY)) {
    const normalizedKey = key.toLowerCase();
    if (normalizedInput.includes(normalizedKey) || normalizedKey.includes(normalizedInput)) {
      return value;
    }
  }

  // Try matching just the specific type (after the dash)
  const dashIndex = normalizedInput.indexOf(' - ');
  if (dashIndex > 0) {
    const specificType = normalizedInput.substring(dashIndex + 3);
    for (const [key, value] of Object.entries(AI_TO_BUDGET_TYPOLOGY)) {
      const keySpecific = key.toLowerCase().substring(key.indexOf(' - ') + 3);
      if (specificType === keySpecific || specificType.includes(keySpecific) || keySpecific.includes(specificType)) {
        return value;
      }
    }
  }

  return null; // No match found - needs manual mapping
}

/**
 * Get all available budget typologies for a dropdown
 */
export function getAllBudgetTypologies(): string[] {
  return [...new Set(Object.values(AI_TO_BUDGET_TYPOLOGY))].sort();
}

/**
 * Get budget typologies by category
 */
export function getBudgetTypologiesByCategory(): Record<string, string[]> {
  const byCategory: Record<string, string[]> = {};

  for (const [aiTypology, budgetTypology] of Object.entries(AI_TO_BUDGET_TYPOLOGY)) {
    const category = getCategoryFromAITypology(aiTypology);
    if (!byCategory[category]) {
      byCategory[category] = [];
    }
    if (!byCategory[category].includes(budgetTypology)) {
      byCategory[category].push(budgetTypology);
    }
  }

  // Sort each category's typologies
  for (const category of Object.keys(byCategory)) {
    byCategory[category].sort();
  }

  return byCategory;
}

export interface MappingResult {
  aiTypology: string;
  budgetTypology: string | null;
  quantity: number;
  code: string;
  isMapped: boolean;
}

/**
 * Map all AI analysis items to budget typologies
 * Returns both mapped and unmapped items
 */
export function mapAnalysisResultsToBudget(
  items: Array<{ typology: string; quantity: number; code: string }>
): {
  mapped: MappingResult[];
  unmapped: MappingResult[];
  all: MappingResult[];
} {
  const results: MappingResult[] = items.map((item) => {
    const budgetTypology = mapTypologyToBudget(item.typology);
    return {
      aiTypology: item.typology,
      budgetTypology,
      quantity: item.quantity,
      code: item.code,
      isMapped: budgetTypology !== null,
    };
  });

  return {
    mapped: results.filter((r) => r.isMapped),
    unmapped: results.filter((r) => !r.isMapped),
    all: results,
  };
}
