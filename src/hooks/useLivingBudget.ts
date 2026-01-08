'use client';

import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import type {
  LivingBudget,
  ApartmentType,
  LivingTypology,
  LivingBudgetItem,
  ShowFlatItem,
} from '@/types/living';

// Type-safe wrapper for Supabase queries on tables not yet in generated types
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

export function useLivingBudget(budgetId: string | null) {
  const [budget, setBudget] = useState<LivingBudget | null>(null);
  const [apartmentTypes, setApartmentTypes] = useState<ApartmentType[]>([]);
  const [typologies, setTypologies] = useState<LivingTypology[]>([]);
  const [items, setItems] = useState<LivingBudgetItem[]>([]);
  const [showFlatItems, setShowFlatItems] = useState<ShowFlatItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadBudget = useCallback(async () => {
    if (!budgetId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // Load budget
      const { data: budgetData, error: budgetError } = await db
        .from('living_budgets')
        .select('*')
        .eq('id', budgetId)
        .single();

      if (budgetError) throw budgetError;

      // Load apartment types
      const { data: apartmentData, error: apartmentError } = await db
        .from('apartment_types')
        .select('*')
        .eq('living_budget_id', budgetId)
        .order('sort_order');

      if (apartmentError) throw apartmentError;

      // Load all active typologies
      const { data: typologyData, error: typologyError } = await db
        .from('living_typologies')
        .select('*')
        .eq('is_active', true)
        .order('sort_order');

      if (typologyError) throw typologyError;

      // Load budget items (the grid cells)
      const { data: itemsData, error: itemsError } = await db
        .from('living_budget_items')
        .select('*')
        .eq('living_budget_id', budgetId);

      if (itemsError) throw itemsError;

      // Load show flat items
      const { data: showFlatData, error: showFlatError } = await db
        .from('show_flat_items')
        .select('*')
        .eq('living_budget_id', budgetId);

      if (showFlatError) throw showFlatError;

      setBudget(budgetData);
      setApartmentTypes(apartmentData || []);
      setTypologies(typologyData || []);
      setItems(itemsData || []);
      setShowFlatItems(showFlatData || []);
    } catch (err) {
      console.error('Error loading living budget:', err);
      setError(err instanceof Error ? err.message : 'Failed to load budget');
    } finally {
      setLoading(false);
    }
  }, [budgetId]);

  useEffect(() => {
    loadBudget();
  }, [loadBudget]);

  // Update a cell value (quantity per unit for an apartment type and typology)
  const updateCell = useCallback(async (
    apartmentTypeId: string,
    typologyId: string,
    quantity: number
  ) => {
    if (!budgetId) return;

    try {
      const { data, error } = await db
        .from('living_budget_items')
        .upsert({
          living_budget_id: budgetId,
          apartment_type_id: apartmentTypeId,
          typology_id: typologyId,
          quantity_per_unit: quantity,
        }, {
          onConflict: 'living_budget_id,apartment_type_id,typology_id',
        })
        .select()
        .single();

      if (error) throw error;

      if (data) {
        setItems(prev => {
          const existingIdx = prev.findIndex(i =>
            i.apartment_type_id === apartmentTypeId && i.typology_id === typologyId
          );
          if (existingIdx >= 0) {
            const updated = [...prev];
            updated[existingIdx] = data;
            return updated;
          }
          return [...prev, data];
        });
      }
    } catch (err) {
      console.error('Error updating cell:', err);
    }
  }, [budgetId]);

  // Update show flat quantity for a typology
  const updateShowFlat = useCallback(async (typologyId: string, quantity: number) => {
    if (!budgetId) return;

    try {
      const { data, error } = await db
        .from('show_flat_items')
        .upsert({
          living_budget_id: budgetId,
          typology_id: typologyId,
          quantity: quantity,
        }, {
          onConflict: 'living_budget_id,typology_id',
        })
        .select()
        .single();

      if (error) throw error;

      if (data) {
        setShowFlatItems(prev => {
          const existingIdx = prev.findIndex(i => i.typology_id === typologyId);
          if (existingIdx >= 0) {
            const updated = [...prev];
            updated[existingIdx] = data;
            return updated;
          }
          return [...prev, data];
        });
      }
    } catch (err) {
      console.error('Error updating show flat:', err);
    }
  }, [budgetId]);

  // Add a new apartment type
  const addApartmentType = useCallback(async (code: string, name?: string) => {
    if (!budgetId) return null;

    try {
      const maxOrder = Math.max(...apartmentTypes.map(a => a.sort_order), 0);

      const { data, error } = await db
        .from('apartment_types')
        .insert({
          living_budget_id: budgetId,
          code,
          name,
          quantity: 0,
          furnished_quantity: 0,
          sort_order: maxOrder + 1,
        })
        .select()
        .single();

      if (error) throw error;

      if (data) {
        setApartmentTypes(prev => [...prev, data]);
      }

      return data;
    } catch (err) {
      console.error('Error adding apartment type:', err);
      return null;
    }
  }, [budgetId, apartmentTypes]);

  // Update an apartment type
  const updateApartmentType = useCallback(async (
    id: string,
    updates: Partial<ApartmentType>
  ) => {
    try {
      const { error } = await db
        .from('apartment_types')
        .update(updates)
        .eq('id', id);

      if (error) throw error;

      setApartmentTypes(prev =>
        prev.map(a => a.id === id ? { ...a, ...updates } : a)
      );
    } catch (err) {
      console.error('Error updating apartment type:', err);
    }
  }, []);

  // Delete an apartment type
  const deleteApartmentType = useCallback(async (id: string) => {
    try {
      const { error } = await db
        .from('apartment_types')
        .delete()
        .eq('id', id);

      if (error) throw error;

      setApartmentTypes(prev => prev.filter(a => a.id !== id));
      // Also remove related items from local state
      setItems(prev => prev.filter(i => i.apartment_type_id !== id));
    } catch (err) {
      console.error('Error deleting apartment type:', err);
    }
  }, []);

  // Update budget settings
  const updateBudget = useCallback(async (updates: Partial<LivingBudget>) => {
    if (!budgetId) return;

    try {
      const { error } = await db
        .from('living_budgets')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', budgetId);

      if (error) throw error;

      setBudget(prev => prev ? { ...prev, ...updates } : null);
    } catch (err) {
      console.error('Error updating budget:', err);
    }
  }, [budgetId]);

  // Reorder apartment types
  const reorderApartmentTypes = useCallback(async (reorderedTypes: ApartmentType[]) => {
    try {
      // Update sort_order for each type
      const updates = reorderedTypes.map((apt, index) => ({
        id: apt.id,
        sort_order: index,
      }));

      for (const update of updates) {
        await db
          .from('apartment_types')
          .update({ sort_order: update.sort_order })
          .eq('id', update.id);
      }

      setApartmentTypes(reorderedTypes.map((apt, index) => ({
        ...apt,
        sort_order: index,
      })));
    } catch (err) {
      console.error('Error reordering apartment types:', err);
    }
  }, []);

  return {
    budget,
    apartmentTypes,
    typologies,
    items,
    showFlatItems,
    loading,
    error,
    updateCell,
    updateShowFlat,
    addApartmentType,
    updateApartmentType,
    deleteApartmentType,
    updateBudget,
    reorderApartmentTypes,
    refresh: loadBudget,
  };
}

