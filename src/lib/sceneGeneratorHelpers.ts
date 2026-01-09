import type { QuoteRow, LineItemRow, SubheadingRow } from '@/types/quote';

// Scene style options
export const SCENE_STYLES = [
  { value: 'modern-office', label: 'Modern Office' },
  { value: 'contemporary', label: 'Contemporary' },
  { value: 'residential-living', label: 'Residential Living' },
  { value: 'residential-luxury', label: 'Luxury Residential' },
  { value: 'industrial', label: 'Industrial' },
  { value: 'scandinavian', label: 'Scandinavian' },
  { value: 'minimalist', label: 'Minimalist' },
  { value: 'traditional', label: 'Traditional' },
  { value: 'biophilic', label: 'Biophilic' },
] as const;

export type SceneStyle = typeof SCENE_STYLES[number]['value'];

/**
 * Get all line items under a subheading until the next heading/subheading
 */
export function getProductsUnderSubheading(
  rows: QuoteRow[],
  subheadingId: string
): LineItemRow[] {
  const subheadingIndex = rows.findIndex(row => row.id === subheadingId);
  if (subheadingIndex === -1) return [];

  const products: LineItemRow[] = [];

  for (let i = subheadingIndex + 1; i < rows.length; i++) {
    const row = rows[i];
    // Stop at next heading or subheading
    if (row.type === 'heading' || row.type === 'subheading') {
      break;
    }
    if (row.type === 'lineItem') {
      products.push(row);
    }
  }

  return products;
}

/**
 * Convert a URL to base64
 */
export async function urlToBase64(url: string): Promise<string | null> {
  if (!url) return null;

  // Skip if already base64
  if (url.startsWith('data:')) {
    return url.split(',')[1] || null;
  }

  // Skip non-HTTP URLs
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    return null;
  }

  try {
    const response = await fetch(url);
    if (!response.ok) return null;

    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    return buffer.toString('base64');
  } catch (error) {
    console.error('Failed to convert URL to base64:', url, error);
    return null;
  }
}

/**
 * Convert a File to base64
 */
export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // Remove data URL prefix to get just the base64
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Prepare products for scene generation by converting images to base64
 */
export async function prepareProductsForGeneration(
  products: LineItemRow[]
): Promise<Array<{
  id: string;
  description: string;
  productImageBase64: string | null;
  fabricImageBase64: string | null;
}>> {
  return Promise.all(
    products.map(async (product) => ({
      id: product.id,
      description: product.productName || '',
      productImageBase64: product.image
        ? await urlToBase64(product.image)
        : null,
      fabricImageBase64: product.fabricImage
        ? await urlToBase64(product.fabricImage)
        : null,
    }))
  );
}

/**
 * Build the prompt for Nano Banana Pro
 */
export function buildScenePrompt(
  products: Array<{ description: string }>,
  style: string,
  includeFabrics: boolean
): string {
  const productList = products
    .map((p, i) => `${i + 1}. ${p.description}`)
    .join('\n');

  const styleLabel = SCENE_STYLES.find(s => s.value === style)?.label || style;

  return `Generate a photorealistic interior design render of a ${styleLabel} space.

Context: I'm providing a floor plan layout showing the spatial arrangement, along with images of the actual furniture products to be placed in this space.

Products to include:
${productList}

Requirements:
- Place each furniture piece according to the floor plan layout shown in the first image
- Use the exact products shown in the reference images
- Match the materials, colors and finishes from the product images
${includeFabrics ? '- Apply the fabric/finish swatches shown to the corresponding products' : ''}
- Professional interior photography lighting
- Photorealistic quality suitable for client presentation
- High resolution (4K)
- Warm, inviting atmosphere appropriate for ${styleLabel}
- Show the space from a natural viewing angle that best showcases the furniture arrangement`;
}

// Types for scene generation
export interface GenerateSceneRequest {
  contextImageBase64: string;
  products: Array<{
    id: string;
    description: string;
    productImageBase64: string | null;
    fabricImageBase64: string | null;
  }>;
  style: string;
  includeFabrics: boolean;
  quoteId: string;
  subheadingId: string;
}

export interface GenerateSceneResponse {
  success: boolean;
  imageUrl?: string;
  sceneId?: string;
  textResponse?: string;
  error?: string;
}
