import sharp from 'sharp';
import { analyzeImage } from './claude';
import { FLOOR_PLAN_ANALYSIS_PROMPT, getCategoryFromTypology } from '@/config/floorPlanPrompt';

// Types
export interface FloorPlanItem {
  code: string;
  quantity: number;
  typology: string;
  autoCoded: boolean;
}

export interface FloorPlanSummary {
  totalUniqueCodes: number;
  totalItems: number;
  byCategory: Record<string, number>;
}

export interface FloorPlanAnalysisResult {
  items: FloorPlanItem[];
  summary: FloorPlanSummary;
  notes: string[];
  confidence: 'high' | 'medium' | 'low';
}

export interface TileInfo {
  tileBase64: string;
  position: { row: number; col: number };
  index: number;
}

export interface AnalysisProgress {
  currentTile: number;
  totalTiles: number;
  status: string;
}

export interface AnalyzeOptions {
  gridSize?: number; // e.g., 4 for 4x4 grid
  overlapPercent?: number; // e.g., 0.1 for 10% overlap
  deduplicationFactor?: number; // e.g., 0.92 to account for overlap counting
  onProgress?: (progress: AnalysisProgress) => void;
}

// Default options
const DEFAULT_OPTIONS: Required<Omit<AnalyzeOptions, 'onProgress'>> = {
  gridSize: 4,
  overlapPercent: 0.1,
  deduplicationFactor: 0.92,
};

/**
 * Split an image into tiles with overlap
 */
export async function splitIntoTiles(
  imageBase64: string,
  gridSize: number = 4,
  overlapPercent: number = 0.1
): Promise<TileInfo[]> {
  // Decode base64 to buffer
  const imageBuffer = Buffer.from(imageBase64, 'base64');

  // Get image metadata
  const metadata = await sharp(imageBuffer).metadata();
  const { width, height } = metadata;

  if (!width || !height) {
    throw new Error('Could not determine image dimensions');
  }

  console.log(`Image dimensions: ${width}x${height}`);

  // Calculate tile dimensions with overlap
  const baseTileWidth = Math.floor(width / gridSize);
  const baseTileHeight = Math.floor(height / gridSize);
  const overlapX = Math.floor(baseTileWidth * overlapPercent);
  const overlapY = Math.floor(baseTileHeight * overlapPercent);

  const tiles: TileInfo[] = [];
  let index = 0;

  for (let row = 0; row < gridSize; row++) {
    for (let col = 0; col < gridSize; col++) {
      // Calculate tile position with overlap
      const left = Math.max(0, col * baseTileWidth - (col > 0 ? overlapX : 0));
      const top = Math.max(0, row * baseTileHeight - (row > 0 ? overlapY : 0));

      // Calculate tile size (extend into overlap area)
      let tileWidth = baseTileWidth + (col < gridSize - 1 ? overlapX : 0) + (col > 0 ? overlapX : 0);
      let tileHeight = baseTileHeight + (row < gridSize - 1 ? overlapY : 0) + (row > 0 ? overlapY : 0);

      // Ensure we don't exceed image bounds
      tileWidth = Math.min(tileWidth, width - left);
      tileHeight = Math.min(tileHeight, height - top);

      // Extract tile
      const tileBuffer = await sharp(imageBuffer)
        .extract({
          left,
          top,
          width: tileWidth,
          height: tileHeight,
        })
        .png()
        .toBuffer();

      const tileBase64 = tileBuffer.toString('base64');

      tiles.push({
        tileBase64,
        position: { row, col },
        index,
      });

      index++;
    }
  }

  console.log(`Created ${tiles.length} tiles from image`);
  return tiles;
}

/**
 * Analyze a single tile with Claude Vision
 */
export async function analyzeTile(
  tileBase64: string,
  tileIndex: number,
  totalTiles: number
): Promise<FloorPlanAnalysisResult | null> {
  try {
    console.log(`Analyzing tile ${tileIndex + 1}/${totalTiles}...`);

    const response = await analyzeImage(tileBase64, 'image/png', FLOOR_PLAN_ANALYSIS_PROMPT);

    // Extract text content from response
    const textContent = response.content.find((c) => c.type === 'text');
    if (!textContent || textContent.type !== 'text') {
      console.error(`Tile ${tileIndex + 1}: No text response`);
      return null;
    }

    // Parse JSON response
    const jsonText = textContent.text.trim();

    // Try to extract JSON if wrapped in markdown code blocks
    let cleanJson = jsonText;
    if (jsonText.includes('```json')) {
      const match = jsonText.match(/```json\s*([\s\S]*?)\s*```/);
      if (match) {
        cleanJson = match[1];
      }
    } else if (jsonText.includes('```')) {
      const match = jsonText.match(/```\s*([\s\S]*?)\s*```/);
      if (match) {
        cleanJson = match[1];
      }
    }

    const result = JSON.parse(cleanJson) as FloorPlanAnalysisResult;
    console.log(`Tile ${tileIndex + 1}: Found ${result.items?.length || 0} items`);

    return result;
  } catch (error) {
    console.error(`Error analyzing tile ${tileIndex + 1}:`, error);
    return null;
  }
}

/**
 * Aggregate results from multiple tiles
 */
