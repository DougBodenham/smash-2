/**
 * Vendor Matching Utilities
 * Matches AI-extracted vendor names to TFP supplier database
 */

import { SUPPLIERS, getVendorDisplayName, getVendorNetSuiteId } from '@/config/suppliers';

export interface MatchedVendor {
  original: string;
  matched: string | null;
  netsuiteId: string | null;
  confidence: 'exact' | 'high' | 'medium' | 'low' | 'none';
  displayName: string | null;
}

// Common aliases/abbreviations for vendor names
const VENDOR_ALIASES: Record<string, string[]> = {
  'Herman Miller': ['HM', 'H Miller', 'HermanMiller', 'Herman-Miller'],
  'Steelcase': ['SC', 'Steel Case'],
  'Knoll International Ltd': ['Knoll', 'Knoll Inc', 'Knoll International'],
  'Vitra Ltd': ['Vitra', 'Vitra AG'],
  'Humanscale UK Limited': ['Humanscale', 'Human Scale'],
  'HAY ApS': ['HAY', 'Hay Design'],
  'Muuto A/S': ['Muuto'],
  'NaughtOne Ltd': ['NaughtOne', 'Naughty One', 'Naught One'],
  'Boss Design Ltd': ['Boss Design', 'Boss'],
  'Orangebox Ltd': ['Orangebox', 'Orange Box'],
  'Senator / Senator International': ['Senator', 'Senator International'],
  'USM Modular Furniture': ['USM', 'USM Haller'],
  'Bisley Office Furniture R/A F.C. Brown Ltd': ['Bisley', 'Bisley Office'],
  'Gubi A/S': ['Gubi', 'GUBI'],
  'Fredericia Furniture A/S': ['Fredericia', 'Fredericia Furniture'],
  '&Tradition A/S': ['&Tradition', 'And Tradition', 'AndTradition'],
  'Brunner UK LTD': ['Brunner', 'Brunner UK'],
  'Hitch Mylius Limited': ['Hitch Mylius', 'HM (Hitch Mylius)'],
  'Modus Furniture Ltd': ['Modus', 'Modus Furniture'],
  'Andreu World S.A': ['Andreu World', 'Andreu'],
  'Bene Plc': ['Bene'],
  'Workstories Ltd': ['Workstories', 'Work Stories'],
  'Wellworking Ltd': ['Wellworking', 'Well Working'],
  'Icons of Denmark Ltd': ['Icons of Denmark', 'Icons'],
};

/**
 * Normalize a string for comparison (lowercase, remove special chars, trim)
 */