// Hook to create a new living budget
export function useCreateLivingBudget() {
  const [creating, setCreating] = useState(false);

  const createBudget = async (projectId: string, name?: string) => {
    setCreating(true);
    try {
      const { data, error } = await db
        .from('living_budgets')
        .insert({
          project_id: projectId,
          name: name || 'Apartment Budget',
          status: 'draft',
          currency: 'GBP',
          show_flat_enabled: true,
          di_percentage: 15,
          vat_rate: 20,
        })
        .select()
        .single();

      if (error) throw error;

      // Add some default apartment types
      if (data) {
        const defaultTypes = ['1B2P', '2B3P', '2B4P', '3B5P'];
        for (let i = 0; i < defaultTypes.length; i++) {
          await db
            .from('apartment_types')
            .insert({
              living_budget_id: data.id,
              code: defaultTypes[i],
              name: `TYPE ${i + 1}`,
              quantity: 0,
              furnished_quantity: 0,
              sort_order: i,
            });
        }
      }

      return data;
    } catch (err) {
      console.error('Error creating living budget:', err);
      return null;
    } finally {
      setCreating(false);
    }
  };

  return { createBudget, creating };
}

// Hook to load all living budgets for a project
export function useProjectLivingBudgets(projectId: string | null) {
  const [budgets, setBudgets] = useState<LivingBudget[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!projectId) {
      setLoading(false);
      return;
    }

    async function loadBudgets() {
      setLoading(true);
      const { data, error } = await db
        .from('living_budgets')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false });

      if (!error && data) {
        setBudgets(data);
      }
      setLoading(false);
    }

    loadBudgets();
  }, [projectId]);

  return { budgets, loading };
}
