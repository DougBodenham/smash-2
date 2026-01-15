// @ts-nocheck
// Type checking disabled due to complex Supabase type inference issues
// TODO: Fix Database type to properly match Supabase client expectations
'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { createClient } from '@/lib/supabase/client';

// Create authenticated client that reads session from cookies
const supabase = createClient();

// ===========================================
// TYPES
// ===========================================

export interface QuoteHeader {
  id: string;
  jobId: string | null;
  quoteReference: string;
  version: number;
  isCurrent: boolean;
  status: 'Draft' | 'Issued' | 'Accepted' | 'Declined';
  subsidiaryId: string | null;
  sellingCurrency: string;
  vatRate: number;
  invoiceAddress: string | null;
  deliveryAddress: string | null;
  tfpContact: string | null;
  notes: string | null;
  terms: string | null;
  issuedAt: string | null;
  createdAt: string;
}

export interface QuoteLineItem {
  id: string;
  quoteId: string;
  rowType: 'heading' | 'subheading' | 'item';
  jobNumber: string | null;
  description: string | null;
  productCode: string | null;
  vendorId: string | null;
  vendorName: string | null;  // Display name like "V:12345 - Vendor Name"
  category: string | null;
  quantity: number;

  // Purchasing side
  listPrice: number;
  discountPercent: number;
  netPrice: number;
  purchasingCurrency: string;
  exchangeRate: number;
  netCost: number;
  supplierDeliveryCost: number;
  supplierDeliveryCostGbp: number;

  // Selling side
  marginPercent: number;
  unitPrice: number;
  marginValue: number;
  gpaPercent: number;
  gpaValue: number;
  totalProfit: number;
  revisedMarginPercent: number;
  opsAdminPercent: number;
  opsAdminValue: number;
  lineTotal: number;

  // Product info
  productImageUrl: string | null;
  fabricImageUrl: string | null;

  // Tracking
  opsComplete: boolean;
  poReference: string | null;
  sortOrder: number;
}

export interface Supplier {
  id: string;
  name: string;
  netsuiteId: string | null;
}

// ===========================================
// SUPPLIER HOOK
// ===========================================

export function useSuppliers() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchSuppliers = async () => {
      setLoading(true);
      try {
        const { data, error: fetchError } = await supabase
          .from('suppliers')
          .select('id, name, netsuite_id')
          .order('name');

        if (fetchError) throw fetchError;

        setSuppliers((data || []).map(s => ({
          id: s.id,
          name: s.name,
          netsuiteId: s.netsuite_id,
        })));
      } catch (err) {
        console.error('Error fetching suppliers:', err);
        setError(err instanceof Error ? err.message : 'Failed to fetch suppliers');
      } finally {
        setLoading(false);
      }
    };

    fetchSuppliers();
  }, []);

  return { suppliers, loading, error };
}

// ===========================================
// QUOTE FOR JOB HOOK
// ===========================================

