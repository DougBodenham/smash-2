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

  // Budget-specific prices (overrides default typology prices)
  const [budgetPrices, setBudgetPrices] = useState<Record<string, number>>({});

  // Budget-specific typologies (which columns are shown in this budget)
  const [budgetTypologies, setBudgetTypologies] = useState<string[]>([]);

  // Linked quote ID (if this budget has been synced to a quote)
  const [linkedQuoteId, setLinkedQuoteId] = useState<string | null>(null);

  const loadBudget = useCallback(async () => {
    if (!budgetId) {
      console.log('[useLivingBudget] No budgetId provided, skipping load');
      setLoading(false);
      return;
    }

    console.log('[useLivingBudget] Starting load for budget:', budgetId);
    setLoading(true);
    setError(null);

    try {
      // Load budget
      console.log('[useLivingBudget] Querying living_budgets table...');
      const { data: budgetData, error: budgetError } = await db
        .from('living_budgets')
        .select('*')
        .eq('id', budgetId)
        .single();

      if (budgetError) {
        console.error('[useLivingBudget] living_budgets query error:', {
          message: budgetError.message,
          code: budgetError.code,
          details: budgetError.details,
          hint: budgetError.hint,
        });
        throw budgetError;
      }
      console.log('[useLivingBudget] Budget loaded:', budgetData);

      // Load apartment types
      console.log('[useLivingBudget] Querying apartment_types table...');
      const { data: apartmentData, error: apartmentError } = await db
        .from('apartment_types')
        .select('*')
        .eq('living_budget_id', budgetId)
        .order('sort_order');

      if (apartmentError) {
        console.error('[useLivingBudget] apartment_types query error:', {
          message: apartmentError.message,
          code: apartmentError.code,
          details: apartmentError.details,
          hint: apartmentError.hint,
        });
        throw apartmentError;
      }
      console.log('[useLivingBudget] Apartment types loaded:', apartmentData?.length || 0, 'records');

      // Load all active typologies
      console.log('[useLivingBudget] Querying living_typologies table...');
      const { data: typologyData, error: typologyError } = await db
        .from('living_typologies')
        .select('*')
        .eq('is_active', true)
        .order('sort_order');

      if (typologyError) {
        console.error('[useLivingBudget] living_typologies query error:', {
          message: typologyError.message,
          code: typologyError.code,
          details: typologyError.details,
          hint: typologyError.hint,
        });
        throw typologyError;
      }
      console.log('[useLivingBudget] Typologies loaded:', typologyData?.length || 0, 'records');

      // Load budget items (the grid cells)
      console.log('[useLivingBudget] Querying living_budget_items table...');
      const { data: itemsData, error: itemsError } = await db
        .from('living_budget_items')
        .select('*')
        .eq('living_budget_id', budgetId);

      if (itemsError) {
        console.error('[useLivingBudget] living_budget_items query error:', {
          message: itemsError.message,
          code: itemsError.code,
          details: itemsError.details,
          hint: itemsError.hint,
        });
        throw itemsError;
      }
      console.log('[useLivingBudget] Budget items loaded:', itemsData?.length || 0, 'records');

      // Load show flat items
      console.log('[useLivingBudget] Querying show_flat_items table...');
      const { data: showFlatData, error: showFlatError } = await db
        .from('show_flat_items')
        .select('*')
        .eq('living_budget_id', budgetId);

      if (showFlatError) {
        console.error('[useLivingBudget] show_flat_items query error:', {
          message: showFlatError.message,
          code: showFlatError.code,
          details: showFlatError.details,
          hint: showFlatError.hint,
        });
        throw showFlatError;
      }
      console.log('[useLivingBudget] Show flat items loaded:', showFlatData?.length || 0, 'records');

      // Load budget-specific prices
      console.log('[useLivingBudget] Querying living_budget_prices table...');
      const { data: pricesData, error: pricesError } = await db
        .from('living_budget_prices')
        .select('*')
        .eq('living_budget_id', budgetId);

      if (pricesError) {
        console.error('[useLivingBudget] living_budget_prices query error:', {
          message: pricesError.message,
          code: pricesError.code,
          details: pricesError.details,
          hint: pricesError.hint,
        });
        // Don't throw - prices table might not exist yet, continue with defaults
      }
      console.log('[useLivingBudget] Budget prices loaded:', pricesData?.length || 0, 'records');

      // Build price map from budget-specific prices
      const priceMap: Record<string, number> = {};
      (pricesData || []).forEach((p: { typology_id: string; unit_price: number }) => {
        priceMap[p.typology_id] = p.unit_price;
      });

      // Determine which typologies are in this budget (have items or prices)
      const typologyIdsInBudget = new Set<string>();
      (itemsData || []).forEach((item: LivingBudgetItem) => {
        typologyIdsInBudget.add(item.typology_id);
      });
      (showFlatData || []).forEach((item: ShowFlatItem) => {
        typologyIdsInBudget.add(item.typology_id);
      });
      Object.keys(priceMap).forEach(id => typologyIdsInBudget.add(id));

      // Check for linked quote
      console.log('[useLivingBudget] Checking for linked quote...');
      const { data: linkedQuote } = await db
        .from('quotes')
        .select('id')
        .eq('living_budget_id', budgetId)
        .maybeSingle();

      console.log('[useLivingBudget] Linked quote:', linkedQuote?.id || 'none');

      console.log('[useLivingBudget] All queries successful, setting state');
      setBudget(budgetData);
      setApartmentTypes(apartmentData || []);
      setTypologies(typologyData || []);
      setItems(itemsData || []);
      setShowFlatItems(showFlatData || []);
      setBudgetPrices(priceMap);
      setBudgetTypologies(Array.from(typologyIdsInBudget));
      setLinkedQuoteId(linkedQuote?.id || null);
    } catch (err) {
      console.error('[useLivingBudget] Error loading living budget:', err);
      // Log full error object for debugging
      if (err && typeof err === 'object') {
        console.error('[useLivingBudget] Full error object:', JSON.stringify(err, null, 2));
      }
      setError(err instanceof Error ? err.message : 'Failed to load budget');
    } finally {
      setLoading(false);
      console.log('[useLivingBudget] Load complete');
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
    if (!budgetId) {
      console.warn('[useLivingBudget] updateCell called without budgetId');
      return;
    }

    console.log('[useLivingBudget] Updating cell:', {
      budgetId,
      apartmentTypeId,
      typologyId,
      quantity,
    });

    // Optimistic update - update local state immediately for responsive UI
    setItems(prev => {
      const existingIdx = prev.findIndex(i =>
        i.apartment_type_id === apartmentTypeId && i.typology_id === typologyId
      );
      if (existingIdx >= 0) {
        const updated = [...prev];
        updated[existingIdx] = { ...updated[existingIdx], quantity_per_unit: quantity };
        return updated;
      }
      // Add new item optimistically
      return [...prev, {
        id: `temp-${apartmentTypeId}-${typologyId}`,
        living_budget_id: budgetId,
        apartment_type_id: apartmentTypeId,
        typology_id: typologyId,
        quantity_per_unit: quantity,
      } as LivingBudgetItem];
    });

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

      if (error) {
        console.error('[useLivingBudget] Update cell error:', {
          message: error.message,
          code: error.code,
          details: error.details,
          hint: error.hint,
        });
        // Revert optimistic update on error
        setItems(prev => prev.filter(i =>
          !(i.apartment_type_id === apartmentTypeId && i.typology_id === typologyId && i.id.startsWith('temp-'))
        ));
        throw error;
      }

      console.log('[useLivingBudget] Cell updated successfully:', data);

      // Update with real data from server (replace temp item with real one)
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
      console.error('[useLivingBudget] Error updating cell:', err);
      if (err && typeof err === 'object') {
        console.error('[useLivingBudget] Full error:', JSON.stringify(err, null, 2));
      }
    }
  }, [budgetId]);

  // Update show flat quantity for a typology
  const updateShowFlat = useCallback(async (typologyId: string, quantity: number) => {
    if (!budgetId) {
      console.warn('[useLivingBudget] updateShowFlat called without budgetId');
      return;
    }

    console.log('[useLivingBudget] Updating show flat:', {
      budgetId,
      typologyId,
      quantity,
    });

    // Optimistic update
    setShowFlatItems(prev => {
      const existingIdx = prev.findIndex(i => i.typology_id === typologyId);
      if (existingIdx >= 0) {
        const updated = [...prev];
        updated[existingIdx] = { ...updated[existingIdx], quantity };
        return updated;
      }
      return [...prev, {
        id: `temp-${typologyId}`,
        living_budget_id: budgetId,
        typology_id: typologyId,
        quantity,
      } as ShowFlatItem];
    });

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

      if (error) {
        console.error('[useLivingBudget] Update show flat error:', {
          message: error.message,
          code: error.code,
          details: error.details,
          hint: error.hint,
        });
        throw error;
      }

      console.log('[useLivingBudget] Show flat updated successfully:', data);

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
      console.error('[useLivingBudget] Error updating show flat:', err);
      if (err && typeof err === 'object') {
        console.error('[useLivingBudget] Full error:', JSON.stringify(err, null, 2));
      }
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
    // Store previous state for rollback
    const previousTypes = apartmentTypes;

    // Optimistic update - update local state immediately for responsive UI
    setApartmentTypes(prev =>
      prev.map(a => a.id === id ? { ...a, ...updates } : a)
    );

    try {
      const { error } = await db
        .from('apartment_types')
        .update(updates)
        .eq('id', id);

      if (error) {
        // Revert optimistic update on error
        setApartmentTypes(previousTypes);
        throw error;
      }
    } catch (err) {
      console.error('Error updating apartment type:', err);
      // State already reverted above
    }
  }, [apartmentTypes]);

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
    // Optimistic update
    setApartmentTypes(reorderedTypes.map((apt, index) => ({
      ...apt,
      sort_order: index,
    })));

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
    } catch (err) {
      console.error('Error reordering apartment types:', err);
    }
  }, []);

  // Reorder budget typologies (column order)
  const reorderBudgetTypologies = useCallback((reorderedIds: string[]) => {
    console.log('[useLivingBudget] Reordering budget typologies:', reorderedIds);
    setBudgetTypologies(reorderedIds);
  }, []);

  // Get unit price for a typology (budget override takes precedence)
  const getUnitPrice = useCallback((typologyId: string): number => {
    // Budget override takes precedence
    if (budgetPrices[typologyId] !== undefined) {
      return budgetPrices[typologyId];
    }
    // Fall back to default typology price
    const typology = typologies.find(t => t.id === typologyId);
    return typology?.default_unit_price || 0;
  }, [budgetPrices, typologies]);

  // Update unit price for a typology in this budget
  const updateUnitPrice = useCallback(async (typologyId: string, price: number) => {
    if (!budgetId) {
      console.warn('[useLivingBudget] updateUnitPrice called without budgetId');
      return;
    }

    console.log('[useLivingBudget] Updating unit price:', { budgetId, typologyId, price });

    // Store previous price for rollback
    const previousPrice = budgetPrices[typologyId];

    // Optimistic update - update local state immediately for responsive UI
    setBudgetPrices(prev => ({ ...prev, [typologyId]: price }));

    try {
      const { error } = await db
        .from('living_budget_prices')
        .upsert({
          living_budget_id: budgetId,
          typology_id: typologyId,
          unit_price: price,
        }, {
          onConflict: 'living_budget_id,typology_id',
        });

      if (error) {
        console.error('[useLivingBudget] Update unit price error:', {
          message: error.message,
          code: error.code,
          details: error.details,
          hint: error.hint,
        });
        // Revert optimistic update on error
        setBudgetPrices(prev => {
          if (previousPrice !== undefined) {
            return { ...prev, [typologyId]: previousPrice };
          }
          const newPrices = { ...prev };
          delete newPrices[typologyId];
          return newPrices;
        });
        return;
      }

      console.log('[useLivingBudget] Unit price updated successfully');
    } catch (err) {
      console.error('[useLivingBudget] Error updating unit price:', err);
      // Revert optimistic update on error
      setBudgetPrices(prev => {
        if (previousPrice !== undefined) {
          return { ...prev, [typologyId]: previousPrice };
        }
        const newPrices = { ...prev };
        delete newPrices[typologyId];
        return newPrices;
      });
    }
  }, [budgetId, budgetPrices]);

  // Add a typology to this budget (makes it visible in the grid)
  const addTypologyToBudget = useCallback((typologyId: string) => {
    console.log('[useLivingBudget] Adding typology to budget:', typologyId);
    setBudgetTypologies(prev => {
      if (prev.includes(typologyId)) return prev;
      return [...prev, typologyId];
    });
  }, []);

  // Remove a typology from this budget (deletes all related data)
  const removeTypologyFromBudget = useCallback(async (typologyId: string) => {
    if (!budgetId) {
      console.warn('[useLivingBudget] removeTypologyFromBudget called without budgetId');
      return;
    }

    console.log('[useLivingBudget] Removing typology from budget:', { budgetId, typologyId });

    try {
      // Delete all budget items for this typology
      const { error: itemsError } = await db
        .from('living_budget_items')
        .delete()
        .eq('living_budget_id', budgetId)
        .eq('typology_id', typologyId);

      if (itemsError) {
        console.error('[useLivingBudget] Error deleting budget items:', itemsError);
      }

      // Delete show flat items for this typology
      const { error: showFlatError } = await db
        .from('show_flat_items')
        .delete()
        .eq('living_budget_id', budgetId)
        .eq('typology_id', typologyId);

      if (showFlatError) {
        console.error('[useLivingBudget] Error deleting show flat items:', showFlatError);
      }

      // Delete price override
      const { error: priceError } = await db
        .from('living_budget_prices')
        .delete()
        .eq('living_budget_id', budgetId)
        .eq('typology_id', typologyId);

      if (priceError) {
        console.error('[useLivingBudget] Error deleting price override:', priceError);
      }

      // Remove from local state
      setBudgetTypologies(prev => prev.filter(id => id !== typologyId));
      setItems(prev => prev.filter(item => item.typology_id !== typologyId));
      setShowFlatItems(prev => prev.filter(item => item.typology_id !== typologyId));
      setBudgetPrices(prev => {
        const newPrices = { ...prev };
        delete newPrices[typologyId];
        return newPrices;
      });

      console.log('[useLivingBudget] Typology removed from budget');
    } catch (err) {
      console.error('[useLivingBudget] Error removing typology from budget:', err);
    }
  }, [budgetId]);

  // Create a custom typology (project-specific item)
  const createCustomTypology = useCallback(async (
    name: string,
    category: string,
    price: number
  ): Promise<LivingTypology | null> => {
    console.log('[useLivingBudget] Creating custom typology:', { name, category, price });

    try {
      const { data, error } = await db
        .from('living_typologies')
        .insert({
          name,
          category,
          default_unit_price: price,
          is_active: true,
          sort_order: typologies.length + 1,
        })
        .select()
        .single();

      if (error) {
        console.error('[useLivingBudget] Error creating custom typology:', {
          message: error.message,
          code: error.code,
          details: error.details,
          hint: error.hint,
        });
        return null;
      }

      console.log('[useLivingBudget] Custom typology created:', data);

      if (data) {
        setTypologies(prev => [...prev, data]);
        setBudgetTypologies(prev => [...prev, data.id]);
      }

      return data;
    } catch (err) {
      console.error('[useLivingBudget] Error creating custom typology:', err);
      return null;
    }
  }, [typologies.length]);

  // Generate a new quote from the budget
  const generateQuoteFromBudget = useCallback(async () => {
    if (!budgetId || !budget) {
      console.error('[useLivingBudget] Cannot generate quote: no budget loaded');
      return null;
    }

    console.log('[generateQuoteFromBudget] Starting with:', {
      budgetId,
      budgetName: budget?.name,
      typologiesCount: typologies?.length,
      apartmentTypesCount: apartmentTypes?.length,
      itemsCount: items?.length,
      showFlatItemsCount: showFlatItems?.length,
    });

    if (!typologies?.length) {
      console.error('[generateQuoteFromBudget] No typologies loaded');
      throw new Error('Budget data not loaded yet');
    }

    try {
      // Load budget prices
      const { data: budgetPricesData } = await db
        .from('living_budget_prices')
        .select('*')
        .eq('living_budget_id', budgetId);

      // Create price lookup
      const priceMap: Record<string, number> = {};
      (budgetPricesData || []).forEach((p: { typology_id: string; unit_price: number }) => {
        priceMap[p.typology_id] = p.unit_price;
      });

      const getPrice = (typologyId: string) => {
        if (priceMap[typologyId] !== undefined) return priceMap[typologyId];
        const typology = typologies.find(t => t.id === typologyId);
        return typology?.default_unit_price || 0;
      };

      // Create new quote at project level (no job_id - this is a Master Schedule)
      const { data: newQuote, error: quoteError } = await db
        .from('quotes')
        .insert({
          project_id: budget.project_id,
          living_budget_id: budgetId,
          quote_reference: `MS-${Date.now()}`,
          version: 1,
          is_current: true,
          status: 'draft',
          selling_currency: budget.currency || 'GBP',
        })
        .select()
        .single();

      if (quoteError || !newQuote) {
        console.error('[useLivingBudget] Error creating quote:', quoteError);
        throw quoteError;
      }

      console.log('[useLivingBudget] Quote created:', newQuote.id);

      const lineItems: Record<string, unknown>[] = [];
      let sortOrder = 0;

      // Add Show Flat heading
      lineItems.push({
        quote_id: newQuote.id,
        row_type: 'heading',
        description: 'Show Flat Items',
        sort_order: sortOrder++,
      });

      // Add Show Flat items
      typologies.forEach(typology => {
        const showFlatItem = showFlatItems.find(sf => sf.typology_id === typology.id);
        const qty = showFlatItem?.quantity || 0;

        if (qty > 0) {
          const unitPrice = getPrice(typology.id);
          console.log('[generateQuoteFromBudget] Creating Show Flat line item:', typology.name, 'category:', typology.category);
          lineItems.push({
            quote_id: newQuote.id,
            row_type: 'item',
            description: typology.name,
            category: typology.category,
            quantity: qty,
            unit_price: unitPrice,
            line_total: qty * unitPrice,
            typology_id: typology.id,
            is_show_flat: true,
            sort_order: sortOrder++,
          });
        }
      });

      // Add Apartments heading
      lineItems.push({
        quote_id: newQuote.id,
        row_type: 'heading',
        description: 'Apartment Units',
        sort_order: sortOrder++,
      });

      // Add Apartment items (total quantities across all apt types)
      typologies.forEach(typology => {
        let totalQty = 0;

        apartmentTypes.forEach(apt => {
          const budgetItem = items.find(
            bi => bi.apartment_type_id === apt.id && bi.typology_id === typology.id
          );
          const qtyPerUnit = budgetItem?.quantity_per_unit || 0;
          const totalUnits = (apt.quantity || 0) + (apt.furnished_quantity || 0);
          totalQty += qtyPerUnit * totalUnits;
        });

        if (totalQty > 0) {
          const unitPrice = getPrice(typology.id);
          console.log('[generateQuoteFromBudget] Creating Apartment line item:', typology.name, 'category:', typology.category);
          lineItems.push({
            quote_id: newQuote.id,
            row_type: 'item',
            description: typology.name,
            category: typology.category,
            quantity: totalQty,
            unit_price: unitPrice,
            line_total: totalQty * unitPrice,
            typology_id: typology.id,
            is_show_flat: false,
            sort_order: sortOrder++,
          });
        }
      });

      // Insert all line items
      console.log('[generateQuoteFromBudget] Line items to create:', lineItems.length, lineItems);

      if (lineItems.length > 0) {
        const { error: lineItemsError } = await db
          .from('line_items')
          .insert(lineItems);

        if (lineItemsError) {
          console.error('[useLivingBudget] Error inserting line items:', lineItemsError);
          throw lineItemsError;
        }
      }

      console.log('[useLivingBudget] Quote generation complete with', lineItems.length, 'line items');

      setLinkedQuoteId(newQuote.id);
      return newQuote;
    } catch (err) {
      console.error('[useLivingBudget] Error generating quote:', err);
      throw err;
    }
  }, [budgetId, budget, typologies, apartmentTypes, items, showFlatItems]);

  // Sync an existing linked quote with current budget data
  const syncQuoteFromBudget = useCallback(async () => {
    if (!budgetId || !linkedQuoteId) {
      console.error('[useLivingBudget] Cannot sync: no budget or linked quote');
      return null;
    }

    console.log('[useLivingBudget] Syncing quote from budget...');

    try {
      // Load budget prices
      const { data: budgetPricesData } = await db
        .from('living_budget_prices')
        .select('*')
        .eq('living_budget_id', budgetId);

      const priceMap: Record<string, number> = {};
      (budgetPricesData || []).forEach((p: { typology_id: string; unit_price: number }) => {
        priceMap[p.typology_id] = p.unit_price;
      });

      const getPrice = (typologyId: string) => {
        if (priceMap[typologyId] !== undefined) return priceMap[typologyId];
        const typology = typologies.find(t => t.id === typologyId);
        return typology?.default_unit_price || 0;
      };

      // Get existing line items (only items, not headings)
      const { data: existingItems } = await db
        .from('line_items')
        .select('*')
        .eq('quote_id', linkedQuoteId)
        .eq('row_type', 'item');

      // Get max sort order for new items
      const { data: allItems } = await db
        .from('line_items')
        .select('sort_order')
        .eq('quote_id', linkedQuoteId)
        .order('sort_order', { ascending: false })
        .limit(1);

      let maxSortOrder = allItems?.[0]?.sort_order || 0;

      // Update Show Flat items
      for (const typology of typologies) {
        const showFlatItem = showFlatItems.find(sf => sf.typology_id === typology.id);
        const qty = showFlatItem?.quantity || 0;
        const unitPrice = getPrice(typology.id);

        const existingItem = existingItems?.find(
          (item: { typology_id: string; is_show_flat: boolean }) =>
            item.typology_id === typology.id && item.is_show_flat === true
        );

        if (qty > 0) {
          if (existingItem) {
            // Update existing
            await db
              .from('line_items')
              .update({
                quantity: qty,
                unit_price: unitPrice,
                line_total: qty * unitPrice,
              })
              .eq('id', existingItem.id);
          } else {
            // Create new item
            await db.from('line_items').insert({
              quote_id: linkedQuoteId,
              row_type: 'item',
              description: typology.name,
              category: typology.category,
              quantity: qty,
              unit_price: unitPrice,
              line_total: qty * unitPrice,
              typology_id: typology.id,
              is_show_flat: true,
              sort_order: ++maxSortOrder,
            });
          }
        } else if (existingItem) {
          // Remove if qty is 0
          await db.from('line_items').delete().eq('id', existingItem.id);
        }
      }

      // Update Apartment items
      for (const typology of typologies) {
        let totalQty = 0;

        apartmentTypes.forEach(apt => {
          const budgetItem = items.find(
            bi => bi.apartment_type_id === apt.id && bi.typology_id === typology.id
          );
          const qtyPerUnit = budgetItem?.quantity_per_unit || 0;
          const totalUnits = (apt.quantity || 0) + (apt.furnished_quantity || 0);
          totalQty += qtyPerUnit * totalUnits;
        });

        const unitPrice = getPrice(typology.id);
        const existingItem = existingItems?.find(
          (item: { typology_id: string; is_show_flat: boolean }) =>
            item.typology_id === typology.id && item.is_show_flat === false
        );

        if (totalQty > 0) {
          if (existingItem) {
            await db
              .from('line_items')
              .update({
                quantity: totalQty,
                unit_price: unitPrice,
                line_total: totalQty * unitPrice,
              })
              .eq('id', existingItem.id);
          } else {
            await db.from('line_items').insert({
              quote_id: linkedQuoteId,
              row_type: 'item',
              description: typology.name,
              category: typology.category,
              quantity: totalQty,
              unit_price: unitPrice,
              line_total: totalQty * unitPrice,
              typology_id: typology.id,
              is_show_flat: false,
              sort_order: ++maxSortOrder,
            });
          }
        } else if (existingItem) {
          await db.from('line_items').delete().eq('id', existingItem.id);
        }
      }

      // Recalculate quote total from line items
      const { data: updatedItems } = await db
        .from('line_items')
        .select('line_total')
        .eq('quote_id', linkedQuoteId)
        .eq('row_type', 'item');

      const totalValue = updatedItems?.reduce(
        (sum: number, item: { line_total: number }) => sum + (item.line_total || 0),
        0
      ) || 0;

      console.log('[useLivingBudget] Quote sync complete. Total:', totalValue);

      return { id: linkedQuoteId };
    } catch (err) {
      console.error('[useLivingBudget] Error syncing quote:', err);
      throw err;
    }
  }, [budgetId, linkedQuoteId, typologies, apartmentTypes, items, showFlatItems]);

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
    // New price management
    budgetPrices,
    getUnitPrice,
    updateUnitPrice,
    // New typology management
    budgetTypologies,
    addTypologyToBudget,
    removeTypologyFromBudget,
    createCustomTypology,
    reorderBudgetTypologies,
    // Quote sync
    linkedQuoteId,
    generateQuoteFromBudget,
    syncQuoteFromBudget,
  };
}

