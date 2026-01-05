export interface LineItem {
  id: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  image?: string; // Base64 data URL for product image
}

export interface QuoteData {
  referenceNumber: string;
  clientName: string;
  projectName: string;
  quoteDate: string;
  lineItems: LineItem[];
}