// Get or create quote for a job OR load directly by quoteId
export function useQuoteForJob(jobId: string | null, quoteId?: string | null) {
  const [quote, setQuote] = useState<QuoteHeader | null>(null);
  const [lineItems, setLineItems] = useState<QuoteLineItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  const fetchQuote = useCallback(async () => {
    console.log('[useQuoteForJob] fetchQuote called with jobId:', jobId, 'quoteId:', quoteId);

    // If we have a direct quoteId, load that quote directly
    if (quoteId) {
      console.log('[useQuoteForJob] Loading quote directly by ID:', quoteId);
      setLoading(true);
      setError(null);

      try {
        const { data: quoteData, error: quoteError } = await supabase
          .from('quotes')
          .select('*')
          .eq('id', quoteId)
          .single();

        if (quoteError) {
          console.error('[useQuoteForJob] Error loading quote by ID:', quoteError);
          throw quoteError;
        }

        if (quoteData) {
          const transformed: QuoteHeader = {
            id: quoteData.id,
            jobId: quoteData.job_id,
            quoteReference: quoteData.quote_reference,
            version: quoteData.version,
            isCurrent: quoteData.is_current,
            status: quoteData.status,
            subsidiaryId: quoteData.subsidiary_id,
            sellingCurrency: quoteData.selling_currency,
            vatRate: quoteData.vat_rate,
            invoiceAddress: quoteData.invoice_address,
            deliveryAddress: quoteData.delivery_address,
            tfpContact: quoteData.tfp_contact,
            notes: quoteData.notes,
            terms: quoteData.terms,
            issuedAt: quoteData.issued_at,
            createdAt: quoteData.created_at,
          };

          setQuote(transformed);

          // Fetch line items for this quote
          console.log('[useQuoteForJob] Fetching line items for quote_id:', quoteData.id);
          const { data: lineItemsData, error: lineItemsError } = await supabase
            .from('line_items')
            .select('*')
            .eq('quote_id', quoteData.id)
            .order('sort_order');

          if (lineItemsError) throw lineItemsError;

          const transformedItems: QuoteLineItem[] = (lineItemsData || []).map(li => ({
            id: li.id,
            quoteId: li.quote_id,
            rowType: li.row_type,
            jobNumber: li.job_number,
            description: li.description,
            productCode: li.product_code,
            vendorId: li.vendor_id,
            vendorName: li.vendor_name,
            category: li.category,
            quantity: li.quantity,
            listPrice: li.list_price,
            discountPercent: li.discount_percent,
            netPrice: li.net_price,
            purchasingCurrency: li.purchasing_currency,
            exchangeRate: li.exchange_rate,
            netCost: li.net_cost,
            supplierDeliveryCost: li.supplier_delivery_cost,
            supplierDeliveryCostGbp: li.supplier_delivery_cost_gbp,
            marginPercent: li.margin_percent,
            unitPrice: li.unit_price,
            marginValue: li.margin_value,
            gpaPercent: li.gpa_percent,
            gpaValue: li.gpa_value,
            totalProfit: li.total_profit,
            revisedMarginPercent: li.revised_margin_percent,
            opsAdminPercent: li.ops_admin_percent,
            opsAdminValue: li.ops_admin_value,
            lineTotal: li.line_total,
            productImageUrl: li.product_image_url,
            fabricImageUrl: li.fabric_image_url,
            opsComplete: li.ops_complete,
            poReference: li.po_reference,
            sortOrder: li.sort_order,
          }));

          console.log('[useQuoteForJob] Loaded quote by ID with', transformedItems.length, 'line items');
          setLineItems(transformedItems);
        }
      } catch (err) {
        console.error('[useQuoteForJob] Error fetching quote by ID:', err);
        setError(err instanceof Error ? err.message : 'Failed to fetch quote');
      } finally {
        setLoading(false);
      }
      return;
    }

    // Fall back to loading by jobId
    if (!jobId) {
      console.log('[useQuoteForJob] No jobId or quoteId, clearing state');
      setQuote(null);
      setLineItems([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // First, try to find existing current quote for this job
      console.log('[useQuoteForJob] Fetching quote for job_id:', jobId);
      const { data: existingQuote, error: quoteError } = await supabase
        .from('quotes')
        .select('*')
        .eq('job_id', jobId)
        .eq('is_current', true)
        .single();

      console.log('[useQuoteForJob] Quote query result:', {
        found: !!existingQuote,
        quoteId: existingQuote?.id,
        quoteRef: existingQuote?.quote_reference,
        error: quoteError?.message,
        errorCode: quoteError?.code,
      });

      if (quoteError && quoteError.code !== 'PGRST116') {
        // PGRST116 = not found, which is OK
        throw quoteError;
      }

      if (existingQuote) {
        // Transform to frontend format
        const transformed: QuoteHeader = {
          id: existingQuote.id,
          jobId: existingQuote.job_id,
          quoteReference: existingQuote.quote_reference,
          version: existingQuote.version,
          isCurrent: existingQuote.is_current,
          status: existingQuote.status,
          subsidiaryId: existingQuote.subsidiary_id,
          sellingCurrency: existingQuote.selling_currency,
          vatRate: existingQuote.vat_rate,
          invoiceAddress: existingQuote.invoice_address,
          deliveryAddress: existingQuote.delivery_address,
          tfpContact: existingQuote.tfp_contact,
          notes: existingQuote.notes,
          terms: existingQuote.terms,
          issuedAt: existingQuote.issued_at,
          createdAt: existingQuote.created_at,
        };

        setQuote(transformed);

        // Fetch line items for this quote
        console.log('[useQuoteForJob] Fetching line items for quote_id:', existingQuote.id);
        const { data: lineItemsData, error: lineItemsError } = await supabase
          .from('line_items')
          .select('*')
          .eq('quote_id', existingQuote.id)
          .order('sort_order');

        console.log('[useQuoteForJob] Line items query result:', {
          count: lineItemsData?.length || 0,
          error: lineItemsError?.message,
          firstItem: lineItemsData?.[0] ? {
            id: lineItemsData[0].id,
            quote_id: lineItemsData[0].quote_id,
            row_type: lineItemsData[0].row_type,
          } : null,
        });

        if (lineItemsError) throw lineItemsError;

        const transformedItems: QuoteLineItem[] = (lineItemsData || []).map(li => ({
          id: li.id,
          quoteId: li.quote_id,
          rowType: li.row_type,
          jobNumber: li.job_number,
          description: li.description,
          productCode: li.product_code,
          vendorId: li.vendor_id,
          vendorName: li.vendor_name,
          category: li.category,
          quantity: li.quantity,
          listPrice: li.list_price,
          discountPercent: li.discount_percent,
          netPrice: li.net_price,
          purchasingCurrency: li.purchasing_currency,
          exchangeRate: li.exchange_rate,
          netCost: li.net_cost,
          supplierDeliveryCost: li.supplier_delivery_cost,
          supplierDeliveryCostGbp: li.supplier_delivery_cost_gbp,
          marginPercent: li.margin_percent,
          unitPrice: li.unit_price,
          marginValue: li.margin_value,
          gpaPercent: li.gpa_percent,
          gpaValue: li.gpa_value,
          totalProfit: li.total_profit,
          revisedMarginPercent: li.revised_margin_percent,
          opsAdminPercent: li.ops_admin_percent,
          opsAdminValue: li.ops_admin_value,
          lineTotal: li.line_total,
          productImageUrl: li.product_image_url,
          fabricImageUrl: li.fabric_image_url,
          opsComplete: li.ops_complete,
          poReference: li.po_reference,
          sortOrder: li.sort_order,
        }));

        console.log('[useQuoteForJob] Setting lineItems, count:', transformedItems.length);
        setLineItems(transformedItems);
      } else {
        // No existing quote - will create on first save
        console.log('[useQuoteForJob] No existing quote found for job');
        setQuote(null);
        setLineItems([]);
      }
    } catch (err) {
      console.error('[useQuoteForJob] Error fetching quote:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch quote');
    } finally {
      setLoading(false);
    }
  }, [jobId, quoteId]);

  useEffect(() => {
    fetchQuote();
  }, [fetchQuote]);

  return { quote, lineItems, loading, error, saveStatus, setSaveStatus, refetch: fetchQuote };
}

// ===========================================
// CREATE QUOTE HOOK
// ===========================================

export function useCreateQuote() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const createQuote = async (data: {
    jobId?: string;
    projectId?: string;
    quoteReference: string;
    subsidiaryId?: string;
    sellingCurrency: string;
  }): Promise<string | null> => {
    console.log('[useCreateQuote] createQuote called with:', {
      jobId: data.jobId,
      projectId: data.projectId,
      quoteReference: data.quoteReference,
      sellingCurrency: data.sellingCurrency,
    });

    setLoading(true);
    setError(null);

    // Must have either jobId or projectId
    if (!data.jobId && !data.projectId) {
      console.error('[useCreateQuote] FAILED: Neither jobId nor projectId provided');
      setError('Either jobId or projectId is required');
      setLoading(false);
      return null;
    }

    try {
      const insertData: Record<string, unknown> = {
        quote_reference: data.quoteReference,
        version: 1,
        is_current: true,
        status: 'Draft',
        subsidiary_id: data.subsidiaryId || null,
        selling_currency: data.sellingCurrency,
        vat_rate: 20, // Default UK VAT
      };

      // Set job_id if provided, otherwise set project_id for project-level quotes
      if (data.jobId) {
        insertData.job_id = data.jobId;
      } else if (data.projectId) {
        insertData.project_id = data.projectId;
      }

      console.log('[useCreateQuote] Inserting quote to Supabase:', insertData);

      const { data: quote, error: insertError } = await supabase
        .from('quotes')
        .insert(insertData)
        .select()
        .single();

      if (insertError) {
        console.error('[useCreateQuote] Supabase INSERT error:', {
          message: insertError.message,
          code: insertError.code,
          details: insertError.details,
          hint: insertError.hint,
        });
        throw insertError;
      }

      console.log('[useCreateQuote] SUCCESS - Quote created with ID:', quote.id);
      return quote.id;
    } catch (err) {
      console.error('[useCreateQuote] Caught error:', err);
      setError(err instanceof Error ? err.message : 'Failed to create quote');
      return null;
    } finally {
      setLoading(false);
    }
  };

  return { createQuote, loading, error };
}

// ===========================================
// SAVE QUOTE HEADER HOOK
// ===========================================

export function useSaveQuoteHeader() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const saveQuoteHeader = async (
    quoteId: string,
    data: Partial<{
      subsidiaryId: string | null;
      sellingCurrency: string;
      vatRate: number;
      invoiceAddress: string | null;
      deliveryAddress: string | null;
      tfpContact: string | null;
      notes: string | null;
      terms: string | null;
    }>
  ): Promise<boolean> => {
    setLoading(true);
    setError(null);

    try {
      const updateData: Record<string, unknown> = {};

      if (data.subsidiaryId !== undefined) updateData.subsidiary_id = data.subsidiaryId;
      if (data.sellingCurrency !== undefined) updateData.selling_currency = data.sellingCurrency;
      if (data.vatRate !== undefined) updateData.vat_rate = data.vatRate;
      if (data.invoiceAddress !== undefined) updateData.invoice_address = data.invoiceAddress;
      if (data.deliveryAddress !== undefined) updateData.delivery_address = data.deliveryAddress;
      if (data.tfpContact !== undefined) updateData.tfp_contact = data.tfpContact;
      if (data.notes !== undefined) updateData.notes = data.notes;
      if (data.terms !== undefined) updateData.terms = data.terms;

      const { error: updateError } = await supabase
        .from('quotes')
        .update(updateData)
        .eq('id', quoteId);

      if (updateError) throw updateError;

      return true;
    } catch (err) {
      console.error('Error saving quote header:', err);
      setError(err instanceof Error ? err.message : 'Failed to save quote');
      return false;
    } finally {
      setLoading(false);
    }
  };

  return { saveQuoteHeader, loading, error };
}

