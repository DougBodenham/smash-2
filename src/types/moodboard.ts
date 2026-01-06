// Moodboard Types

export type MoodboardItemType = 'image' | 'note' | 'color' | 'link' | 'header';

export type NoteColor = 'yellow' | 'pink' | 'blue' | 'green' | 'white';

export type BoardBackground = 'cork' | 'white' | 'dark' | 'grid';

export type ViewMode = 'grid' | 'freeform';

export interface Position {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface MoodboardItemBase {
  id: string;
  type: MoodboardItemType;
  position: Position; // For freeform view
  size?: Size; // Optional custom size
  rotation?: number; // Degrees, for organic feel
  zIndex?: number;
  tags?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ImageItem extends MoodboardItemBase {
  type: 'image';
  src: string; // URL or base64
  caption?: string;
  sourceUrl?: string;
  aspectRatio?: number;
}

export interface NoteItem extends MoodboardItemBase {
  type: 'note';
  content: string;
  noteColor: NoteColor;
}

export interface ColorItem extends MoodboardItemBase {
  type: 'color';
  hex: string;
  name?: string;
  rgb?: { r: number; g: number; b: number };
}

export interface LinkItem extends MoodboardItemBase {
  type: 'link';
  url: string;
  title?: string;
  description?: string;
  thumbnail?: string;
}

export interface HeaderItem extends MoodboardItemBase {
  type: 'header';
  text: string;
  fontSize?: 'small' | 'medium' | 'large';
}

export type MoodboardItem = ImageItem | NoteItem | ColorItem | LinkItem | HeaderItem;

export interface MoodboardBoard {
  id: string;
  name: string;
  background: BoardBackground;
  items: MoodboardItem[];
  viewMode: ViewMode;
  canvasPosition?: Position; // Pan position for freeform
  canvasZoom?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectMoodboard {
  projectId: string;
  boards: MoodboardBoard[];
  activeBoard: string; // board id
}

// Helper functions
export function createImageItem(
  src: string,
  position: Position,
  options?: Partial<Omit<ImageItem, 'id' | 'type' | 'src' | 'position' | 'createdAt' | 'updatedAt'>>
): ImageItem {
  const now = new Date().toISOString();
  return {
    id: `img-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    type: 'image',
    src,
    position,
    rotation: options?.rotation ?? (Math.random() - 0.5) * 6, // ±3 degrees
    createdAt: now,
    updatedAt: now,
    ...options,
  };
}

export function createNoteItem(
  content: string,
  position: Position,
  noteColor: NoteColor = 'yellow',
  options?: Partial<Omit<NoteItem, 'id' | 'type' | 'content' | 'position' | 'noteColor' | 'createdAt' | 'updatedAt'>>
): NoteItem {
  const now = new Date().toISOString();
  return {
    id: `note-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    type: 'note',
    content,
    noteColor,
    position,
    rotation: options?.rotation ?? (Math.random() - 0.5) * 6,
    createdAt: now,
    updatedAt: now,
    ...options,
  };
}

export function createColorItem(
  hex: string,
  position: Position,
  options?: Partial<Omit<ColorItem, 'id' | 'type' | 'hex' | 'position' | 'createdAt' | 'updatedAt'>>
): ColorItem {
  const now = new Date().toISOString();
  return {
    id: `color-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    type: 'color',
    hex,
    position,
    rgb: hexToRgb(hex),
    createdAt: now,
    updatedAt: now,
    ...options,
  };
}

export function createLinkItem(
  url: string,
  position: Position,
  options?: Partial<Omit<LinkItem, 'id' | 'type' | 'url' | 'position' | 'createdAt' | 'updatedAt'>>
): LinkItem {
  const now = new Date().toISOString();
  return {
    id: `link-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    type: 'link',
    url,
    position,
    rotation: options?.rotation ?? (Math.random() - 0.5) * 4,
    createdAt: now,
    updatedAt: now,
    ...options,
  };
}

export function createHeaderItem(
  text: string,
  position: Position,
  options?: Partial<Omit<HeaderItem, 'id' | 'type' | 'text' | 'position' | 'createdAt' | 'updatedAt'>>
): HeaderItem {
  const now = new Date().toISOString();
  return {
    id: `header-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    type: 'header',
    text,
    position,
    fontSize: options?.fontSize ?? 'large',
    createdAt: now,
    updatedAt: now,
    ...options,
  };
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } | undefined {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16),
      }
    : undefined;
}

export function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('');
}

// Note colors config
export const NOTE_COLORS: Record<NoteColor, { bg: string; border: string }> = {
  yellow: { bg: '#fef3c7', border: '#fcd34d' },
  pink: { bg: '#fce7f3', border: '#f9a8d4' },
  blue: { bg: '#dbeafe', border: '#93c5fd' },
  green: { bg: '#dcfce7', border: '#86efac' },
  white: { bg: '#ffffff', border: '#e5e7eb' },
};

// Background configs
export const BOARD_BACKGROUNDS: Record<BoardBackground, { css: string; label: string }> = {
  cork: {
    css: 'bg-amber-100 bg-[url("data:image/svg+xml,%3Csvg width=\'60\' height=\'60\' viewBox=\'0 0 60 60\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cg fill=\'none\' fill-rule=\'evenodd\'%3E%3Cg fill=\'%23d97706\' fill-opacity=\'0.1\'%3E%3Cpath d=\'M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z\'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")]',
    label: 'Cork Board',
  },
  white: {
    css: 'bg-white',
    label: 'Clean White',
  },
  dark: {
    css: 'bg-gray-900',
    label: 'Dark',
  },
  grid: {
    css: 'bg-white bg-[linear-gradient(to_right,#f0f0f0_1px,transparent_1px),linear-gradient(to_bottom,#f0f0f0_1px,transparent_1px)] bg-[size:20px_20px]',
    label: 'Grid Paper',
  },
};
