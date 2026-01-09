// Row types for quote structure
export type QuoteRowType = 'heading' | 'subheading' | 'lineItem';

export interface HeadingRow {
  id: string;
  type: 'heading';
  jobNumber: string;
  title: string;
  jobId?: string; // Links to Job.id for synchronization
}

export interface SubheadingRow {
  id: string;
  type: 'subheading';
  title: string;
  contextImageUrl?: string | null;
}

export type PurchasingCurrency = 'GBP' | 'USD' | 'EUR' | 'INR';
export type SellingCurrency = 'GBP' | 'USD' | 'EUR' | 'INR';
export type TFPSubsidiary = 'TFP Limited' | 'TFP BV' | 'TFP LLC' | 'TFP India';
export type OpsAdminPercent = 4 | 2 | 0;

export interface LineItemRow {
  id: string;
  type: 'lineItem';
  jobNumber: string;
  jobNumberInherited: boolean; // true = inherited from heading, false = manually set
  productCode: string;         // Vendor/manufacturer SKU
  productName: string;
  vendor: string;              // Vendor/supplier name
  category: string;            // Product category from categories list
  quantity: number;
  unitPrice: number;
  image?: string;              // Base64 data URL for product image
  fabricImage?: string;        // Base64 data URL for fabric/finish image
  // Internal pricing fields (not shown on PDF)
  listPrice: number;           // Manufacturer's list price
  discount: number;            // Trade discount percentage
  margin: number;              // TFP margin percentage
  gpa: number;                 // GPA (Global Partner Aggregate) rebate percentage
  opsAdminPercent: OpsAdminPercent; // Ops admin cost %: 4=warehouse, 2=direct, 0=non-product
  // Multi-currency purchasing fields
  purchasingCurrency: PurchasingCurrency;
  exchangeRate: number;        // Rate to convert to selling currency
  supplierDeliveryCost: number; // In purchasing currency
  // Intercompany fields
  isIntercompany?: boolean;
  icSubsidiary?: TFPSubsidiary;
  icJobNumber?: string;
  icMarkupPercent?: number;    // Default 10%
  // Intrastat/Customs fields
  // TODO: When censhare integration is built, these fields can be
  // auto-populated from PIM product data on product selection
  originCountry?: string;
  commodityCode?: string;
  intrastatNetWeight?: number;
  intrastatGrossWeight?: number;
  poPackageCount?: number;
  fscMix?: string;
  fscProductType?: string;
}

export type QuoteRow = HeadingRow | SubheadingRow | LineItemRow;

// Legacy type alias for backwards compatibility
export type LineItem = LineItemRow;

export interface Address {
  contactName: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  postcode: string;
  country: string;
  tel: string;
  mobile: string;
  email: string;
}

export interface TFPContact {
  name: string;
  tel: string;
  mobile: string;
  email: string;
}

export interface QuoteData {
  referenceNumber: string;
  subsidiary: TFPSubsidiary;
  sellingCurrency: SellingCurrency;
  clientName: string;
  projectName: string;
  quoteDate: string;
  invoiceAddress: Address;
  deliveryAddress: Address;
  tfpContact: TFPContact;
  quoteContact: string;
  adminFixedCost: number;
  nlWarehouse: string;
  ukWarehouse: string;
  rows: QuoteRow[];
}
