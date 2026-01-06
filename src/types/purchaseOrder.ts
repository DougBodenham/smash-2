// Purchase Order types

export type POStatus = 'draft' | 'sent' | 'acknowledged' | 'received';
export type POCurrency = 'GBP' | 'USD' | 'EUR' | 'INR';

export type DeliveryAddressType = 'warehouse' | 'office-london' | 'client-site' | 'other';

export interface POLineItem {
  id: string;
  productCode: string;
  description: string;
  quantity: number;
  unitPrice: number; // In purchase currency
  total: number; // quantity × unitPrice
  sourceLineItemId: string; // Reference to original quote line item
}

export interface PODeliveryAddress {
  type: DeliveryAddressType;
  company: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  postcode: string;
  country: string;
  attnContact: string;
}

export interface POVendorAddress {
  name: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  postcode: string;
  country: string;
  contactName: string;
  tel: string;
  mobile: string;
  email: string;
}

export interface PurchaseOrder {
  id: string;
  poReference: string; // e.g., "POR1-5018-LJ"
  sequenceNumber: number; // For generating POR{sequence}

  // Job info
  jobNumber: string;
  jobDescription: string;
  projectId: string;

  // Vendor info
  vendorName: string;
  vendorAddress: POVendorAddress;

  // Dates
  orderDate: string; // ISO date string
  requiredWeekEnding: string; // ISO date string - W/E delivery date

  // Delivery
  deliveryAddress: PODeliveryAddress;

  // TFP Contact (fixed values)
  tfpContactEmail: string; // confirmations@thefurniturepractice.com
  tfpContactTel: string; // 02075495454
  financeEmail: string; // Finance@thefurniturepractice.com

  // Line items
  lineItems: POLineItem[];

  // Currency and totals
  currency: POCurrency;
  totalExVat: number;
  vatAmount: number;
  vatRate: number; // Usually 20%
  totalIncVat: number;

  // Status
  status: POStatus;

  // Timestamps
  createdAt: string;
  sentAt?: string;
  acknowledgedAt?: string;
  receivedAt?: string;
}

// Preset delivery addresses
export const DELIVERY_ADDRESS_PRESETS: Record<DeliveryAddressType, Partial<PODeliveryAddress>> = {
  'warehouse': {
    type: 'warehouse',
    company: 'TFP Warehouse',
    addressLine1: 'TFP Warehouse Address', // TODO: Get actual address
    addressLine2: '',
    city: 'London',
    postcode: '',
    country: 'United Kingdom',
    attnContact: 'Warehouse Manager',
  },
  'office-london': {
    type: 'office-london',
    company: 'The Furniture Practice Ltd',
    addressLine1: '31 Pear Tree Street',
    addressLine2: '',
    city: 'London',
    postcode: 'EC1V 3AG',
    country: 'United Kingdom',
    attnContact: 'Reception',
  },
  'client-site': {
    type: 'client-site',
    company: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    postcode: '',
    country: 'United Kingdom',
    attnContact: '',
  },
  'other': {
    type: 'other',
    company: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    postcode: '',
    country: 'United Kingdom',
    attnContact: '',
  },
};

// TFP contact info
export const TFP_PO_CONTACT = {
  email: 'confirmations@thefurniturepractice.com',
  tel: '02075495454',
  financeEmail: 'Finance@thefurniturepractice.com',
};

// Currency symbols
export const PO_CURRENCY_SYMBOLS: Record<POCurrency, string> = {
  GBP: '£',
  USD: '$',
  EUR: '€',
  INR: '₹',
};

// Helper to get next PO sequence for a job
export function getNextPOSequence(existingPOs: PurchaseOrder[], jobNumber: string): number {
  const jobPOs = existingPOs.filter(po => po.jobNumber === jobNumber);
  if (jobPOs.length === 0) return 1;
  return Math.max(...jobPOs.map(po => po.sequenceNumber)) + 1;
}

// Helper to generate PO reference
export function generatePOReference(sequence: number, jobNumber: string, userInitials: string = 'XX'): string {
  return `POR${sequence}-${jobNumber}-${userInitials}`;
}

// Helper to format date as DD/MM/YYYY
export function formatPODate(dateStr: string): string {
  const date = new Date(dateStr);
  const day = date.getDate().toString().padStart(2, '0');
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
}

// Helper to get week ending date (next Friday from a given date)
export function getWeekEndingDate(fromDate: Date = new Date()): string {
  const date = new Date(fromDate);
  const dayOfWeek = date.getDay();
  const daysUntilFriday = (5 - dayOfWeek + 7) % 7 || 7; // Next Friday
  date.setDate(date.getDate() + daysUntilFriday);
  return date.toISOString().split('T')[0];
}
