'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseAnonKey);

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

// Get or create quote for a job
export function useQuoteForJob(jobId: string | null) {
  const [quote, setQuote] = useState<QuoteHeader | null>(null);
  const [lineItems, setLineItems] = useState<QuoteLineItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  const fetchQuote = useCallback(async () => {
    if (!jobId) {
      setQuote(null);
      setLineItems([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // First, try to find existing current quote for this job
      const { data: existingQuote, error: quoteError } = await supabase
        .from('quotes')
        .select('*')
        .eq('job_id', jobId)
        .eq('is_current', true)
        .single();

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
        const { data: lineItemsData, error: lineItemsError } = await supabase
          .from('line_items')
          .select('*')
          .eq('quote_id', existingQuote.id)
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

        setLineItems(transformedItems);
      } else {
        // No existing quote - will create on first save
        setQuote(null);
        setLineItems([]);
      }
    } catch (err) {
      console.error('Error fetching quote:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch quote');
    } finally {
      setLoading(false);
    }
  }, [jobId]);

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
    jobId: string;
    quoteReference: string;
    subsidiaryId?: string;
    sellingCurrency: string;
  }): Promise<string | null> => {
    setLoading(true);
    setError(null);

    try {
      const { data: quote, error: insertError } = await supabase
        .from('quotes')
        .insert({
          job_id: data.jobId,
          quote_reference: data.quoteReference,
          version: 1,
          is_current: true,
          status: 'Draft',
          subsidiary_id: data.subsidiaryId || null,
          selling_currency: data.sellingCurrency,
          vat_rate: 20, // Default UK VAT
        })
        .select()
        .single();

      if (insertError) throw insertError;

      return quote.id;
    } catch (err) {
      console.error('Error creating quote:', err);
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

  // Save a single line item (upsert)
  const saveLineItem = async (
    quoteId: string,
    item: Partial<QuoteLineItem> & { id: string }
  ): Promise<boolean> => {
    try {
      const dbItem: Record<string, unknown> = {
        id: item.id,
        quote_id: quoteId,
      };

      if (item.rowType !== undefined) dbItem.row_type = item.rowType;
      if (item.jobNumber !== undefined) dbItem.job_number = item.jobNumber;
      if (item.description !== undefined) dbItem.description = item.description;
      if (item.productCode !== undefined) dbItem.product_code = item.productCode;
      if (item.vendorId !== undefined) dbItem.vendor_id = item.vendorId;
      if (item.category !== undefined) dbItem.category = item.category;
      if (item.quantity !== undefined) dbItem.quantity = item.quantity;
      if (item.listPrice !== undefined) dbItem.list_price = item.listPrice;
      if (item.discountPercent !== undefined) dbItem.discount_percent = item.discountPercent;
      if (item.netPrice !== undefined) dbItem.net_price = item.netPrice;
      if (item.purchasingCurrency !== undefined) dbItem.purchasing_currency = item.purchasingCurrency;
      if (item.exchangeRate !== undefined) dbItem.exchange_rate = item.exchangeRate;
      if (item.netCost !== undefined) dbItem.net_cost = item.netCost;
      if (item.supplierDeliveryCost !== undefined) dbItem.supplier_delivery_cost = item.supplierDeliveryCost;
      if (item.supplierDeliveryCostGbp !== undefined) dbItem.supplier_delivery_cost_gbp = item.supplierDeliveryCostGbp;
      if (item.marginPercent !== undefined) dbItem.margin_percent = item.marginPercent;
      if (item.unitPrice !== undefined) dbItem.unit_price = item.unitPrice;
      if (item.marginValue !== undefined) dbItem.margin_value = item.marginValue;
      if (item.gpaPercent !== undefined) dbItem.gpa_percent = item.gpaPercent;
      if (item.gpaValue !== undefined) dbItem.gpa_value = item.gpaValue;
      if (item.totalProfit !== undefined) dbItem.total_profit = item.totalProfit;
      if (item.revisedMarginPercent !== undefined) dbItem.revised_margin_percent = item.revisedMarginPercent;
      if (item.opsAdminPercent !== undefined) dbItem.ops_admin_percent = item.opsAdminPercent;
      if (item.opsAdminValue !== undefined) dbItem.ops_admin_value = item.opsAdminValue;
      if (item.lineTotal !== undefined) dbItem.line_total = item.lineTotal;
      if (item.productImageUrl !== undefined) dbItem.product_image_url = item.productImageUrl;
      if (item.fabricImageUrl !== undefined) dbItem.fabric_image_url = item.fabricImageUrl;
      if (item.opsComplete !== undefined) dbItem.ops_complete = item.opsComplete;
      if (item.poReference !== undefined) dbItem.po_reference = item.poReference;
      if (item.sortOrder !== undefined) dbItem.sort_order = item.sortOrder;

      const { error: upsertError } = await supabase
        .from('line_items')
        .upsert(dbItem, { onConflict: 'id' });

      if (upsertError) throw upsertError;

      return true;
    } catch (err) {
      console.error('Error saving line item:', err);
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

    try {
      // Convert to database format
      const dbItems = items.map((item, index) => ({
        id: item.id,
        quote_id: quoteId,
        row_type: item.rowType,
        job_number: item.jobNumber,
        description: item.description,
        product_code: item.productCode,
        vendor_id: item.vendorId,
        category: item.category,
        quantity: item.quantity,
        list_price: item.listPrice,
        discount_percent: item.discountPercent,
        net_price: item.netPrice,
        purchasing_currency: item.purchasingCurrency,
        exchange_rate: item.exchangeRate,
        net_cost: item.netCost,
        supplier_delivery_cost: item.supplierDeliveryCost,
        supplier_delivery_cost_gbp: item.supplierDeliveryCostGbp,
        margin_percent: item.marginPercent,
        unit_price: item.unitPrice,
        margin_value: item.marginValue,
        gpa_percent: item.gpaPercent,
        gpa_value: item.gpaValue,
        total_profit: item.totalProfit,
        revised_margin_percent: item.revisedMarginPercent,
        ops_admin_percent: item.opsAdminPercent,
        ops_admin_value: item.opsAdminValue,
        line_total: item.lineTotal,
        product_image_url: item.productImageUrl,
        fabric_image_url: item.fabricImageUrl,
        ops_complete: item.opsComplete,
        po_reference: item.poReference,
        sort_order: index, // Use array index as sort order
      }));

      // Upsert all items
      const { error: upsertError } = await supabase
        .from('line_items')
        .upsert(dbItems, { onConflict: 'id' });

      if (upsertError) throw upsertError;

      return true;
    } catch (err) {
      console.error('Error saving line items:', err);
      setError(err instanceof Error ? err.message : 'Failed to save line items');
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
