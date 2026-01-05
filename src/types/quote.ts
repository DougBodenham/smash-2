export interface LineItem {
  id: string;
  productName: string;
  quantity: number;
  unitPrice: number;
}

export interface QuoteData {
  referenceNumber: string;
  clientName: string;
  projectName: string;
  quoteDate: string;
  lineItems: LineItem[];
}
