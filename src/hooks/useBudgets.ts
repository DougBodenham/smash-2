// @ts-nocheck
// Type checking disabled due to complex Supabase type inference issues
// TODO: Fix Database type to properly match Supabase client expectations
'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { createClient } from '@/lib/supabase/client';
import type {
  Budget as DbBudget,
  BudgetSection as DbBudgetSection,
  BudgetItem as DbBudgetItem,
  BudgetItemQuantity as DbBudgetItemQuantity,
} from '@/types/database';
import type {
  Budget,
  BudgetSection,
  BudgetItem,
  BudgetType,
  BudgetStatus,
  HybridTier,
  Currency,
  FloorColumn,
} from '@/types/budget';

// Create authenticated client that reads session from cookies
// Cast to any to avoid strict type checking issues with the Database type
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const supabase = createClient() as any;

// ===========================================
// TYPE TRANSFORMERS
// ===========================================

// Map DB status (Title case) to frontend status (lowercase)
function mapDbStatusToFrontend(dbStatus: string): BudgetStatus {
  const mapping: Record<string, BudgetStatus> = {
    'Draft': 'draft',
    'Issued': 'issued',
    'Approved': 'approved',
  };
  return mapping[dbStatus] || 'draft';
}

// Map frontend status to DB status
function mapFrontendStatusToDb(status: BudgetStatus): string {
  const mapping: Record<BudgetStatus, string> = {
    'draft': 'Draft',
    'issued': 'Issued',
    'approved': 'Approved',
  };
  return mapping[status];
}

// Transform DB budget to frontend format
function transformBudgetFromDb(
  dbBudget: DbBudget,
  sections: (DbBudgetSection & { items: DbBudgetItem[] })[],
  floorQuantities: DbBudgetItemQuantity[]
): Budget {
  // Group floor quantities by item
  const floorQtyByItem: Record<string, Record<string, number>> = {};
  floorQuantities.forEach(fq => {
    if (fq.budget_item_id && fq.section_id) {
      if (!floorQtyByItem[fq.budget_item_id]) {
        floorQtyByItem[fq.budget_item_id] = {};
      }
      // section_id is used as floor identifier for multi-floor budgets
      floorQtyByItem[fq.budget_item_id][fq.section_id] = fq.quantity;
    }
  });

  // Extract floors from floor quantities (unique section IDs)
  const floorIds = new Set<string>();
  floorQuantities.forEach(fq => {
    if (fq.section_id) floorIds.add(fq.section_id);
  });

  // Build floors array
  const floors: FloorColumn[] = Array.from(floorIds).map((id, idx) => ({
    id,
    name: `Level ${idx + 1}`,
    shortName: `L${idx + 1}`,
  }));

  // Transform sections and items
  const transformedSections: BudgetSection[] = sections
    .sort((a, b) => a.sort_order - b.sort_order)
    .map(section => ({
      id: section.id,
      name: section.name,
      isCollapsed: false,
      items: section.items
        .sort((a, b) => a.sort_order - b.sort_order)
        .map(item => {
          const itemFloorQty = floorQtyByItem[item.id] || {};
          const totalQty = Object.values(itemFloorQty).reduce((sum, q) => sum + q, 0);

          return {
            id: item.id,
            typology: item.typology_name,
            category: item.category || '',
            quantity: item.quantity,
            floorQuantities: Object.keys(itemFloorQty).length > 0 ? itemFloorQty : undefined,
            bronze: item.bronze_unit_price,
            silver: item.silver_unit_price,
            gold: item.gold_unit_price,
            hybridTier: (item.hybrid_selection || 'bronze') as HybridTier,
            totalQuantity: totalQty > 0 ? totalQty : undefined,
          };
        }),
    }));

  return {
    id: dbBudget.id,
    projectId: dbBudget.project_id || '',
    title: dbBudget.name,
    type: dbBudget.budget_type as BudgetType,
    status: mapDbStatusToFrontend(dbBudget.status),
    currency: (dbBudget.currency || 'GBP') as Currency,
    headCount: dbBudget.head_count || 0,
    areaSqFt: dbBudget.area_sqft || 0,
    deliveryInstallation: dbBudget.delivery_cost,
    consultancy: dbBudget.consultancy_cost,
    sections: transformedSections,
    floors: floors.length > 0 ? floors : undefined,
    createdAt: dbBudget.created_at,
    updatedAt: dbBudget.updated_at,
  };
}

// ===========================================
// HOOKS
// ===========================================