// Hook to create a new living budget
export function useCreateLivingBudget() {
  const [creating, setCreating] = useState(false);

  const createBudget = async (projectId: string, name?: string) => {
    console.log('[useCreateLivingBudget] Creating budget for project:', projectId);
    setCreating(true);
    try {
      console.log('[useCreateLivingBudget] Inserting into living_budgets...');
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

      if (error) {
        console.error('[useCreateLivingBudget] Insert error:', {
          message: error.message,
          code: error.code,
          details: error.details,
          hint: error.hint,
        });
        throw error;
      }
      console.log('[useCreateLivingBudget] Budget created:', data);

      // Add some default apartment types
      if (data) {
        console.log('[useCreateLivingBudget] Adding default apartment types...');
        const defaultTypes = ['1B2P', '2B3P', '2B4P', '3B5P'];
        for (let i = 0; i < defaultTypes.length; i++) {
          const { error: aptError } = await db
            .from('apartment_types')
            .insert({
              living_budget_id: data.id,
              code: defaultTypes[i],
              name: `TYPE ${i + 1}`,
              quantity: 0,
              furnished_quantity: 0,
              sort_order: i,
            });
          if (aptError) {
            console.error('[useCreateLivingBudget] Error adding apartment type:', defaultTypes[i], aptError);
          }
        }
        console.log('[useCreateLivingBudget] Default apartment types added');
      }

      return data;
    } catch (err) {
      console.error('[useCreateLivingBudget] Error creating living budget:', err);
      if (err && typeof err === 'object') {
        console.error('[useCreateLivingBudget] Full error:', JSON.stringify(err, null, 2));
      }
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
      console.log('[useProjectLivingBudgets] No projectId, skipping load');
      setLoading(false);
      return;
    }

    async function loadBudgets() {
      console.log('[useProjectLivingBudgets] Loading budgets for project:', projectId);
      setLoading(true);
      const { data, error } = await db
        .from('living_budgets')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('[useProjectLivingBudgets] Query error:', {
          message: error.message,
          code: error.code,
          details: error.details,
          hint: error.hint,
        });
      } else {
        console.log('[useProjectLivingBudgets] Loaded', data?.length || 0, 'budgets');
        setBudgets(data || []);
      }
      setLoading(false);
    }

    loadBudgets();
  }, [projectId]);

  return { budgets, loading };
}
