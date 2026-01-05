export interface LineItem {
  id: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  image?: string; // Base64 data URL for product image
  // Internal pricing fields (not shown on PDF)
  listPrice: number;      // Manufacturer's list price
  discount: number;       // Trade discount percentage
  margin: number;         // TFP margin percentage
}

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
  clientName: string;
  projectName: string;
  quoteDate: string;
  invoiceAddress: Address;
  deliveryAddress: Address;
  tfpContact: TFPContact;
  lineItems: LineItem[];
}