// Budget summary type for list views
export interface BudgetSummary {
  id: string;
  name: string;
  budgetType: BudgetType;
  status: BudgetStatus;
  currency: string;
  headCount: number | null;
  areaSqft: number | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

// Fetch all budgets for a project
export function useBudgets(projectId: string) {
  const [budgets, setBudgets] = useState<BudgetSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchBudgets = useCallback(async () => {
    if (!projectId) {
      setBudgets([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { data, error: fetchError } = await supabase
        .from('budgets')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false });

      if (fetchError) throw fetchError;

      const transformed: BudgetSummary[] = (data || []).map((b: DbBudget) => ({
        id: b.id,
        name: b.name,
        budgetType: b.budget_type as BudgetType,
        status: mapDbStatusToFrontend(b.status),
        currency: b.currency,
        headCount: b.head_count,
        areaSqft: b.area_sqft,
        version: b.version,
        createdAt: b.created_at,
        updatedAt: b.updated_at,
      }));

      setBudgets(transformed);
    } catch (err) {
      console.error('Error fetching budgets:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch budgets');
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    fetchBudgets();
  }, [fetchBudgets]);

  return { budgets, loading, error, refetch: fetchBudgets };
}

// Helper to log Supabase errors with full details
function logSupabaseError(context: string, error: unknown) {
  console.error(`=== ${context} ===`);
  if (error && typeof error === 'object') {
    const e = error as { message?: string; details?: string; hint?: string; code?: string };
    console.error('Message:', e.message || 'No message');
    console.error('Details:', e.details || 'No details');
    console.error('Hint:', e.hint || 'No hint');
    console.error('Code:', e.code || 'No code');
    console.error('Full error:', JSON.stringify(error, null, 2));
  } else {
    console.error('Error:', error);
  }
}

// Fetch single budget with all sections and items
export function useBudget(budgetId: string) {
  const [budget, setBudget] = useState<Budget | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchBudget = useCallback(async () => {
    console.log('=== useBudget: fetchBudget called ===');
    console.log('Budget ID:', budgetId);

    if (!budgetId) {
      console.log('No budget ID provided, returning null');
      setBudget(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // Fetch budget header
      console.log('Fetching budget header...');
      console.log('Query: SELECT * FROM budgets WHERE id =', budgetId);

      const { data: rawBudgetData, error: budgetError } = await supabase
        .from('budgets')
        .select('*')
        .eq('id', budgetId)
        .single();

      if (budgetError) {
        logSupabaseError('Budget header fetch error', budgetError);
        throw budgetError;
      }

      if (!rawBudgetData) {
        throw new Error('Budget not found');
      }

      // Cast to expected type
      const budgetData = rawBudgetData as DbBudget;

      console.log('Budget header fetched successfully:', budgetData);

      // Fetch sections
      console.log('Fetching sections...');
      console.log('Query: SELECT * FROM budget_sections WHERE budget_id =', budgetId);

      const { data: rawSectionsData, error: sectionsError } = await supabase
        .from('budget_sections')
        .select('*')
        .eq('budget_id', budgetId)
        .order('sort_order', { ascending: true });

      if (sectionsError) {
        logSupabaseError('Sections fetch error', sectionsError);
        throw sectionsError;
      }

      const sectionsData = (rawSectionsData || []) as DbBudgetSection[];
      console.log('Sections fetched:', sectionsData.length, 'sections');

      // Fetch items
      console.log('Fetching items...');
      console.log('Query: SELECT * FROM budget_items WHERE budget_id =', budgetId);

      const { data: rawItemsData, error: itemsError } = await supabase
        .from('budget_items')
        .select('*')
        .eq('budget_id', budgetId)
        .order('sort_order', { ascending: true });

      if (itemsError) {
        logSupabaseError('Items fetch error', itemsError);
        throw itemsError;
      }

      const itemsData = (rawItemsData || []) as DbBudgetItem[];
      console.log('Items fetched:', itemsData.length, 'items');

      // Fetch floor quantities (for multi-floor budgets)
      let floorQuantities: DbBudgetItemQuantity[] = [];
      if (budgetData.budget_type === 'multi-floor') {
        const itemIds = itemsData.map(i => i.id);
        if (itemIds.length > 0) {
          console.log('Fetching floor quantities for multi-floor budget...');
          const { data: rawFloorQtyData, error: floorQtyError } = await supabase
            .from('budget_item_quantities')
            .select('*')
            .in('budget_item_id', itemIds);

          if (floorQtyError) {
            logSupabaseError('Floor quantities fetch error', floorQtyError);
            throw floorQtyError;
          }
          floorQuantities = (rawFloorQtyData || []) as DbBudgetItemQuantity[];
          console.log('Floor quantities fetched:', floorQuantities.length);
        }
      }

      // Group items by section
      const itemsBySection: Record<string, DbBudgetItem[]> = {};
      itemsData.forEach((item: DbBudgetItem) => {
        if (item.section_id) {
          if (!itemsBySection[item.section_id]) {
            itemsBySection[item.section_id] = [];
          }
          itemsBySection[item.section_id].push(item);
        }
      });

      // Build sections with items
      const sectionsWithItems = (sectionsData || []).map((section: DbBudgetSection) => ({
        ...section,
        items: itemsBySection[section.id] || [],
      }));

      // Transform to frontend format
      console.log('Transforming to frontend format...');
      const transformed = transformBudgetFromDb(
        budgetData as DbBudget,
        sectionsWithItems,
        floorQuantities
      );

      console.log('Budget transformed successfully:', {
        id: transformed.id,
        title: transformed.title,
        sectionsCount: transformed.sections.length,
        itemsCount: transformed.sections.reduce((sum, s) => sum + s.items.length, 0),
      });

      setBudget(transformed);
    } catch (err) {
      logSupabaseError('Error fetching budget', err);
      const errorMessage = err && typeof err === 'object' && 'message' in err
        ? (err as { message: string }).message
        : 'Failed to fetch budget';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  }, [budgetId]);

  useEffect(() => {
    fetchBudget();
  }, [fetchBudget]);

  return { budget, loading, error, refetch: fetchBudget };
}

// Create a new budget
export function useCreateBudget() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const createBudget = async (data: {
    projectId: string;
    name: string;
    budgetType: BudgetType;
    currency?: Currency;
    headCount?: number;
    areaSqFt?: number;
  }): Promise<string | null> => {
    console.log('=== useCreateBudget: createBudget called ===');
    console.log('Input data:', JSON.stringify(data, null, 2));

    setLoading(true);
    setError(null);

    try {
      const insertData = {
        project_id: data.projectId,
        name: data.name,
        budget_type: data.budgetType,
        status: 'Draft',
        currency: data.currency || 'GBP',
        head_count: data.headCount || 0,
        area_sqft: data.areaSqFt || 0,
        delivery_cost: 0,
        consultancy_cost: 0,
        version: 1,
      };

      console.log('Inserting budget with data:', JSON.stringify(insertData, null, 2));

      const { data: budget, error: insertError } = await supabase
        .from('budgets')
        .insert(insertData)
        .select()
        .single();

      if (insertError) {
        logSupabaseError('Budget insert error', insertError);
        throw insertError;
      }

      console.log('Budget created successfully:', budget);
      console.log('New budget ID:', budget.id);

      // Create a default section
      console.log('Creating default section...');
      const { data: section, error: sectionError } = await supabase
        .from('budget_sections')
        .insert({
          budget_id: budget.id,
          name: 'Section 1',
          sort_order: 0,
        })
        .select()
        .single();

      if (sectionError) {
        logSupabaseError('Section insert error', sectionError);
        throw sectionError;
      }

      console.log('Default section created:', section);
      console.log('=== Budget creation complete ===');

      return budget.id;
    } catch (err) {
      logSupabaseError('Error creating budget', err);
      const errorMessage = err && typeof err === 'object' && 'message' in err
        ? (err as { message: string }).message
        : 'Failed to create budget';
      setError(errorMessage);
      return null;
    } finally {
      setLoading(false);
    }
  };

  return { createBudget, loading, error };
}

// Save status type
export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

// Save budget with sections and items (supports auto-save)
export function useSaveBudget() {
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastSaveRef = useRef<number>(0);

  // Debounced save function
  const saveBudget = useCallback(async (budget: Budget, immediate = false): Promise<boolean> => {
    // Clear existing timeout
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    // Debounce logic (skip if immediate)
    if (!immediate) {
      const now = Date.now();
      const timeSinceLastSave = now - lastSaveRef.current;
      if (timeSinceLastSave < 1000) {
        // Queue save for later
        return new Promise((resolve) => {
          saveTimeoutRef.current = setTimeout(async () => {
            const result = await saveBudget(budget, true);
            resolve(result);
          }, 1000 - timeSinceLastSave);
        });
      }
    }

    setSaveStatus('saving');
    setError(null);
    lastSaveRef.current = Date.now();

    try {
      // 1. Update budget header
      const { error: budgetError } = await supabase
        .from('budgets')
        .update({
          name: budget.title,
          budget_type: budget.type,
          status: mapFrontendStatusToDb(budget.status),
          currency: budget.currency,
          head_count: budget.headCount,
          area_sqft: budget.areaSqFt,
          delivery_cost: budget.deliveryInstallation,
          consultancy_cost: budget.consultancy,
          updated_at: new Date().toISOString(),
        })
        .eq('id', budget.id);

      if (budgetError) throw budgetError;

      // 2. Get existing sections
      const { data: existingSections } = await supabase
        .from('budget_sections')
        .select('id')
        .eq('budget_id', budget.id);

      const existingSectionIds = new Set<string>((existingSections || []).map((s: { id: string }) => s.id));
      const currentSectionIds = new Set<string>(budget.sections.map((s: BudgetSection) => s.id));

      // Delete removed sections
      const sectionsToDelete = Array.from(existingSectionIds).filter((id: string) => !currentSectionIds.has(id));
      if (sectionsToDelete.length > 0) {
        // Delete items in these sections first
        await supabase
          .from('budget_items')
          .delete()
          .in('section_id', sectionsToDelete);

        await supabase
          .from('budget_sections')
          .delete()
          .in('id', sectionsToDelete);
      }

      // 3. Upsert sections
      for (let i = 0; i < budget.sections.length; i++) {
        const section = budget.sections[i];

        const { error: sectionError } = await supabase
          .from('budget_sections')
          .upsert({
            id: section.id,
            budget_id: budget.id,
            name: section.name,
            sort_order: i,
          });

        if (sectionError) throw sectionError;

        // 4. Get existing items for this section
        const { data: existingItems } = await supabase
          .from('budget_items')
          .select('id')
          .eq('section_id', section.id);

        const existingItemIds = new Set<string>((existingItems || []).map((item: { id: string }) => item.id));
        const currentItemIds = new Set<string>(section.items.map((item: BudgetItem) => item.id));

        // Delete removed items
        const itemsToDelete = Array.from(existingItemIds).filter((id: string) => !currentItemIds.has(id));
        if (itemsToDelete.length > 0) {
          // Delete floor quantities first
          await supabase
            .from('budget_item_quantities')
            .delete()
            .in('budget_item_id', itemsToDelete);

          await supabase
            .from('budget_items')
            .delete()
            .in('id', itemsToDelete);
        }

        // 5. Upsert items
        for (let j = 0; j < section.items.length; j++) {
          const item = section.items[j];

          const { error: itemError } = await supabase
            .from('budget_items')
            .upsert({
              id: item.id,
              budget_id: budget.id,
              section_id: section.id,
              typology_name: item.typology,
              category: item.category || null,
              bronze_unit_price: item.bronze,
              silver_unit_price: item.silver,
              gold_unit_price: item.gold,
              hybrid_selection: item.hybridTier,
              quantity: item.quantity,
              sort_order: j,
            });

          if (itemError) throw itemError;

          // 6. Handle floor quantities for multi-floor budgets
          if (budget.type === 'multi-floor' && item.floorQuantities) {
            // Delete existing floor quantities for this item
            await supabase
              .from('budget_item_quantities')
              .delete()
              .eq('budget_item_id', item.id);

            // Insert new floor quantities
            const floorQtyInserts = Object.entries(item.floorQuantities).map(([floorId, qty]) => ({
              budget_item_id: item.id,
              section_id: floorId, // Using section_id as floor identifier
              quantity: qty,
            }));

            if (floorQtyInserts.length > 0) {
              const { error: floorQtyError } = await supabase
                .from('budget_item_quantities')
                .insert(floorQtyInserts);

              if (floorQtyError) throw floorQtyError;
            }
          }
        }
      }

      setSaveStatus('saved');

      // Reset to idle after 2 seconds
      setTimeout(() => {
        setSaveStatus('idle');
      }, 2000);

      return true;
    } catch (err) {
      console.error('Error saving budget:', err);
      setError(err instanceof Error ? err.message : 'Failed to save budget');
      setSaveStatus('error');
      return false;
    }
  }, []);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, []);

  return { saveBudget, saveStatus, error };
}

// Delete a budget
export function useDeleteBudget() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const deleteBudget = async (budgetId: string): Promise<boolean> => {
    setLoading(true);
    setError(null);

    try {
      // Get all items for this budget
      const { data: items } = await supabase
        .from('budget_items')
        .select('id')
        .eq('budget_id', budgetId);

      // Delete floor quantities
      if (items && items.length > 0) {
        const itemIds = items.map(i => i.id);
        await supabase
          .from('budget_item_quantities')
          .delete()
          .in('budget_item_id', itemIds);
      }

      // Delete items
      await supabase
        .from('budget_items')
        .delete()
        .eq('budget_id', budgetId);

      // Delete sections
      await supabase
        .from('budget_sections')
        .delete()
        .eq('budget_id', budgetId);

      // Delete budget
      const { error: deleteError } = await supabase
        .from('budgets')
        .delete()
        .eq('id', budgetId);

      if (deleteError) throw deleteError;

      return true;
    } catch (err) {
      console.error('Error deleting budget:', err);
      setError(err instanceof Error ? err.message : 'Failed to delete budget');
      return false;
    } finally {
      setLoading(false);
    }
  };

  return { deleteBudget, loading, error };
}
