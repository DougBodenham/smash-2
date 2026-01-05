export interface LineItem {
  id: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  image?: string; // Base64 data URL for product image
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
