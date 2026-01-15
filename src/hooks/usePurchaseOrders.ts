// @ts-nocheck
// Type checking disabled due to complex Supabase type inference issues
// TODO: Fix Database type to properly match Supabase client expectations
'use client';

import { useState, useEffect, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';

// Create authenticated client that reads session from cookies
const supabase = createClient();

// ===========================================
// TYPES
// ===========================================

export interface PurchaseOrderHeader {
  id: string;
  jobId: string;
  poReference: string;
  vendorId: string | null;
  vendorName?: string;
  status: 'Draft' | 'Sent' | 'Acknowledged' | 'Received';
  orderDate: string | null;
  requiredDate: string | null;
  deliveryAddressType: string;
  deliveryAddress: string | null;
  vendorAddress: string | null;
  vendorContact: string | null;
  vendorEmail: string | null;
  vendorPhone: string | null;
  currency: string;
  subtotal: number;
  vatAmount: number;
  total: number;
  sentAt: string | null;
  acknowledgedAt: string | null;
  receivedAt: string | null;
  createdAt: string;
}

export interface POLineItem {
  id: string;
  purchaseOrderId: string;
  lineItemId: string | null;
  productCode: string | null;
  description: string | null;
  quantity: number;
  unitPrice: number;
  total: number;
  sortOrder: number;
}

// ===========================================
// GET POs FOR JOB
// ===========================================

export function usePurchaseOrdersForJob(jobId: string | null) {
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrderHeader[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchPOs = useCallback(async () => {
    if (!jobId) {
      setPurchaseOrders([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { data, error: fetchError } = await supabase
        .from('purchase_orders')
        .select(`
          *,
          vendor:suppliers(id, name)
        `)
        .eq('job_id', jobId)
        .order('created_at', { ascending: false });

      if (fetchError) throw fetchError;

      const transformed: PurchaseOrderHeader[] = (data || []).map(po => ({
        id: po.id,
        jobId: po.job_id,
        poReference: po.po_reference,
        vendorId: po.vendor_id,
        vendorName: po.vendor?.name || 'Unknown Vendor',
        status: po.status,
        orderDate: po.order_date,
        requiredDate: po.required_date,
        deliveryAddressType: po.delivery_address_type,
        deliveryAddress: po.delivery_address,
        vendorAddress: po.vendor_address,
        vendorContact: po.vendor_contact,
        vendorEmail: po.vendor_email,
        vendorPhone: po.vendor_phone,
        currency: po.currency,
        subtotal: po.subtotal,
        vatAmount: po.vat_amount,
        total: po.total,
        sentAt: po.sent_at,
        acknowledgedAt: po.acknowledged_at,
        receivedAt: po.received_at,
        createdAt: po.created_at,
      }));

      setPurchaseOrders(transformed);
    } catch (err) {
      console.error('[usePurchaseOrdersForJob] Error:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch POs');
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  useEffect(() => {
    fetchPOs();
  }, [fetchPOs]);

  return { purchaseOrders, loading, error, refetch: fetchPOs };
}

// ===========================================
// GET SINGLE PO
// ===========================================

export function usePurchaseOrder(poId: string | null) {
  const [purchaseOrder, setPurchaseOrder] = useState<PurchaseOrderHeader | null>(null);
  const [lineItems, setLineItems] = useState<POLineItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchPO = useCallback(async () => {
    if (!poId) {
      setPurchaseOrder(null);
      setLineItems([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // Fetch PO header with vendor info
      const { data: po, error: poError } = await supabase
        .from('purchase_orders')
        .select(`
          *,
          vendor:suppliers(id, name),
          job:jobs(id, job_number, job_name, project_id)
        `)
        .eq('id', poId)
        .single();

      if (poError) throw poError;

      const transformedPO: PurchaseOrderHeader = {
        id: po.id,
        jobId: po.job_id,
        poReference: po.po_reference,
        vendorId: po.vendor_id,
        vendorName: po.vendor?.name || 'Unknown Vendor',
        status: po.status,
        orderDate: po.order_date,
        requiredDate: po.required_date,
        deliveryAddressType: po.delivery_address_type,
        deliveryAddress: po.delivery_address,
        vendorAddress: po.vendor_address,
        vendorContact: po.vendor_contact,
        vendorEmail: po.vendor_email,
        vendorPhone: po.vendor_phone,
        currency: po.currency,
        subtotal: po.subtotal,
        vatAmount: po.vat_amount,
        total: po.total,
        sentAt: po.sent_at,
        acknowledgedAt: po.acknowledged_at,
        receivedAt: po.received_at,
        createdAt: po.created_at,
      };

      setPurchaseOrder(transformedPO);

      // Fetch line items
      const { data: items, error: itemsError } = await supabase
        .from('po_line_items')
        .select('*')
        .eq('purchase_order_id', poId)
        .order('sort_order');

      if (itemsError) throw itemsError;

      const transformedItems: POLineItem[] = (items || []).map(item => ({
        id: item.id,
        purchaseOrderId: item.purchase_order_id,
        lineItemId: item.line_item_id,
        productCode: item.product_code,
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unit_price,
        total: item.total,
        sortOrder: item.sort_order,
      }));

      setLineItems(transformedItems);
    } catch (err) {
      console.error('[usePurchaseOrder] Error:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch PO');
    } finally {
      setLoading(false);
    }
  }, [poId]);

  useEffect(() => {
    fetchPO();
  }, [fetchPO]);

  return { purchaseOrder, lineItems, loading, error, refetch: fetchPO };
}

// ===========================================
// CREATE PO
// ===========================================

export function useCreatePurchaseOrder() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const createPO = async (data: {
    jobId: string;
    poReference: string;
    vendorId: string | null;
    deliveryAddressType: string;
    deliveryAddress: string;
    orderDate: string;
    requiredDate: string;
    currency: string;
    subtotal: number;
    vatAmount: number;
    total: number;
    lineItems: {
      lineItemId: string | null;
      productCode: string;
      description: string;
      quantity: number;
      unitPrice: number;
      total: number;
    }[];
  }): Promise<string | null> => {
    setLoading(true);
    setError(null);

    try {
      console.log('[createPO] Creating PO:', data.poReference);

      // Create PO header
      const { data: po, error: poError } = await supabase
        .from('purchase_orders')
        .insert({
          job_id: data.jobId,
          po_reference: data.poReference,
          vendor_id: data.vendorId,
          status: 'Draft',
          order_date: data.orderDate,
          required_date: data.requiredDate,
          delivery_address_type: data.deliveryAddressType,
          delivery_address: data.deliveryAddress,
          currency: data.currency,
          subtotal: data.subtotal,
          vat_amount: data.vatAmount,
          total: data.total,
        })
        .select()
        .single();

      if (poError) {
        console.error('[createPO] Error creating PO header:', poError);
        throw poError;
      }

      console.log('[createPO] PO header created:', po.id);

      // Create line items
      if (data.lineItems.length > 0) {
        const poLineItems = data.lineItems.map((item, index) => ({
          purchase_order_id: po.id,
          line_item_id: item.lineItemId,
          product_code: item.productCode,
          description: item.description,
          quantity: item.quantity,
          unit_price: item.unitPrice,
          total: item.total,
          sort_order: index,
        }));

        const { error: itemsError } = await supabase
          .from('po_line_items')
          .insert(poLineItems);

        if (itemsError) {
          console.error('[createPO] Error creating line items:', itemsError);
          throw itemsError;
        }

        console.log('[createPO] Line items created:', poLineItems.length);

        // Update source line items with PO reference
        const lineItemIds = data.lineItems
          .filter(item => item.lineItemId)
          .map(item => item.lineItemId);

        if (lineItemIds.length > 0) {
          const { error: updateError } = await supabase
            .from('line_items')
            .update({ po_reference: data.poReference })
            .in('id', lineItemIds);

          if (updateError) {
            console.error('[createPO] Error updating line items with PO ref:', updateError);
            // Don't throw - PO was still created successfully
          }
        }
      }

      return po.id;
    } catch (err) {
      console.error('[createPO] Error:', err);
      setError(err instanceof Error ? err.message : 'Failed to create PO');
      return null;
    } finally {
      setLoading(false);
    }
  };

  return { createPO, loading, error };
}

// ===========================================
// UPDATE PO
// ===========================================

export function useUpdatePurchaseOrder() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updatePO = async (
    poId: string,
    data: Partial<{
      status: string;
      orderDate: string;
      requiredDate: string;
      deliveryAddress: string;
      vendorAddress: string;
      vendorContact: string;
      vendorEmail: string;
      vendorPhone: string;
    }>
  ): Promise<boolean> => {
    setLoading(true);
    setError(null);

    try {
      const updateData: Record<string, unknown> = {};

      if (data.status !== undefined) {
        updateData.status = data.status;
        // Set timestamp based on status
        if (data.status === 'Sent') {
          updateData.sent_at = new Date().toISOString();
        } else if (data.status === 'Acknowledged') {
          updateData.acknowledged_at = new Date().toISOString();
        } else if (data.status === 'Received') {
          updateData.received_at = new Date().toISOString();
        }
      }
      if (data.orderDate !== undefined) updateData.order_date = data.orderDate;
      if (data.requiredDate !== undefined) updateData.required_date = data.requiredDate;
      if (data.deliveryAddress !== undefined) updateData.delivery_address = data.deliveryAddress;
      if (data.vendorAddress !== undefined) updateData.vendor_address = data.vendorAddress;
      if (data.vendorContact !== undefined) updateData.vendor_contact = data.vendorContact;
      if (data.vendorEmail !== undefined) updateData.vendor_email = data.vendorEmail;
      if (data.vendorPhone !== undefined) updateData.vendor_phone = data.vendorPhone;

      const { error: updateError } = await supabase
        .from('purchase_orders')
        .update(updateData)
        .eq('id', poId);

      if (updateError) throw updateError;

      return true;
    } catch (err) {
      console.error('[updatePO] Error:', err);
      setError(err instanceof Error ? err.message : 'Failed to update PO');
      return false;
    } finally {
      setLoading(false);
    }
  };

  return { updatePO, loading, error };
}

// ===========================================
// GET NEXT PO SEQUENCE
// ===========================================

export async function getNextPOSequence(jobId: string): Promise<number> {
  try {
    const { data, error } = await supabase
      .from('purchase_orders')
      .select('po_reference')
      .eq('job_id', jobId);

    if (error) throw error;

    // Find highest sequence number
    let maxSequence = 0;
    for (const po of data || []) {
      // PO reference format: POR{sequence}-{jobNumber}-{initials}
      const match = po.po_reference.match(/^POR(\d+)-/);
      if (match) {
        const seq = parseInt(match[1], 10);
        if (seq > maxSequence) maxSequence = seq;
      }
    }

    return maxSequence + 1;
  } catch (err) {
    console.error('[getNextPOSequence] Error:', err);
    return 1;
  }
}

// ===========================================
// CHECK IF LINE ITEM HAS PO
// ===========================================

export async function checkLineItemHasPO(lineItemId: string): Promise<string | null> {
  try {
    const { data, error } = await supabase
      .from('line_items')
      .select('po_reference')
      .eq('id', lineItemId)
      .single();

    if (error) return null;
    return data?.po_reference || null;
  } catch {
    return null;
  }
}
