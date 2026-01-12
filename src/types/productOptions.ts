// Product Options Board Types

export type PriceTier = 'bronze' | 'silver' | 'gold';

export interface ProductOptionsBoard {
  id: string;
  budget_id: string;
  name: string;
  status: 'draft' | 'in_progress' | 'complete' | 'approved';
  created_at: string;
  updated_at: string;
}

export interface ProductOption {
  id: string;
  board_id: string;
  budget_item_id: string;
  price_tier: PriceTier;
  product_name: string | null;
  manufacturer: string | null;
  range_name: string | null;
  description: string | null;
  unit_price: number | null;
  image_url: string | null;
  is_preferred: boolean;
  sort_order: number;
  created_at: string;
}

export interface BudgetItemWithOptions {
  id: string;
  section_id: string | null;
  section_name?: string;
  section_sort_order?: number;
  typology_name: string;
  category: string | null;
  quantity: number;
  bronze_unit_price: number | null;
  silver_unit_price: number | null;
  gold_unit_price: number | null;
  sort_order: number;
  options: {
    bronze?: ProductOption;
    silver?: ProductOption;
    gold?: ProductOption;
  };
  preferredTier?: PriceTier;
}

export interface OptionsCompletionStatus {
  total: number;
  complete: number;
  percentage: number;
}

// For creating/updating options
export interface ProductOptionInput {
  product_name?: string | null;
  manufacturer?: string | null;
  range_name?: string | null;
  description?: string | null;
  unit_price?: number | null;
  image_url?: string | null;
  is_preferred?: boolean;
}