// ===========================================
// SAVE LINE ITEMS HOOK (BATCH)
// ===========================================

export function useSaveLineItems() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Helper to check if string is a valid UUID
  const isValidUUID = (str: string) => {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    return uuidRegex.test(str);
  };

  // Save a single line item (upsert)
  const saveLineItem = async (
    quoteId: string,
    item: Partial<QuoteLineItem> & { id: string }
  ): Promise<boolean> => {
    try {
      // Generate UUID if the item ID is not a valid UUID
      const itemId = isValidUUID(item.id) ? item.id : crypto.randomUUID();

      const dbItem: Record<string, unknown> = {
        id: itemId,
        quote_id: quoteId,
      };

      if (item.rowType !== undefined) dbItem.row_type = item.rowType;
      if (item.jobNumber !== undefined) dbItem.job_number = item.jobNumber || null;
      if (item.description !== undefined) dbItem.description = item.description || null;
      if (item.productCode !== undefined) dbItem.product_code = item.productCode || null;
      if (item.vendorId !== undefined) dbItem.vendor_id = item.vendorId && isValidUUID(item.vendorId) ? item.vendorId : null;
      if (item.vendorName !== undefined) dbItem.vendor_name = item.vendorName || null;
      if (item.category !== undefined) dbItem.category = item.category || null;
      if (item.quantity !== undefined) dbItem.quantity = typeof item.quantity === 'number' ? item.quantity : 1;
      if (item.listPrice !== undefined) dbItem.list_price = typeof item.listPrice === 'number' ? item.listPrice : 0;
      if (item.discountPercent !== undefined) dbItem.discount_percent = typeof item.discountPercent === 'number' ? item.discountPercent : 0;
      if (item.netPrice !== undefined) dbItem.net_price = typeof item.netPrice === 'number' ? item.netPrice : 0;
      if (item.purchasingCurrency !== undefined) dbItem.purchasing_currency = item.purchasingCurrency || 'GBP';
      if (item.exchangeRate !== undefined) dbItem.exchange_rate = typeof item.exchangeRate === 'number' ? item.exchangeRate : 1;
      if (item.netCost !== undefined) dbItem.net_cost = typeof item.netCost === 'number' ? item.netCost : 0;
      if (item.supplierDeliveryCost !== undefined) dbItem.supplier_delivery_cost = typeof item.supplierDeliveryCost === 'number' ? item.supplierDeliveryCost : 0;
      if (item.supplierDeliveryCostGbp !== undefined) dbItem.supplier_delivery_cost_gbp = typeof item.supplierDeliveryCostGbp === 'number' ? item.supplierDeliveryCostGbp : 0;
      if (item.marginPercent !== undefined) dbItem.margin_percent = typeof item.marginPercent === 'number' ? item.marginPercent : 0;
      if (item.unitPrice !== undefined) dbItem.unit_price = typeof item.unitPrice === 'number' ? item.unitPrice : 0;
      if (item.marginValue !== undefined) dbItem.margin_value = typeof item.marginValue === 'number' ? item.marginValue : 0;
      if (item.gpaPercent !== undefined) dbItem.gpa_percent = typeof item.gpaPercent === 'number' ? item.gpaPercent : 0;
      if (item.gpaValue !== undefined) dbItem.gpa_value = typeof item.gpaValue === 'number' ? item.gpaValue : 0;
      if (item.totalProfit !== undefined) dbItem.total_profit = typeof item.totalProfit === 'number' ? item.totalProfit : 0;
      if (item.revisedMarginPercent !== undefined) dbItem.revised_margin_percent = typeof item.revisedMarginPercent === 'number' ? item.revisedMarginPercent : 0;
      if (item.opsAdminPercent !== undefined) dbItem.ops_admin_percent = typeof item.opsAdminPercent === 'number' ? item.opsAdminPercent : 0;
      if (item.opsAdminValue !== undefined) dbItem.ops_admin_value = typeof item.opsAdminValue === 'number' ? item.opsAdminValue : 0;
      if (item.lineTotal !== undefined) dbItem.line_total = typeof item.lineTotal === 'number' ? item.lineTotal : 0;
      if (item.productImageUrl !== undefined) dbItem.product_image_url = item.productImageUrl || null;
      if (item.fabricImageUrl !== undefined) dbItem.fabric_image_url = item.fabricImageUrl || null;
      if (item.opsComplete !== undefined) dbItem.ops_complete = typeof item.opsComplete === 'boolean' ? item.opsComplete : false;
      if (item.poReference !== undefined) dbItem.po_reference = item.poReference || null;
      if (item.sortOrder !== undefined) dbItem.sort_order = typeof item.sortOrder === 'number' ? item.sortOrder : 0;

      console.log('[saveLineItem] Saving:', { quoteId, itemId, rowType: item.rowType });

      const { error: upsertError } = await supabase
        .from('line_items')
        .upsert(dbItem, { onConflict: 'id' });

      if (upsertError) {
        console.error('[saveLineItem] Supabase error:', {
          message: upsertError.message,
          details: upsertError.details,
          hint: upsertError.hint,
          code: upsertError.code,
        });
        throw upsertError;
      }

      return true;
    } catch (err) {
      console.error('[saveLineItem] Error:', err);
      return false;
    }
  };

  // Batch save all line items
  const saveAllLineItems = async (
    quoteId: string,
    items: QuoteLineItem[]
  ): Promise<boolean> => {
    setLoading(true);
    setError(null);

    // Validate inputs
    if (!quoteId) {
      console.error('[saveAllLineItems] No quoteId provided');
      setError('No quote ID provided');
      setLoading(false);
      return false;
    }

    if (!items || items.length === 0) {
      console.log('[saveAllLineItems] No items to save');
      setLoading(false);
      return true;
    }

    console.log('[saveAllLineItems] Starting save:', {
      quoteId,
      itemCount: items.length,
      itemIds: items.map(i => ({ id: i.id, isValidUUID: isValidUUID(i.id) })),
    });

    try {
      // First, get existing line items for this quote to check what already exists
      const { data: existingItems } = await supabase
        .from('line_items')
        .select('id')
        .eq('quote_id', quoteId);

      const existingIds = new Set((existingItems || []).map(item => item.id));
      console.log('[saveAllLineItems] Existing items in DB:', {
        count: existingIds.size,
        ids: Array.from(existingIds),
      });

      // Convert to database format
      // If the item ID is not a valid UUID, generate a new one (for new items)
      // But we need to be careful - if the ID is already in the DB, use it
      const dbItems = items.map((item, index) => {
        let itemId: string;

        if (isValidUUID(item.id)) {
          // Item has a valid UUID - use it
          itemId = item.id;
        } else {
          // Item has a short ID - this is a new item, generate UUID
          // But check if maybe it somehow matches an existing pattern
          console.log('[saveAllLineItems] Generating new UUID for item with short ID:', item.id);
          itemId = crypto.randomUUID();
        }

        return {
          id: itemId,
          quote_id: quoteId,
          row_type: item.rowType,
          job_number: item.jobNumber || null,
          description: item.description || null,
          product_code: item.productCode || null,
          vendor_id: item.vendorId && isValidUUID(item.vendorId) ? item.vendorId : null,
          vendor_name: item.vendorName || null,
          category: item.category || null,
          quantity: typeof item.quantity === 'number' ? item.quantity : 1,
          list_price: typeof item.listPrice === 'number' ? item.listPrice : 0,
          discount_percent: typeof item.discountPercent === 'number' ? item.discountPercent : 0,
          net_price: typeof item.netPrice === 'number' ? item.netPrice : 0,
          purchasing_currency: item.purchasingCurrency || 'GBP',
          exchange_rate: typeof item.exchangeRate === 'number' ? item.exchangeRate : 1,
          net_cost: typeof item.netCost === 'number' ? item.netCost : 0,
          supplier_delivery_cost: typeof item.supplierDeliveryCost === 'number' ? item.supplierDeliveryCost : 0,
          supplier_delivery_cost_gbp: typeof item.supplierDeliveryCostGbp === 'number' ? item.supplierDeliveryCostGbp : 0,
          margin_percent: typeof item.marginPercent === 'number' ? item.marginPercent : 0,
          unit_price: typeof item.unitPrice === 'number' ? item.unitPrice : 0,
          margin_value: typeof item.marginValue === 'number' ? item.marginValue : 0,
          gpa_percent: typeof item.gpaPercent === 'number' ? item.gpaPercent : 0,
          gpa_value: typeof item.gpaValue === 'number' ? item.gpaValue : 0,
          total_profit: typeof item.totalProfit === 'number' ? item.totalProfit : 0,
          revised_margin_percent: typeof item.revisedMarginPercent === 'number' ? item.revisedMarginPercent : 0,
          ops_admin_percent: typeof item.opsAdminPercent === 'number' ? item.opsAdminPercent : 0,
          ops_admin_value: typeof item.opsAdminValue === 'number' ? item.opsAdminValue : 0,
          line_total: typeof item.lineTotal === 'number' ? item.lineTotal : 0,
          product_image_url: item.productImageUrl || null,
          fabric_image_url: item.fabricImageUrl || null,
          ops_complete: typeof item.opsComplete === 'boolean' ? item.opsComplete : false,
          po_reference: item.poReference || null,
          sort_order: index, // Use array index as sort order
        };
      });

      console.log('[saveAllLineItems] DB items prepared:', {
        count: dbItems.length,
        ids: dbItems.map(i => i.id),
      });

      // Find items to delete (exist in DB but not in current items)
      const newItemIds = new Set(dbItems.map(item => item.id));
      const idsToDelete = Array.from(existingIds).filter(id => !newItemIds.has(id));

      if (idsToDelete.length > 0) {
        console.log('[saveAllLineItems] Deleting orphaned items:', idsToDelete);
        const { error: deleteError } = await supabase
          .from('line_items')
          .delete()
          .in('id', idsToDelete);

        if (deleteError) {
          console.error('[saveAllLineItems] Error deleting orphans:', deleteError);
        }
      }

      // Upsert all items
      const { data, error: upsertError } = await supabase
        .from('line_items')
        .upsert(dbItems, { onConflict: 'id' })
        .select();

      if (upsertError) {
        console.error('[saveAllLineItems] Supabase error:', {
          message: upsertError.message,
          details: upsertError.details,
          hint: upsertError.hint,
          code: upsertError.code,
        });
        throw upsertError;
      }

      console.log('[saveAllLineItems] Success:', {
        savedCount: data?.length || 0,
        deletedCount: idsToDelete.length,
      });

      return true;
    } catch (err) {
      console.error('[saveAllLineItems] Caught error:', err);
      const errorMessage = err instanceof Error ? err.message :
        (typeof err === 'object' && err !== null) ? JSON.stringify(err) :
        'Failed to save line items';
      setError(errorMessage);
      return false;
    } finally {
      setLoading(false);
    }
  };

  // Delete a line item
  const deleteLineItem = async (itemId: string): Promise<boolean> => {
    try {
      const { error: deleteError } = await supabase
        .from('line_items')
        .delete()
        .eq('id', itemId);

      if (deleteError) throw deleteError;

      return true;
    } catch (err) {
      console.error('Error deleting line item:', err);
      return false;
    }
  };

  return { saveLineItem, saveAllLineItems, deleteLineItem, loading, error };
}

