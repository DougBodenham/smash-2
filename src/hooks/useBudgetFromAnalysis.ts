'use client';

import { useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { mapTypologyToBudget, mapAnalysisResultsToBudget, MappingResult } from '@/config/typologyMapping';
import type { Budget, BudgetSection, BudgetItem, HybridSelection } from '@/types/database';

// Types for the hook
export interface AnalysisItem {
  code: string;
  typology: string;
  quantity: number;
  autoCoded?: boolean;
}

export interface AddToBudgetParams {
  projectId: string;
  budgetId: string | 'new';
  sectionId: string | 'new';
  sectionName?: string;
  items: AnalysisItem[];
  mode: 'replace' | 'merge' | 'append';
  floorPlanId?: string;
}

export interface AddToBudgetResult {
  success: boolean;
  budgetId: string;
  sectionId: string;
  itemsAdded: number;
  itemsUpdated: number;
  itemsSkipped: number;
  error?: string;
}

// Default prices for typologies (can be overridden from a standards table)
const DEFAULT_PRICES: Record<string, { bronze: number; silver: number; gold: number }> = {
  'Task Chair': { bronze: 350, silver: 550, gold: 850 },
  'Meeting Chair': { bronze: 200, silver: 350, gold: 550 },
  'Lounge Chair': { bronze: 800, silver: 1200, gold: 2000 },
  'Executive Task Chair': { bronze: 600, silver: 900, gold: 1400 },
  'Single Sit Stand Workstation': { bronze: 1200, silver: 1800, gold: 2800 },
  'Back to Back Workstation (Sit Stand)': { bronze: 2000, silver: 3000, gold: 4500 },
  'Single Open Plan Workstation': { bronze: 800, silver: 1200, gold: 1800 },
  '6-Person Meeting Table': { bronze: 1500, silver: 2500, gold: 4000 },
  '4-Person Round Table': { bronze: 800, silver: 1200, gold: 2000 },
  'Coffee Table': { bronze: 400, silver: 700, gold: 1200 },
  '3-Seater Sofa': { bronze: 1500, silver: 2500, gold: 4000 },
  '2-Seater Sofa': { bronze: 1200, silver: 2000, gold: 3200 },
  'Phone Booth - Single': { bronze: 4000, silver: 6000, gold: 9000 },
  'Meeting Pod - 4 Person': { bronze: 8000, silver: 12000, gold: 18000 },
  'Storage Pedestal': { bronze: 200, silver: 350, gold: 500 },
  'Bank of Lockers': { bronze: 1500, silver: 2500, gold: 4000 },
  'Monitor Arm - Single': { bronze: 100, silver: 180, gold: 300 },
  'Monitor Arm - Dual': { bronze: 150, silver: 250, gold: 400 },
};

const DEFAULT_PRICE = { bronze: 500, silver: 800, gold: 1200 };

function getPricesForTypology(typology: string): { bronze: number; silver: number; gold: number } {
  return DEFAULT_PRICES[typology] || DEFAULT_PRICE;
}

export function useBudgetFromAnalysis() {
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Use type assertion to work around Supabase type inference issues
  const db = supabase as any;

  // Fetch budgets for a project
  const fetchProjectBudgets = useCallback(async (projectId: string): Promise<Budget[]> => {
    const { data, error } = await db
      .from('budgets')
      .select('*')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching budgets:', error);
      return [];
    }

    return data || [];
  }, []);

  // Fetch sections for a budget
  const fetchBudgetSections = useCallback(async (budgetId: string): Promise<BudgetSection[]> => {
    const { data, error } = await db
      .from('budget_sections')
      .select('*')
      .eq('budget_id', budgetId)
      .order('sort_order', { ascending: true });

    if (error) {
      console.error('Error fetching sections:', error);
      return [];
    }

    return data || [];
  }, []);

  // Fetch items in a section
  const fetchSectionItems = useCallback(async (sectionId: string): Promise<BudgetItem[]> => {
    const { data, error } = await db
      .from('budget_items')
      .select('*')
      .eq('section_id', sectionId)
      .order('sort_order', { ascending: true });

    if (error) {
      console.error('Error fetching items:', error);
      return [];
    }

    return data || [];
  }, []);

  // Create a new budget
  const createBudget = useCallback(async (projectId: string, name: string): Promise<Budget | null> => {
    const { data, error } = await db
      .from('budgets')
      .insert({
        project_id: projectId,
        name,
        budget_type: 'standard',
        status: 'Draft',
        currency: 'GBP',
        delivery_cost: 0,
        consultancy_cost: 0,
        version: 1,
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating budget:', error);
      return null;
    }

    return data;
  }, []);

  // Create a new section
  const createSection = useCallback(async (budgetId: string, name: string): Promise<BudgetSection | null> => {
    // Get max sort order
    const { data: existing } = await db
      .from('budget_sections')
      .select('sort_order')
      .eq('budget_id', budgetId)
      .order('sort_order', { ascending: false })
      .limit(1);

    const nextOrder = (existing?.[0]?.sort_order || 0) + 1;

    const { data, error } = await db
      .from('budget_sections')
      .insert({
        budget_id: budgetId,
        name,
        sort_order: nextOrder,
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating section:', error);
      return null;
    }

    return data;
  }, []);

  // Delete all items in a section
  const deleteItemsInSection = useCallback(async (sectionId: string): Promise<boolean> => {
    const { error } = await db
      .from('budget_items')
      .delete()
      .eq('section_id', sectionId);

    if (error) {
      console.error('Error deleting items:', error);
      return false;
    }

    return true;
  }, []);

  // Main function to add analysis results to budget
  const addAnalysisToBudget = useCallback(async (params: AddToBudgetParams): Promise<AddToBudgetResult> => {
    setIsProcessing(true);
    setError(null);

    try {
      const { projectId, budgetId, sectionId, sectionName, items, mode, floorPlanId } = params;

      // 1. Handle budget creation if needed
      let targetBudgetId = budgetId;
      if (budgetId === 'new') {
        const newBudget = await createBudget(projectId, 'AI Generated Budget');
        if (!newBudget) {
          throw new Error('Failed to create budget');
        }
        targetBudgetId = newBudget.id;
      }

      // 2. Handle section creation if needed
      let targetSectionId = sectionId;
      if (sectionId === 'new') {
        const name = sectionName || 'AI Analysis Results';
        const newSection = await createSection(targetBudgetId, name);
        if (!newSection) {
          throw new Error('Failed to create section');
        }
        targetSectionId = newSection.id;
      }

      // 3. Map AI items to budget typologies
      const mappingResults = mapAnalysisResultsToBudget(items);

      // 4. Handle existing items based on mode
      let itemsUpdated = 0;
      let existingItems: BudgetItem[] = [];

      if (mode === 'replace') {
        await deleteItemsInSection(targetSectionId);
      } else if (mode === 'merge') {
        existingItems = await fetchSectionItems(targetSectionId);
      }

      // 5. Get max sort order for new items
      let sortOrder = 0;
      if (mode !== 'replace') {
        const { data: maxOrder } = await db
          .from('budget_items')
          .select('sort_order')
          .eq('section_id', targetSectionId)
          .order('sort_order', { ascending: false })
          .limit(1);
        sortOrder = (maxOrder?.[0]?.sort_order || 0);
      }

      // 6. Prepare and insert items
      const itemsToInsert: Partial<BudgetItem>[] = [];
      const itemsToUpdate: { id: string; quantity: number }[] = [];

      for (const mappedItem of mappingResults.all) {
        const typologyName = mappedItem.budgetTypology || mappedItem.aiTypology;
        const prices = getPricesForTypology(typologyName);

        if (mode === 'merge' && existingItems.length > 0) {
          // Check for existing item with same typology
          const existing = existingItems.find(
            (e) => e.typology_name.toLowerCase() === typologyName.toLowerCase()
          );

          if (existing) {
            // Update quantity
            itemsToUpdate.push({
              id: existing.id,
              quantity: existing.quantity + mappedItem.quantity,
            });
            itemsUpdated++;
            continue;
          }
        }

        // New item to insert
        sortOrder++;
        itemsToInsert.push({
          budget_id: targetBudgetId,
          section_id: targetSectionId,
          typology_name: typologyName,
          category: mappedItem.aiTypology, // Keep original AI typology as category for reference
          quantity: mappedItem.quantity,
          bronze_unit_price: prices.bronze,
          silver_unit_price: prices.silver,
          gold_unit_price: prices.gold,
          hybrid_selection: 'silver' as HybridSelection,
          carbon_kg: 0,
          volume_m3: 0,
          sort_order: sortOrder,
        });
      }

      // 7. Execute updates
      for (const update of itemsToUpdate) {
        await db
          .from('budget_items')
          .update({ quantity: update.quantity })
          .eq('id', update.id);
      }

      // 8. Execute inserts
      if (itemsToInsert.length > 0) {
        const { error: insertError } = await db
          .from('budget_items')
          .insert(itemsToInsert);

        if (insertError) {
          throw new Error(`Failed to insert items: ${insertError.message}`);
        }
      }

      setIsProcessing(false);
      return {
        success: true,
        budgetId: targetBudgetId,
        sectionId: targetSectionId,
        itemsAdded: itemsToInsert.length,
        itemsUpdated,
        itemsSkipped: 0,
      };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      setIsProcessing(false);
      return {
        success: false,
        budgetId: '',
        sectionId: '',
        itemsAdded: 0,
        itemsUpdated: 0,
        itemsSkipped: 0,
        error: errorMessage,
      };
    }
  }, [createBudget, createSection, deleteItemsInSection, fetchSectionItems]);

  // Preview mapping without making changes
  const previewMapping = useCallback((items: AnalysisItem[]) => {
    return mapAnalysisResultsToBudget(items);
  }, []);

  return {
    addAnalysisToBudget,
    previewMapping,
    fetchProjectBudgets,
    fetchBudgetSections,
    fetchSectionItems,
    isProcessing,
    error,
  };
}

export default useBudgetFromAnalysis;