export function aggregateResults(
  tileResults: (FloorPlanAnalysisResult | null)[],
  deduplicationFactor: number = 0.92
): FloorPlanAnalysisResult {
  // Merge items by code
  const itemMap = new Map<string, FloorPlanItem>();
  const allNotes: string[] = [];
  let lowestConfidence: 'high' | 'medium' | 'low' = 'high';

  const confidenceOrder = { high: 3, medium: 2, low: 1 };

  for (const result of tileResults) {
    if (!result) continue;

    // Merge items
    for (const item of result.items || []) {
      const existing = itemMap.get(item.code);
      if (existing) {
        // Sum quantities (will apply deduplication later)
        existing.quantity += item.quantity;
        // Keep autoCoded as true if any tile marked it
        existing.autoCoded = existing.autoCoded || item.autoCoded;
      } else {
        itemMap.set(item.code, { ...item });
      }
    }

    // Collect notes
    if (result.notes) {
      allNotes.push(...result.notes);
    }

    // Track lowest confidence
    if (result.confidence && confidenceOrder[result.confidence] < confidenceOrder[lowestConfidence]) {
      lowestConfidence = result.confidence;
    }
  }

  // Apply deduplication factor to account for overlap
  const items = Array.from(itemMap.values()).map((item) => ({
    ...item,
    quantity: Math.round(item.quantity * deduplicationFactor),
  }));

  // Sort by quantity descending
  items.sort((a, b) => b.quantity - a.quantity);

  // Calculate summary
  const byCategory: Record<string, number> = {};
  let totalItems = 0;

  for (const item of items) {
    const category = getCategoryFromTypology(item.typology);
    byCategory[category] = (byCategory[category] || 0) + item.quantity;
    totalItems += item.quantity;
  }

  // Deduplicate notes
  const uniqueNotes = [...new Set(allNotes)];

  return {
    items,
    summary: {
      totalUniqueCodes: items.length,
      totalItems,
      byCategory,
    },
    notes: uniqueNotes,
    confidence: lowestConfidence,
  };
}

/**
 * Main function to analyze a floor plan
 */
export async function analyzeFloorPlan(
  imageBase64: string,
  options: AnalyzeOptions = {}
): Promise<FloorPlanAnalysisResult> {
  const { gridSize, overlapPercent, deduplicationFactor } = {
    ...DEFAULT_OPTIONS,
    ...options,
  };

  const { onProgress } = options;

  console.log('=== Starting Floor Plan Analysis ===');
  console.log(`Grid size: ${gridSize}x${gridSize}`);
  console.log(`Overlap: ${overlapPercent * 100}%`);
  console.log(`Deduplication factor: ${deduplicationFactor}`);

  // Split image into tiles
  onProgress?.({
    currentTile: 0,
    totalTiles: gridSize * gridSize,
    status: 'Splitting image into tiles...',
  });

  const tiles = await splitIntoTiles(imageBase64, gridSize, overlapPercent);
  const totalTiles = tiles.length;

  // Analyze each tile
  const tileResults: (FloorPlanAnalysisResult | null)[] = [];

  for (let i = 0; i < tiles.length; i++) {
    onProgress?.({
      currentTile: i + 1,
      totalTiles,
      status: `Analyzing section ${i + 1} of ${totalTiles}...`,
    });

    const result = await analyzeTile(tiles[i].tileBase64, i, totalTiles);
    tileResults.push(result);

    // Small delay between API calls to avoid rate limiting
    if (i < tiles.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }

  // Aggregate results
  onProgress?.({
    currentTile: totalTiles,
    totalTiles,
    status: 'Aggregating results...',
  });

  const finalResult = aggregateResults(tileResults, deduplicationFactor);

  console.log('=== Analysis Complete ===');
  console.log(`Total unique codes: ${finalResult.summary.totalUniqueCodes}`);
  console.log(`Total items: ${finalResult.summary.totalItems}`);
  console.log(`Confidence: ${finalResult.confidence}`);

  return finalResult;
}

/**
 * Analyze a floor plan without tiling (for smaller images)
 */
export async function analyzeFloorPlanSimple(
  imageBase64: string,
  mediaType: string = 'image/png'
): Promise<FloorPlanAnalysisResult> {
  console.log('=== Starting Simple Floor Plan Analysis ===');

  const response = await analyzeImage(imageBase64, mediaType, FLOOR_PLAN_ANALYSIS_PROMPT);

  // Extract text content
  const textContent = response.content.find((c) => c.type === 'text');
  if (!textContent || textContent.type !== 'text') {
    throw new Error('No text response from Claude');
  }

  // Parse JSON
  let cleanJson = textContent.text.trim();
  if (cleanJson.includes('```json')) {
    const match = cleanJson.match(/```json\s*([\s\S]*?)\s*```/);
    if (match) cleanJson = match[1];
  } else if (cleanJson.includes('```')) {
    const match = cleanJson.match(/```\s*([\s\S]*?)\s*```/);
    if (match) cleanJson = match[1];
  }

  const result = JSON.parse(cleanJson) as FloorPlanAnalysisResult;

  console.log('=== Simple Analysis Complete ===');
  console.log(`Total unique codes: ${result.summary?.totalUniqueCodes || result.items?.length || 0}`);
  console.log(`Total items: ${result.summary?.totalItems || 0}`);

  return result;
}
