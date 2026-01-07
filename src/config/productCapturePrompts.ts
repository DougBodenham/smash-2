/**
 * AI Prompts for Product Capture and Quote Extraction
 * Used with Claude Vision API to extract product data from screenshots and PDFs
 */

export const PRODUCT_CAPTURE_PROMPT = `You are analyzing a product screenshot from a furniture manufacturer's website or catalog.

Extract the following information for each product visible:

1. **product_code** - The manufacturer's product code/SKU (e.g., "HM-AE-123", "STLTH-OFC-BLK")
2. **description** - Product name and key details (e.g., "Aeron Chair - Size B, Graphite Frame, Adjustable Arms")
3. **quantity** - Default to 1 unless explicitly shown
4. **list_price** - The retail/list price shown (number only, no currency symbols)
5. **discount_percent** - Any discount percentage shown (default to 0 if not visible)
6. **currency** - The currency of the price (GBP, EUR, USD, etc.)
7. **vendor_name** - The manufacturer/supplier name if identifiable
8. **fabric_code** - Fabric/finish code if shown (optional)
9. **dimensions** - Product dimensions if shown (optional)
10. **lead_time** - Delivery lead time if shown (optional)

Return the data as a JSON array of objects. If multiple products are visible, extract all of them.

Example output:
{
  "products": [
    {
      "product_code": "AER-B-GRA",
      "description": "Aeron Chair - Size B, Graphite Frame, PostureFit SL, Adjustable Arms",
      "quantity": 1,
      "list_price": 1395.00,
      "discount_percent": 0,
      "currency": "GBP",
      "vendor_name": "Herman Miller",
      "fabric_code": "4M01",
      "dimensions": "W685 x D660 x H970-1090mm",
      "lead_time": "4-6 weeks"
    }
  ],
  "confidence": "high",
  "notes": "Any additional observations or uncertainties"
}

If you cannot extract certain fields, omit them from the response rather than guessing.
Be precise with product codes - they are critical for ordering.`;

export const SUPPLIER_QUOTE_PROMPT = `You are analyzing a supplier quote document (PDF or image) from a furniture manufacturer or dealer.

Extract ALL line items from the quote with the following information for each:

1. **product_code** - The manufacturer's product code/SKU
2. **description** - Full product description including finish/fabric if specified
3. **quantity** - Number of units quoted
4. **list_price** - Unit list/retail price (number only)
5. **discount_percent** - Discount percentage applied to this line (if shown)
6. **net_price** - Net unit price after discount (if shown)
7. **line_total** - Total line amount (quantity x net price)
8. **fabric_code** - Fabric/finish code if specified (optional)
9. **lead_time** - Delivery lead time for this item (optional)

Also extract quote-level information:
- **quote_reference** - The supplier's quote number/reference
- **quote_date** - Date of the quote
- **valid_until** - Quote validity date
- **vendor_name** - The supplier/manufacturer name
- **currency** - Quote currency (GBP, EUR, USD, etc.)
- **subtotal** - Sum of all line totals
- **vat_amount** - VAT/tax amount if shown
- **total** - Grand total
- **delivery_cost** - Delivery/shipping cost if separate
- **payment_terms** - Payment terms if specified
- **contact_name** - Supplier contact name
- **contact_email** - Supplier contact email

Return the data as JSON:

{
  "quote_info": {
    "quote_reference": "Q-2024-1234",
    "quote_date": "2024-01-15",
    "valid_until": "2024-02-15",
    "vendor_name": "Herman Miller",
    "currency": "GBP",
    "subtotal": 12500.00,
    "vat_amount": 2500.00,
    "total": 15000.00,
    "delivery_cost": 350.00,
    "payment_terms": "30 days net",
    "contact_name": "John Smith",
    "contact_email": "john.smith@hermanmiller.com"
  },
  "line_items": [
    {
      "product_code": "AER-B-GRA",
      "description": "Aeron Chair - Size B, Graphite, PostureFit SL",
      "quantity": 10,
      "list_price": 1395.00,
      "discount_percent": 45,
      "net_price": 767.25,
      "line_total": 7672.50,
      "fabric_code": "4M01",
      "lead_time": "4-6 weeks"
    }
  ],
  "confidence": "high",
  "notes": "Any additional observations, missing data, or uncertainties"
}

Important:
- Extract ALL line items, not just a sample
- Be precise with product codes and prices
- If quantities or prices are unclear, note this in the "notes" field
- Distinguish between list price, discount, and net price carefully
- If the document has multiple pages, extract data from ALL visible content`;

export const MULTI_PAGE_CONTINUATION_PROMPT = `Continue extracting line items from this page of the supplier quote.
Maintain the same format as before. This is a continuation of the previous extraction.

Return only the additional line items found on this page:

{
  "line_items": [
    {
      "product_code": "...",
      "description": "...",
      "quantity": ...,
      ...
    }
  ],
  "page_number": 2,
  "is_last_page": false,
  "notes": "Any observations about this page"
}`;

export interface ExtractedProduct {
  product_code: string;
  description: string;
  quantity: number;
  list_price: number;
  discount_percent: number;
  currency?: string;
  vendor_name?: string;
  fabric_code?: string;
  dimensions?: string;
  lead_time?: string;
  net_price?: number;
  line_total?: number;
}

export interface ProductCaptureResult {
  products: ExtractedProduct[];
  confidence: 'high' | 'medium' | 'low';
  notes?: string;
}

export interface QuoteInfo {
  quote_reference?: string;
  quote_date?: string;
  valid_until?: string;
  vendor_name?: string;
  currency?: string;
  subtotal?: number;
  vat_amount?: number;
  total?: number;
  delivery_cost?: number;
  payment_terms?: string;
  contact_name?: string;
  contact_email?: string;
}

export interface SupplierQuoteResult {
  quote_info: QuoteInfo;
  line_items: ExtractedProduct[];
  confidence: 'high' | 'medium' | 'low';
  notes?: string;
}

/**
 * Validate and clean extracted product data
 */
export function validateExtractedProducts(data: ProductCaptureResult): ExtractedProduct[] {
  return data.products.filter(product => {
    // Must have at least product_code or description
    if (!product.product_code && !product.description) {
      return false;
    }
    // Clean up quantity
    if (typeof product.quantity !== 'number' || product.quantity < 1) {
      product.quantity = 1;
    }
    // Clean up prices
    if (typeof product.list_price !== 'number') {
      product.list_price = 0;
    }
    if (typeof product.discount_percent !== 'number') {
      product.discount_percent = 0;
    }
    return true;
  });
}

/**
 * Calculate net price from list price and discount
 */
export function calculateNetPrice(listPrice: number, discountPercent: number): number {
  return listPrice * (1 - discountPercent / 100);
}

/**
 * Format description in TFP standard format
 * Pattern: "Product Name | Code | Finish/Fabric"
 */
export function formatProductDescription(product: ExtractedProduct): string {
  const parts: string[] = [];

  if (product.description) {
    parts.push(product.description);
  }

  if (product.product_code && !product.description?.includes(product.product_code)) {
    parts.push(product.product_code);
  }

  if (product.fabric_code) {
    parts.push(`Finish: ${product.fabric_code}`);
  }

  return parts.join(' | ');
}
