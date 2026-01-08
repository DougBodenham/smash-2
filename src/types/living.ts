// Living Budget (Apartment-based) Types

export interface LivingBudget {
  id: string;
  project_id: string;
  name: string;
  version: number;
  status: string;
  currency: string;
  show_flat_enabled: boolean;
  di_percentage: number;
  di_fixed_amount: number;
  vat_rate: number;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface ApartmentType {
  id: string;
  living_budget_id: string;
  code: string;
  name?: string;
  quantity: number;
  furnished_quantity: number;
  sort_order: number;
  created_at?: string;
}

export interface LivingTypology {
  id: string;
  name: string;
  category?: string;
  default_unit_price: number;
  sort_order: number;
  is_active: boolean;
  created_at?: string;
}

export interface LivingBudgetItem {
  id: string;
  living_budget_id: string;
  apartment_type_id: string;
  typology_id: string;
  quantity_per_unit: number;
  unit_price?: number;
  notes?: string;
  created_at?: string;
}

export interface ShowFlatItem {
  id: string;
  living_budget_id: string;
  typology_id: string;
  quantity: number;
  unit_price?: number;
  notes?: string;
  created_at?: string;
}

// Calculated totals for display
export interface LivingBudgetTotals {
  productTotal: number;
  showFlatTotal: number;
  diAmount: number;
  subtotal: number;
  vat: number;
  total: number;
}

// For creating new budgets
export interface CreateLivingBudgetInput {
  project_id: string;
  name?: string;
  currency?: string;
  di_percentage?: number;
  vat_rate?: number;
}

// For creating new apartment types
export interface CreateApartmentTypeInput {
  living_budget_id: string;
  code: string;
  name?: string;
  quantity?: number;
  furnished_quantity?: number;
}