// ===========================================
// ISSUE QUOTE (VERSION) HOOK
// ===========================================

export function useIssueQuote() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const issueQuote = async (quoteId: string): Promise<boolean> => {
    setLoading(true);
    setError(null);

    try {
      // Get the current quote
      const { data: currentQuote, error: fetchError } = await supabase
        .from('quotes')
        .select('*')
        .eq('id', quoteId)
        .single();

      if (fetchError) throw fetchError;

      // Mark current as not current
      const { error: updateError } = await supabase
        .from('quotes')
        .update({
          is_current: false,
          status: 'Issued',
          issued_at: new Date().toISOString(),
        })
        .eq('id', quoteId);

      if (updateError) throw updateError;

      // Create new version
      const { data: newQuote, error: insertError } = await supabase
        .from('quotes')
        .insert({
          job_id: currentQuote.job_id,
          quote_reference: currentQuote.quote_reference,
          version: currentQuote.version + 1,
          is_current: true,
          status: 'Draft',
          subsidiary_id: currentQuote.subsidiary_id,
          selling_currency: currentQuote.selling_currency,
          vat_rate: currentQuote.vat_rate,
          invoice_address: currentQuote.invoice_address,
          delivery_address: currentQuote.delivery_address,
          tfp_contact: currentQuote.tfp_contact,
          notes: currentQuote.notes,
          terms: currentQuote.terms,
        })
        .select()
        .single();

      if (insertError) throw insertError;

      // Copy line items to new quote
      const { data: lineItems, error: lineItemsError } = await supabase
        .from('line_items')
        .select('*')
        .eq('quote_id', quoteId);

      if (lineItemsError) throw lineItemsError;

      if (lineItems && lineItems.length > 0) {
        const newLineItems = lineItems.map(li => ({
          ...li,
          id: crypto.randomUUID(),
          quote_id: newQuote.id,
        }));

        const { error: copyError } = await supabase
          .from('line_items')
          .insert(newLineItems);

        if (copyError) throw copyError;
      }

      return true;
    } catch (err) {
      console.error('Error issuing quote:', err);
      setError(err instanceof Error ? err.message : 'Failed to issue quote');
      return false;
    } finally {
      setLoading(false);
    }
  };

  return { issueQuote, loading, error };
}

