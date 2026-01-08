import { supabase } from '@/lib/supabase';
import type {
  LivingBudget,
  ApartmentType,
  LivingTypology,
  LivingBudgetItem,
  ShowFlatItem,
} from '@/types/living';

// Use any to bypass type checking for tables not yet in generated types
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

interface LivingBudgetData {
  budget: LivingBudget;
  apartmentTypes: ApartmentType[];
  typologies: LivingTypology[];
  items: LivingBudgetItem[];
  showFlatItems: ShowFlatItem[];
}

/**
 * Load all data for a living budget
 */
export async function loadLivingBudgetData(budgetId: string): Promise<LivingBudgetData | null> {
  try {
    // Load budget
    const { data: budget, error: budgetError } = await db
      .from('living_budgets')
      .select('*')
      .eq('id', budgetId)
      .single();

    if (budgetError || !budget) return null;

    // Load apartment types
    const { data: apartmentTypes } = await db
      .from('apartment_types')
      .select('*')
      .eq('living_budget_id', budgetId)
      .order('sort_order');

    // Load all active typologies
    const { data: typologies } = await db
      .from('living_typologies')
      .select('*')
      .eq('is_active', true)
      .order('sort_order');

    // Load budget items
    const { data: items } = await db
      .from('living_budget_items')
      .select('*')
      .eq('living_budget_id', budgetId);

    // Load show flat items
    const { data: showFlatItems } = await db
      .from('show_flat_items')
      .select('*')
      .eq('living_budget_id', budgetId);

    return {
      budget,
      apartmentTypes: apartmentTypes || [],
      typologies: typologies || [],
      items: items || [],
      showFlatItems: showFlatItems || [],
    };
  } catch (error) {
    console.error('Error loading living budget data:', error);
    return null;
  }
}

/**
 * Calculate total quantities per typology from living budget
 */
export function calculateTypologyQuantities(
  data: LivingBudgetData
): Record<string, { quantity: number; typologyName: string; unitPrice: number }> {
  const quantities: Record<string, { quantity: number; typologyName: string; unitPrice: number }> = {};

  for (const typ of data.typologies) {
    // Calculate total from apartment types
    let total = 0;
    for (const apt of data.apartmentTypes) {
      const cell = data.items.find(
        i => i.apartment_type_id === apt.id && i.typology_id === typ.id
      );
      total += (cell?.quantity_per_unit || 0) * apt.quantity;
    }

    // Add show flat quantity
    const showFlat = data.showFlatItems.find(i => i.typology_id === typ.id);
    total += showFlat?.quantity || 0;

    quantities[typ.id] = {
      quantity: total,
      typologyName: typ.name,
      unitPrice: typ.default_unit_price,
    };
  }

  return quantities;
}

/**
 * Sync living budget quantities to a quote
 * Creates or updates line items in the quote to match budget quantities
 */
export async function syncToQuote(
  livingBudgetId: string,
  quoteId: string
): Promise<{ success: boolean; error?: string; syncedItems: number }> {
  try {
    // Load budget data
    const data = await loadLivingBudgetData(livingBudgetId);
    if (!data) {
      return { success: false, error: 'Budget not found', syncedItems: 0 };
    }

    // Calculate quantities
    const quantities = calculateTypologyQuantities(data);

    let syncedItems = 0;

    // For each typology, find or create a line item in the quote
    for (const [typologyId, info] of Object.entries(quantities)) {
      if (info.quantity === 0) continue;

      // Try to find existing line item by description match
      const { data: existingItems } = await db
        .from('line_items')
        .select('id, quantity')
        .eq('quote_id', quoteId)
        .ilike('description', `%${info.typologyName}%`)
        .limit(1);

      if (existingItems && existingItems.length > 0) {
        // Update existing item
        await db
          .from('line_items')
          .update({
            quantity: info.quantity,
            updated_at: new Date().toISOString(),
          })
          .eq('id', existingItems[0].id);
        syncedItems++;
      } else {
        // Create new line item
        await db
          .from('line_items')
          .insert({
            quote_id: quoteId,
            description: info.typologyName,
            quantity: info.quantity,
            unit_price: info.unitPrice,
            source: 'living_budget',
            source_id: livingBudgetId,
          });
        syncedItems++;
      }
    }

    return { success: true, syncedItems };
  } catch (error) {
    console.error('Error syncing to quote:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      syncedItems: 0,
    };
  }
}

/**
 * Calculate budget totals
 */
export function calculateBudgetTotals(data: LivingBudgetData) {
  const quantities = calculateTypologyQuantities(data);

  // Product total
  const productTotal = Object.values(quantities).reduce(
    (sum, info) => sum + info.quantity * info.unitPrice,
    0
  );

  // Show flat total (already included in quantities, but calculate separately for display)
  const showFlatTotal = data.showFlatItems.reduce((sum, item) => {
    const typology = data.typologies.find(t => t.id === item.typology_id);
    return sum + (item.quantity * (typology?.default_unit_price || 0));
  }, 0);

  // D&I
  const diAmount = data.budget.di_percentage
    ? productTotal * (data.budget.di_percentage / 100)
    : data.budget.di_fixed_amount || 0;

  // Subtotal
  const subtotal = productTotal + diAmount;

  // VAT
  const vat = subtotal * ((data.budget.vat_rate || 20) / 100);

  return {
    productTotal,
    showFlatTotal,
    diAmount,
    subtotal,
    vat,
    total: subtotal + vat,
  };
}

/**
 * Export living budget to a summary format
 */
export function exportBudgetSummary(data: LivingBudgetData) {
  const quantities = calculateTypologyQuantities(data);
  const totals = calculateBudgetTotals(data);

  return {
    budget: {
      id: data.budget.id,
      name: data.budget.name,
      currency: data.budget.currency,
    },
    apartmentTypes: data.apartmentTypes.map(apt => ({
      code: apt.code,
      name: apt.name,
      quantity: apt.quantity,
      furnishedQuantity: apt.furnished_quantity,
    })),
    lineItems: Object.entries(quantities)
      .filter(([, info]) => info.quantity > 0)
      .map(([typologyId, info]) => ({
        typologyId,
        name: info.typologyName,
        quantity: info.quantity,
        unitPrice: info.unitPrice,
        total: info.quantity * info.unitPrice,
      })),
    totals,
  };
}
