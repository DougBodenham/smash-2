// Purchase Order Data Store
// Manages PO creation, storage, and retrieval

import {
  PurchaseOrder,
  POLineItem,
  PODeliveryAddress,
  POVendorAddress,
  POCurrency,
  DELIVERY_ADDRESS_PRESETS,
  TFP_PO_CONTACT,
  getNextPOSequence,
  generatePOReference,
  getWeekEndingDate,
} from '@/types/purchaseOrder';
import { LineItemRow, HeadingRow, QuoteRow } from '@/types/quote';
import { getVendorDisplayName } from '@/config/suppliers';

const generateId = () => Math.random().toString(36).substring(2, 9);

// In-memory store for POs (keyed by PO ID)
const poStore: Record<string, PurchaseOrder> = {};

// Track which quote line items have been converted to POs
const lineItemPOMap: Record<string, string> = {}; // lineItemId -> poReference

// Get all POs
export function getAllPOs(): PurchaseOrder[] {
  return Object.values(poStore);
}

// Get PO by ID
export function getPOById(poId: string): PurchaseOrder | null {
  return poStore[poId] || null;
}

// Get POs for a project
export function getPOsForProject(projectId: string): PurchaseOrder[] {
  return Object.values(poStore).filter(po => po.projectId === projectId);
}

// Get POs for a job
export function getPOsForJob(jobNumber: string): PurchaseOrder[] {
  return Object.values(poStore).filter(po => po.jobNumber === jobNumber);
}

// Get PO reference for a line item (if exists)
export function getPOForLineItem(lineItemId: string): string | null {
  return lineItemPOMap[lineItemId] || null;
}

// Check if line item has been converted to PO
export function hasLineItemPO(lineItemId: string): boolean {
  return !!lineItemPOMap[lineItemId];
}

// Save PO
export function savePO(po: PurchaseOrder): void {
  poStore[po.id] = po;
  // Track line item → PO mapping
  for (const item of po.lineItems) {
    lineItemPOMap[item.sourceLineItemId] = po.poReference;
  }
}

// Update PO status
export function updatePOStatus(
  poId: string,
  status: PurchaseOrder['status'],
  timestamp?: string
): PurchaseOrder | null {
  const po = poStore[poId];
  if (!po) return null;

  po.status = status;
  const now = timestamp || new Date().toISOString();

  switch (status) {
    case 'sent':
      po.sentAt = now;
      break;
    case 'acknowledged':
      po.acknowledgedAt = now;
      break;
    case 'received':
      po.receivedAt = now;
      break;
  }

  return po;
}

// Group line items for PO generation
export interface POGrouping {
  jobNumber: string;
  jobDescription: string;
  vendorName: string;
  lineItems: LineItemRow[];
  currency: POCurrency;
  totalValue: number;
}

export function groupLineItemsForPO(
  selectedLineItems: LineItemRow[],
  rows: QuoteRow[]
): POGrouping[] {
  const groupings: Map<string, POGrouping> = new Map();

  // Find parent heading for each line item
  const getParentHeading = (lineItem: LineItemRow): HeadingRow | null => {
    const lineItemIndex = rows.findIndex(r => r.id === lineItem.id);
    if (lineItemIndex === -1) return null;

    // Look backwards for the nearest heading
    for (let i = lineItemIndex - 1; i >= 0; i--) {
      if (rows[i].type === 'heading') {
        return rows[i] as HeadingRow;
      }
    }
    return null;
  };

  for (const lineItem of selectedLineItems) {
    const heading = getParentHeading(lineItem);
    const jobNumber = heading?.jobNumber || lineItem.jobNumber || 'UNKNOWN';
    const jobDescription = heading?.title || 'Unknown Job';
    // Get display name for grouping (strips V:XX prefix if present)
    const vendorName = lineItem.vendor ? getVendorDisplayName(lineItem.vendor) : 'Unknown Vendor';

    // Create unique key for grouping: jobNumber + vendor (using display name)
    const key = `${jobNumber}|${vendorName}`;

    if (!groupings.has(key)) {
      groupings.set(key, {
        jobNumber,
        jobDescription,
        vendorName,
        lineItems: [],
        currency: lineItem.purchasingCurrency as POCurrency,
        totalValue: 0,
      });
    }

    const group = groupings.get(key)!;
    group.lineItems.push(lineItem);

    // Calculate line total (net price × quantity)
    const netPrice = lineItem.listPrice * (1 - lineItem.discount / 100);
    group.totalValue += netPrice * lineItem.quantity;
  }

  return Array.from(groupings.values());
}

// Create PO from grouping
export function createPOFromGrouping(
  grouping: POGrouping,
  projectId: string,
  deliveryAddress: PODeliveryAddress,
  userInitials: string = 'XX'
): PurchaseOrder {
  const existingPOs = getPOsForJob(grouping.jobNumber);
  const sequence = getNextPOSequence(existingPOs, grouping.jobNumber);
  const poReference = generatePOReference(sequence, grouping.jobNumber, userInitials);

  // Convert line items to PO line items
  const poLineItems: POLineItem[] = grouping.lineItems.map(item => {
    const netPrice = item.listPrice * (1 - item.discount / 100);
    return {
      id: generateId(),
      productCode: item.productCode,
      description: item.productName,
      quantity: item.quantity,
      unitPrice: netPrice,
      total: netPrice * item.quantity,
      sourceLineItemId: item.id,
    };
  });

  // Calculate totals
  const totalExVat = poLineItems.reduce((sum, item) => sum + item.total, 0);
  const vatRate = 20; // Standard UK VAT
  const vatAmount = totalExVat * (vatRate / 100);
  const totalIncVat = totalExVat + vatAmount;

  // Create vendor address (placeholder - would come from vendor database)
  const vendorAddress: POVendorAddress = {
    name: grouping.vendorName,
    addressLine1: '',
    addressLine2: '',
    city: '',
    postcode: '',
    country: 'United Kingdom',
    contactName: '',
    tel: '',
    mobile: '',
    email: '',
  };

  const po: PurchaseOrder = {
    id: generateId(),
    poReference,
    sequenceNumber: sequence,
    jobNumber: grouping.jobNumber,
    jobDescription: grouping.jobDescription,
    projectId,
    vendorName: grouping.vendorName,
    vendorAddress,
    orderDate: new Date().toISOString().split('T')[0],
    requiredWeekEnding: getWeekEndingDate(),
    deliveryAddress,
    tfpContactEmail: TFP_PO_CONTACT.email,
    tfpContactTel: TFP_PO_CONTACT.tel,
    financeEmail: TFP_PO_CONTACT.financeEmail,
    lineItems: poLineItems,
    currency: grouping.currency,
    totalExVat,
    vatAmount,
    vatRate,
    totalIncVat,
    status: 'draft',
    createdAt: new Date().toISOString(),
  };

  return po;
}

// Generate POs from selected line items
export function generatePOs(
  selectedLineItems: LineItemRow[],
  rows: QuoteRow[],
  projectId: string,
  deliveryAddress: PODeliveryAddress,
  userInitials: string = 'XX'
): PurchaseOrder[] {
  const groupings = groupLineItemsForPO(selectedLineItems, rows);
  const pos: PurchaseOrder[] = [];

  for (const grouping of groupings) {
    const po = createPOFromGrouping(grouping, projectId, deliveryAddress, userInitials);
    savePO(po);
    pos.push(po);
  }

  return pos;
}

// Get default delivery address
export function getDefaultDeliveryAddress(): PODeliveryAddress {
  return {
    ...DELIVERY_ADDRESS_PRESETS['office-london'],
    type: 'office-london',
  } as PODeliveryAddress;
}
