'use client';

import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'next/navigation';
import { uploadProductImage as uploadImage } from '@/lib/imageUpload';
import type {
  ProductOptionsBoard,
  ProductOption,
  BudgetItemWithOptions,
  ProductOptionInput,
  OptionsCompletionStatus,
  PriceTier,
} from '@/types/productOptions';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

interface BudgetInfo {
  id: string;
  project_id: string;
  project_name: string;
  name: string;
  currency: string;
}

export function useOptionsBoard(budgetId: string | null) {
  const router = useRouter();
  const [board, setBoard] = useState<ProductOptionsBoard | null>(null);
  const [budget, setBudget] = useState<BudgetInfo | null>(null);
  const [budgetItems, setBudgetItems] = useState<BudgetItemWithOptions[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load or create options board and all data
  const loadData = useCallback(async () => {
    if (!budgetId) {
      console.log('[useOptionsBoard] No budgetId provided, skipping load');
      setLoading(false);
      return;
    }

    console.log('[useOptionsBoard] ========== STARTING LOAD ==========');
    console.log('[useOptionsBoard] budgetId:', budgetId);
    setLoading(true);
    setError(null);

    try {
      // Step 1: Fetch budget with project name
      console.log('[useOptionsBoard] Step 1: Fetching budget for id:', budgetId);
      const { data: budgetData, error: budgetError } = await db
        .from('budgets')
        .select('id, project_id, name, currency, projects(name)')
        .eq('id', budgetId)
        .single();

      if (budgetError) {
        console.error('[useOptionsBoard] Step 1 FAILED - Budget error:', {
          message: budgetError.message,
          code: budgetError.code,
          details: budgetError.details,
          hint: budgetError.hint,
        });
        throw budgetError;
      }
      console.log('[useOptionsBoard] Step 1 SUCCESS - Budget:', {
        id: budgetData?.id,
        name: budgetData?.name,
        currency: budgetData?.currency,
        project_name: budgetData?.projects?.name,
      });
      setBudget({
        id: budgetData.id,
        project_id: budgetData.project_id,
        project_name: budgetData.projects?.name || 'Project',
        name: budgetData.name,
        currency: budgetData.currency,
      });

      // Step 2: Fetch or create options board using upsert to handle race conditions
      console.log('[useOptionsBoard] Step 2: Fetching/creating options board for budget_id:', budgetId);
      let boardData: ProductOptionsBoard;

      // Use upsert to handle both create and "already exists" cases
      const { data: upsertedBoard, error: upsertError } = await db
        .from('product_options_boards')
        .upsert({
          budget_id: budgetId,
          name: `${budgetData.name} - Product Options`,
          status: 'draft',
        }, {
          onConflict: 'budget_id',
          ignoreDuplicates: false, // Update if exists
        })
        .select()
        .single();

      if (upsertError) {
        console.error('[useOptionsBoard] Step 2 FAILED - Board upsert error:', {
          message: upsertError.message,
          code: upsertError.code,
          details: upsertError.details,
          hint: upsertError.hint,
          fullError: JSON.stringify(upsertError),
        });
        // If upsert fails, try a simple select as fallback (board may exist but RLS blocks upsert)
        console.log('[useOptionsBoard] Step 2: Upsert failed, trying select fallback...');
        const { data: existingBoard, error: selectError } = await db
          .from('product_options_boards')
          .select('*')
          .eq('budget_id', budgetId)
          .maybeSingle();

        if (selectError || !existingBoard) {
          console.error('[useOptionsBoard] Step 2 FAILED - Fallback select also failed:', {
            selectError,
            existingBoard,
          });
          throw upsertError;
        }
        console.log('[useOptionsBoard] Step 2 SUCCESS - Found existing board via fallback:', existingBoard.id);
        boardData = existingBoard;
      } else if (!upsertedBoard) {
        console.error('[useOptionsBoard] Step 2 FAILED - No board returned after upsert');
        throw new Error('Failed to create options board - no data returned');
      } else {
        console.log('[useOptionsBoard] Step 2 SUCCESS - Board ready:', upsertedBoard.id);
        boardData = upsertedBoard;
      }

      setBoard(boardData);

      // Step 3: Fetch budget items with sections
      console.log('[useOptionsBoard] Step 3: Fetching budget items for budget_id:', budgetId);
      const { data: itemsData, error: itemsError } = await db
        .from('budget_items')
        .select(`
          id,
          section_id,
          typology_name,
          category,
          quantity,
          bronze_unit_price,
          silver_unit_price,
          gold_unit_price,
          sort_order,
          budget_sections!inner(name, sort_order)
        `)
        .eq('budget_id', budgetId)
        .order('sort_order', { referencedTable: 'budget_sections', ascending: true })
        .order('sort_order', { ascending: true });

      if (itemsError) {
        console.error('[useOptionsBoard] Step 3 FAILED - Budget items error:', {
          message: itemsError.message,
          code: itemsError.code,
          details: itemsError.details,
          hint: itemsError.hint,
        });
        throw itemsError;
      }
      console.log('[useOptionsBoard] Step 3 SUCCESS - Items count:', itemsData?.length || 0);

      // Handle empty budget - no items yet
      if (!itemsData || itemsData.length === 0) {
        console.log('[useOptionsBoard] No budget items found - showing empty state');
        setBudgetItems([]);
        setLoading(false);
        console.log('[useOptionsBoard] ========== LOAD COMPLETE (empty) ==========');
        return; // Exit early, nothing more to load
      }

      // Step 4: Fetch product options for this board
      console.log('[useOptionsBoard] Step 4: Fetching product options for board_id:', boardData.id);
      const { data: optionsData, error: optionsError } = await db
        .from('product_options')
        .select('*')
        .eq('board_id', boardData.id);

      if (optionsError) {
        console.error('[useOptionsBoard] Step 4 FAILED - Product options error:', {
          message: optionsError.message,
          code: optionsError.code,
          details: optionsError.details,
          hint: optionsError.hint,
        });
        throw optionsError;
      }
      console.log('[useOptionsBoard] Step 4 SUCCESS - Options count:', optionsData?.length || 0);

      // Step 5: Merge options into items
      console.log('[useOptionsBoard] Step 5: Merging data...');
      const mergedItems: BudgetItemWithOptions[] = (itemsData || []).map((item: {
        id: string;
        section_id: string | null;
        typology_name: string;
        category: string | null;
        quantity: number;
        bronze_unit_price: number | null;
        silver_unit_price: number | null;
        gold_unit_price: number | null;
        sort_order: number;
        budget_sections?: { name: string; sort_order: number };
      }) => {
        const itemOptions = (optionsData || []).filter(
          (o: ProductOption) => o.budget_item_id === item.id
        );

        const bronzeOption = itemOptions.find((o: ProductOption) => o.price_tier === 'bronze');
        const silverOption = itemOptions.find((o: ProductOption) => o.price_tier === 'silver');
        const goldOption = itemOptions.find((o: ProductOption) => o.price_tier === 'gold');
        const preferredOption = itemOptions.find((o: ProductOption) => o.is_preferred);

        return {
          id: item.id,
          section_id: item.section_id,
          section_name: item.budget_sections?.name,
          section_sort_order: item.budget_sections?.sort_order ?? 0,
          typology_name: item.typology_name,
          category: item.category,
          quantity: item.quantity || 1,
          bronze_unit_price: item.bronze_unit_price,
          silver_unit_price: item.silver_unit_price,
          gold_unit_price: item.gold_unit_price,
          sort_order: item.sort_order,
          options: {
            bronze: bronzeOption,
            silver: silverOption,
            gold: goldOption,
          },
          preferredTier: preferredOption?.price_tier as PriceTier | undefined,
        };
      });

      console.log('[useOptionsBoard] Step 5 SUCCESS - Merged items count:', mergedItems.length);
      setBudgetItems(mergedItems);
      console.log('[useOptionsBoard] ========== LOAD COMPLETE (success) ==========');

    } catch (err: unknown) {
      const error = err as { message?: string; code?: string; details?: string; hint?: string };
      console.error('[useOptionsBoard] ========== CAUGHT ERROR ==========');
      console.error('[useOptionsBoard] Error details:', {
        message: error?.message,
        code: error?.code,
        details: error?.details,
        hint: error?.hint,
        fullError: err,
      });
      setError(error?.message || 'Failed to load options board');
    } finally {
      setLoading(false);
    }
  }, [budgetId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Update or create a product option
  const updateProductOption = useCallback(async (
    budgetItemId: string,
    priceTier: PriceTier,
    data: ProductOptionInput
  ) => {
    if (!board) return;

    console.log('[useOptionsBoard] Updating product option:', {
      boardId: board.id,
      budgetItemId,
      priceTier,
      data,
    });

    setSaving(true);
    try {
      // Check if option exists
      const { data: existing } = await db
        .from('product_options')
        .select('id')
        .eq('board_id', board.id)
        .eq('budget_item_id', budgetItemId)
        .eq('price_tier', priceTier)
        .single();

      if (existing) {
        // Update existing
        const { error: updateError } = await db
          .from('product_options')
          .update({
            ...data,
          })
          .eq('id', existing.id);

        if (updateError) throw updateError;
      } else {
        // Insert new
        const { error: insertError } = await db
          .from('product_options')
          .insert({
            board_id: board.id,
            budget_item_id: budgetItemId,
            price_tier: priceTier,
            ...data,
          });

        if (insertError) throw insertError;
      }

      // Update local state
      setBudgetItems(prev => prev.map(item => {
        if (item.id !== budgetItemId) return item;

        const updatedOption: ProductOption = {
          id: existing?.id || `temp-${Date.now()}`,
          board_id: board.id,
          budget_item_id: budgetItemId,
          price_tier: priceTier,
          product_name: data.product_name ?? item.options[priceTier]?.product_name ?? null,
          manufacturer: data.manufacturer ?? item.options[priceTier]?.manufacturer ?? null,
          range_name: data.range_name ?? item.options[priceTier]?.range_name ?? null,
          description: data.description ?? item.options[priceTier]?.description ?? null,
          unit_price: data.unit_price ?? item.options[priceTier]?.unit_price ?? null,
          image_url: data.image_url ?? item.options[priceTier]?.image_url ?? null,
          is_preferred: data.is_preferred ?? item.options[priceTier]?.is_preferred ?? false,
          sort_order: item.options[priceTier]?.sort_order ?? 0,
          created_at: item.options[priceTier]?.created_at ?? new Date().toISOString(),
        };

        return {
          ...item,
          options: {
            ...item.options,
            [priceTier]: updatedOption,
          },
        };
      }));
    } catch (err) {
      console.error('[useOptionsBoard] Error updating product option:', {
        error: err,
        message: err instanceof Error ? err.message : 'Unknown error',
        details: (err as { details?: string })?.details,
        hint: (err as { hint?: string })?.hint,
        code: (err as { code?: string })?.code,
      });
      setError(err instanceof Error ? err.message : 'Failed to update option');
    } finally {
      setSaving(false);
    }
  }, [board]);

  // Set preferred option for an item (unsets others)
  const setPreferredOption = useCallback(async (
    budgetItemId: string,
    priceTier: PriceTier
  ) => {
    if (!board) return;

    setSaving(true);
    try {
      // First, unset all preferred for this item
      await db
        .from('product_options')
        .update({ is_preferred: false })
        .eq('board_id', board.id)
        .eq('budget_item_id', budgetItemId);

      // Then set the selected one as preferred
      const { data: existing } = await db
        .from('product_options')
        .select('id')
        .eq('board_id', board.id)
        .eq('budget_item_id', budgetItemId)
        .eq('price_tier', priceTier)
        .single();

      if (existing) {
        await db
          .from('product_options')
          .update({ is_preferred: true })
          .eq('id', existing.id);
      } else {
        // Create option if it doesn't exist
        await db
          .from('product_options')
          .insert({
            board_id: board.id,
            budget_item_id: budgetItemId,
            price_tier: priceTier,
            is_preferred: true,
          });
      }

      // Update local state
      setBudgetItems(prev => prev.map(item => {
        if (item.id !== budgetItemId) return item;

        return {
          ...item,
          options: {
            bronze: item.options.bronze ? { ...item.options.bronze, is_preferred: false } : undefined,
            silver: item.options.silver ? { ...item.options.silver, is_preferred: false } : undefined,
            gold: item.options.gold ? { ...item.options.gold, is_preferred: false } : undefined,
            [priceTier]: {
              ...(item.options[priceTier] || {
                id: `temp-${Date.now()}`,
                board_id: board.id,
                budget_item_id: budgetItemId,
                price_tier: priceTier,
                product_name: null,
                manufacturer: null,
                range_name: null,
                description: null,
                unit_price: null,
                image_url: null,
                sort_order: 0,
                created_at: new Date().toISOString(),
              }),
              is_preferred: true,
            },
          },
          preferredTier: priceTier,
        };
      }));
    } catch (err) {
      console.error('Error setting preferred option:', err);
      setError(err instanceof Error ? err.message : 'Failed to set preferred option');
    } finally {
      setSaving(false);
    }
  }, [board]);

  // Upload product image
  const uploadProductImage = useCallback(async (
    budgetItemId: string,
    priceTier: PriceTier,
    file: File
  ) => {
    if (!board) return;

    setSaving(true);
    try {
      // Upload to Supabase storage
      const imageUrl = await uploadImage(file, `${budgetItemId}-${priceTier}`);

      if (imageUrl) {
        await updateProductOption(budgetItemId, priceTier, { image_url: imageUrl });
      }
    } catch (err) {
      console.error('Error uploading image:', err);
      setError(err instanceof Error ? err.message : 'Failed to upload image');
    } finally {
      setSaving(false);
    }
  }, [board, updateProductOption]);

  // Get completion status
  const getCompletionStatus = useCallback((): OptionsCompletionStatus => {
    const total = budgetItems.length;
    const complete = budgetItems.filter(item => item.preferredTier).length;
    const percentage = total > 0 ? Math.round((complete / total) * 100) : 0;

    return { total, complete, percentage };
  }, [budgetItems]);

  // Generate quote from preferred selections
  const generateQuoteFromOptions = useCallback(async () => {
    if (!budget || !board) return;

    const itemsWithPreferred = budgetItems.filter(item => item.preferredTier);

    if (itemsWithPreferred.length === 0) {
      setError('No preferred options selected');
      return;
    }

    setSaving(true);
    try {
      // Create quote
      const { data: quote, error: quoteError } = await db
        .from('quotes')
        .insert({
          project_id: budget.project_id,
          quote_reference: `OPT-${Date.now().toString(36).toUpperCase()}`,
          version: 1,
          is_current: true,
          status: 'Draft',
          selling_currency: budget.currency || 'GBP',
        })
        .select()
        .single();

      if (quoteError) throw quoteError;

      // Create line items from preferred options
      const lineItems = itemsWithPreferred.map((item, index) => {
        const preferred = item.options[item.preferredTier!];
        const unitPrice = preferred?.unit_price || 0;

        return {
          quote_id: quote.id,
          row_type: 'item',
          description: preferred?.product_name || item.typology_name,
          category: item.category,
          quantity: item.quantity,
          unit_price: unitPrice,
          line_total: unitPrice * item.quantity,
          product_image_url: preferred?.image_url || null,
          sort_order: index,
        };
      });

      const { error: lineItemsError } = await db
        .from('line_items')
        .insert(lineItems);

      if (lineItemsError) throw lineItemsError;

      // Update board status
      await db
        .from('product_options_boards')
        .update({ status: 'complete' })
        .eq('id', board.id);

      // Navigate to quote
      router.push(`/quote/${quote.id}`);
    } catch (err) {
      console.error('Error generating quote:', err);
      setError(err instanceof Error ? err.message : 'Failed to generate quote');
    } finally {
      setSaving(false);
    }
  }, [budget, board, budgetItems, router]);

  return {
    board,
    budget,
    budgetItems,
    loading,
    saving,
    error,
    updateProductOption,
    setPreferredOption,
    uploadProductImage,
    getCompletionStatus,
    generateQuoteFromOptions,
    reload: loadData,
  };
}