function normalizeString(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Calculate Levenshtein distance between two strings
 */
function levenshteinDistance(a: string, b: string): number {
  const matrix: number[][] = [];

  for (let i = 0; i <= b.length; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= a.length; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }

  return matrix[b.length][a.length];
}

/**
 * Calculate similarity score (0-1) between two strings
 */
function similarityScore(a: string, b: string): number {
  const normalizedA = normalizeString(a);
  const normalizedB = normalizeString(b);

  if (normalizedA === normalizedB) return 1;
  if (normalizedA.length === 0 || normalizedB.length === 0) return 0;

  // Check if one contains the other
  if (normalizedA.includes(normalizedB) || normalizedB.includes(normalizedA)) {
    const shorter = Math.min(normalizedA.length, normalizedB.length);
    const longer = Math.max(normalizedA.length, normalizedB.length);
    return shorter / longer;
  }

  const distance = levenshteinDistance(normalizedA, normalizedB);
  const maxLength = Math.max(normalizedA.length, normalizedB.length);
  return 1 - distance / maxLength;
}

/**
 * Match a vendor name from AI extraction to TFP supplier database
 */
export function matchVendor(extractedName: string): MatchedVendor {
  if (!extractedName || extractedName.trim() === '') {
    return {
      original: extractedName,
      matched: null,
      netsuiteId: null,
      confidence: 'none',
      displayName: null,
    };
  }

  const normalizedInput = normalizeString(extractedName);
  let bestMatch: string | null = null;
  let bestScore = 0;
  let bestConfidence: MatchedVendor['confidence'] = 'none';

  // Check each supplier
  for (const supplier of SUPPLIERS) {
    const displayName = getVendorDisplayName(supplier);
    const normalizedSupplier = normalizeString(displayName);

    // Exact match
    if (normalizedInput === normalizedSupplier) {
      return {
        original: extractedName,
        matched: supplier,
        netsuiteId: getVendorNetSuiteId(supplier),
        confidence: 'exact',
        displayName,
      };
    }

    // Check aliases
    const aliasKey = Object.keys(VENDOR_ALIASES).find(
      (key) => normalizeString(key) === normalizedSupplier
    );
    if (aliasKey) {
      for (const alias of VENDOR_ALIASES[aliasKey]) {
        if (normalizeString(alias) === normalizedInput) {
          return {
            original: extractedName,
            matched: supplier,
            netsuiteId: getVendorNetSuiteId(supplier),
            confidence: 'exact',
            displayName,
          };
        }
      }
    }

    // Similarity scoring
    const score = similarityScore(extractedName, displayName);
    if (score > bestScore) {
      bestScore = score;
      bestMatch = supplier;
    }
  }

  // Determine confidence based on score
  if (bestScore >= 0.9) {
    bestConfidence = 'high';
  } else if (bestScore >= 0.7) {
    bestConfidence = 'medium';
  } else if (bestScore >= 0.5) {
    bestConfidence = 'low';
  } else {
    bestConfidence = 'none';
    bestMatch = null;
  }

  return {
    original: extractedName,
    matched: bestMatch,
    netsuiteId: bestMatch ? getVendorNetSuiteId(bestMatch) : null,
    confidence: bestConfidence,
    displayName: bestMatch ? getVendorDisplayName(bestMatch) : null,
  };
}

/**
 * Match multiple vendor names and return suggestions
 */
export function matchVendors(extractedNames: string[]): MatchedVendor[] {
  return extractedNames.map(matchVendor);
}

/**
 * Get all supplier options for dropdown (sorted alphabetically by display name)
 */
export function getAllSupplierOptions(): Array<{ value: string; label: string; netsuiteId: string | null }> {
  return SUPPLIERS.map((supplier) => ({
    value: supplier,
    label: getVendorDisplayName(supplier),
    netsuiteId: getVendorNetSuiteId(supplier),
  })).sort((a, b) => a.label.localeCompare(b.label));
}

/**
 * Format product description in TFP standard format
 * Pattern: "Product Name | Finish/Fabric Code"
 */
export function formatProductDescription(
  name: string,
  fabricCode?: string,
  dimensions?: string
): string {
  const parts: string[] = [name];

  if (fabricCode) {
    parts.push(`Finish: ${fabricCode}`);
  }

  if (dimensions) {
    parts.push(`Dims: ${dimensions}`);
  }

  return parts.join(' | ');
}

/**
 * Clean and standardize product code
 */
export function cleanProductCode(code: string): string {
  if (!code) return '';

  // Remove common prefixes/suffixes that aren't part of the actual code
  return code
    .trim()
    .replace(/^(SKU|CODE|REF|ITEM)[:\s-]*/i, '')
    .replace(/\s+/g, '-')
    .toUpperCase();
}

/**
 * Calculate net price from list price and discount
 */
export function calculateNetPrice(listPrice: number, discountPercent: number): number {
  return Math.round(listPrice * (1 - discountPercent / 100) * 100) / 100;
}

/**
 * Calculate margin percent from net cost and selling price
 */
export function calculateMarginPercent(netCost: number, sellingPrice: number): number {
  if (sellingPrice === 0) return 0;
  return Math.round(((sellingPrice - netCost) / sellingPrice) * 10000) / 100;
}
