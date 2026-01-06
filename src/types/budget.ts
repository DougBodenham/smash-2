// Budget Module Types

export type BudgetType = 'standard' | 'multi-floor';
export type BudgetStatus = 'draft' | 'issued' | 'approved';
export type HybridTier = 'bronze' | 'silver' | 'gold';
export type Currency = 'GBP' | 'USD' | 'EUR';

export interface BudgetItem {
  id: string;
  typology: string;
  category: string;
  quantity: number;
  // For multi-floor budgets, quantity per floor
  floorQuantities?: Record<string, number>;
  bronze: number;
  silver: number;
  gold: number;
  hybridTier: HybridTier;
  // Calculated fields
  totalQuantity?: number;
  total?: number;
}

export interface BudgetSection {
  id: string;
  name: string;
  isCollapsed: boolean;
  items: BudgetItem[];
}

export interface FloorColumn {
  id: string;
  name: string; // e.g., "GF", "L1", "Level 1 - Reception"
  shortName: string; // e.g., "GF", "L1", "L2"
}

export interface BudgetTotals {
  furnitureTotal: number;
  deliveryInstallation: number;
  consultancy: number;
  grandTotal: number;
  costPerHead: number;
  costPerSqFt: number;
}

export interface Budget {
  id: string;
  projectId: string;
  title: string;
  type: BudgetType;
  status: BudgetStatus;
  currency: Currency;
  headCount: number;
  areaSqFt: number;
  deliveryInstallation: number;
  consultancy: number;
  sections: BudgetSection[];
  // For multi-floor budgets
  floors?: FloorColumn[];
  createdAt: string;
  updatedAt: string;
}

// Calculation helpers
export function calculateItemTotal(item: BudgetItem): number {
  const price = item[item.hybridTier];
  const qty = item.totalQuantity ?? item.quantity;
  return qty * price;
}

export function calculateItemTotalForTier(item: BudgetItem, tier: HybridTier): number {
  const qty = item.totalQuantity ?? item.quantity;
  return qty * item[tier];
}

export function calculateSectionTotals(section: BudgetSection): {
  bronze: number;
  silver: number;
  gold: number;
  hybrid: number;
} {
  return section.items.reduce(
    (acc, item) => {
      const qty = item.totalQuantity ?? item.quantity;
      return {
        bronze: acc.bronze + qty * item.bronze,
        silver: acc.silver + qty * item.silver,
        gold: acc.gold + qty * item.gold,
        hybrid: acc.hybrid + calculateItemTotal(item),
      };
    },
    { bronze: 0, silver: 0, gold: 0, hybrid: 0 }
  );
}

export function calculateBudgetTotals(
  budget: Budget
): {
  bronze: BudgetTotals;
  silver: BudgetTotals;
  gold: BudgetTotals;
  hybrid: BudgetTotals;
} {
  const furnitureTotals = budget.sections.reduce(
    (acc, section) => {
      const sectionTotals = calculateSectionTotals(section);
      return {
        bronze: acc.bronze + sectionTotals.bronze,
        silver: acc.silver + sectionTotals.silver,
        gold: acc.gold + sectionTotals.gold,
        hybrid: acc.hybrid + sectionTotals.hybrid,
      };
    },
    { bronze: 0, silver: 0, gold: 0, hybrid: 0 }
  );

  const createTotals = (furnitureTotal: number): BudgetTotals => {
    const grandTotal = furnitureTotal + budget.deliveryInstallation + budget.consultancy;
    return {
      furnitureTotal,
      deliveryInstallation: budget.deliveryInstallation,
      consultancy: budget.consultancy,
      grandTotal,
      costPerHead: budget.headCount > 0 ? grandTotal / budget.headCount : 0,
      costPerSqFt: budget.areaSqFt > 0 ? grandTotal / budget.areaSqFt : 0,
    };
  };

  return {
    bronze: createTotals(furnitureTotals.bronze),
    silver: createTotals(furnitureTotals.silver),
    gold: createTotals(furnitureTotals.gold),
    hybrid: createTotals(furnitureTotals.hybrid),
  };
}

// Helper to calculate total quantity across floors for multi-floor budgets
export function calculateFloorTotalQuantity(item: BudgetItem): number {
  if (!item.floorQuantities) return item.quantity;
  return Object.values(item.floorQuantities).reduce((sum, qty) => sum + qty, 0);
}

// Create a new empty budget item
export function createEmptyBudgetItem(id: string): BudgetItem {
  return {
    id,
    typology: '',
    category: '',
    quantity: 0,
    bronze: 0,
    silver: 0,
    gold: 0,
    hybridTier: 'silver',
  };
}

// Create a new empty section
export function createEmptySection(id: string, name: string): BudgetSection {
  return {
    id,
    name,
    isCollapsed: false,
    items: [],
  };
}

// Default floors for multi-floor budgets
export function createDefaultFloors(): FloorColumn[] {
  return [
    { id: 'floor-gf', name: 'Ground Floor', shortName: 'GF' },
    { id: 'floor-l1', name: 'Level 1', shortName: 'L1' },
    { id: 'floor-l2', name: 'Level 2', shortName: 'L2' },
  ];
}