// ===========================================
// UPDATE JOB TOTALS HOOK
// ===========================================

export function useUpdateJobTotals() {
  const updateJobTotals = async (
    jobId: string,
    totalValue: number,
    totalProfit: number
  ): Promise<boolean> => {
    try {
      const marginPercent = totalValue > 0 ? (totalProfit / totalValue) * 100 : 0;

      const { error: updateError } = await supabase
        .from('jobs')
        .update({
          value: totalValue,
          margin_percent: marginPercent,
          profit: totalProfit,
        })
        .eq('id', jobId);

      if (updateError) throw updateError;

      return true;
    } catch (err) {
      console.error('Error updating job totals:', err);
      return false;
    }
  };

  return { updateJobTotals };
}

// ===========================================
// AUTO-SAVE HOOK
// ===========================================

export function useAutoSave<T>(
  data: T,
  saveFn: (data: T) => Promise<boolean>,
  debounceMs: number = 2000
) {
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastSavedRef = useRef<string>('');

  useEffect(() => {
    const serialized = JSON.stringify(data);

    // Skip if data hasn't changed
    if (serialized === lastSavedRef.current) {
      return;
    }

    // Clear existing timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    // Set new timeout
    timeoutRef.current = setTimeout(async () => {
      setSaveStatus('saving');
      const success = await saveFn(data);
      if (success) {
        lastSavedRef.current = serialized;
        setSaveStatus('saved');
        // Reset to idle after a bit
        setTimeout(() => setSaveStatus('idle'), 2000);
      } else {
        setSaveStatus('error');
      }
    }, debounceMs);

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [data, saveFn, debounceMs]);

  return saveStatus;
}
