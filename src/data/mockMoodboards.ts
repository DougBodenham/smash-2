// Mock Moodboard Data

import {
  ProjectMoodboard,
  MoodboardBoard,
  ImageItem,
  NoteItem,
  ColorItem,
  HeaderItem,
} from '@/types/moodboard';

// Helper to create consistent mock data
const now = new Date().toISOString();

// Project 001 - Barclays HQ - Full moodboard demo
const barclaysReceptionBoard: MoodboardBoard = {
  id: 'board-reception',
  name: 'Reception & Welcome',
  background: 'cork',
  viewMode: 'grid',
  createdAt: now,
  updatedAt: now,
  items: [
    // Header
    {
      id: 'header-desk-options',
      type: 'header',
      text: 'Desk Options',
      position: { x: 20, y: 20 },
      fontSize: 'large',
      createdAt: now,
      updatedAt: now,
    } as HeaderItem,
    // Reception desk images
    {
      id: 'img-reception-1',
      type: 'image',
      src: 'https://picsum.photos/seed/reception1/400/300',
      caption: 'Modern curved reception desk',
      position: { x: 20, y: 80 },
      rotation: -2,
      tags: ['reception', 'modern'],
      sourceUrl: 'https://example.com/furniture',
      createdAt: now,
      updatedAt: now,
    } as ImageItem,
    {
      id: 'img-reception-2',
      type: 'image',
      src: 'https://picsum.photos/seed/reception2/350/400',
      caption: 'Walnut reception with brass details',
      position: { x: 440, y: 80 },
      rotation: 1.5,
      tags: ['reception', 'premium'],
      createdAt: now,
      updatedAt: now,
    } as ImageItem,
    {
      id: 'img-reception-3',
      type: 'image',
      src: 'https://picsum.photos/seed/reception3/380/280',
      caption: 'Minimalist white reception',
      position: { x: 20, y: 400 },
      rotation: 2,
      tags: ['reception', 'minimal'],
      createdAt: now,
      updatedAt: now,
    } as ImageItem,
    {
      id: 'img-reception-4',
      type: 'image',
      src: 'https://picsum.photos/seed/lobby1/400/350',
      caption: 'Welcome area with greenery',
      position: { x: 420, y: 400 },
      rotation: -1,
      tags: ['lobby', 'biophilic'],
      createdAt: now,
      updatedAt: now,
    } as ImageItem,
    {
      id: 'img-reception-5',
      type: 'image',
      src: 'https://picsum.photos/seed/lobby2/360/300',
      caption: 'Statement lighting fixture',
      position: { x: 220, y: 700 },
      rotation: 0.5,
      tags: ['lighting', 'feature'],
      createdAt: now,
      updatedAt: now,
    } as ImageItem,
    // Color swatches
    {
      id: 'color-tfp-green',
      type: 'color',
      hex: '#285742',
      name: 'TFP Green',
      position: { x: 840, y: 80 },
      rgb: { r: 40, g: 87, b: 66 },
      createdAt: now,
      updatedAt: now,
    } as ColorItem,
    {
      id: 'color-warm-oak',
      type: 'color',
      hex: '#c4a77d',
      name: 'Warm Oak',
      position: { x: 840, y: 180 },
      rgb: { r: 196, g: 167, b: 125 },
      createdAt: now,
      updatedAt: now,
    } as ColorItem,
    // Sticky note
    {
      id: 'note-impression',
      type: 'note',
      content: 'Client wants impressive first impression - budget allows for premium materials',
      noteColor: 'yellow',
      position: { x: 840, y: 300 },
      rotation: 3,
      size: { width: 200, height: 150 },
      createdAt: now,
      updatedAt: now,
    } as NoteItem,
  ],
};

const barclaysSeatingBoard: MoodboardBoard = {
  id: 'board-seating',
  name: 'Seating',
  background: 'white',
  viewMode: 'grid',
  createdAt: now,
  updatedAt: now,
  items: [
    // Chair images
    {
      id: 'img-chair-1',
      type: 'image',
      src: 'https://picsum.photos/seed/chair1/300/350',
      caption: 'Herman Miller Aeron',
      position: { x: 20, y: 20 },
      rotation: -1,
      tags: ['task chair', 'ergonomic'],
      createdAt: now,
      updatedAt: now,
    } as ImageItem,
    {
      id: 'img-chair-2',
      type: 'image',
      src: 'https://picsum.photos/seed/chair2/320/380',
      caption: 'Steelcase Gesture',
      position: { x: 340, y: 20 },
      rotation: 2,
      tags: ['task chair', 'ergonomic'],
      createdAt: now,
      updatedAt: now,
    } as ImageItem,
    {
      id: 'img-chair-3',
      type: 'image',
      src: 'https://picsum.photos/seed/chair3/350/300',
      caption: 'Vitra Softshell',
      position: { x: 680, y: 20 },
      rotation: -0.5,
      tags: ['meeting chair'],
      createdAt: now,
      updatedAt: now,
    } as ImageItem,
    {
      id: 'img-sofa-1',
      type: 'image',
      src: 'https://picsum.photos/seed/sofa1/400/280',
      caption: 'Breakout sofa - modular',
      position: { x: 20, y: 400 },
      rotation: 1,
      tags: ['sofa', 'breakout'],
      createdAt: now,
      updatedAt: now,
    } as ImageItem,
    {
      id: 'img-sofa-2',
      type: 'image',
      src: 'https://picsum.photos/seed/sofa2/380/260',
      caption: 'Reception seating',
      position: { x: 440, y: 400 },
      rotation: -1.5,
      tags: ['sofa', 'reception'],
      createdAt: now,
      updatedAt: now,
    } as ImageItem,
    {
      id: 'img-lounge-1',
      type: 'image',
      src: 'https://picsum.photos/seed/lounge1/340/300',
      caption: 'Lounge chairs for informal meetings',
      position: { x: 20, y: 700 },
      rotation: 0.5,
      tags: ['lounge', 'informal'],
      createdAt: now,
      updatedAt: now,
    } as ImageItem,
    {
      id: 'img-bench-1',
      type: 'image',
      src: 'https://picsum.photos/seed/bench1/360/280',
      caption: 'Bench seating for cafe',
      position: { x: 380, y: 700 },
      rotation: -2,
      tags: ['bench', 'cafe'],
      createdAt: now,
      updatedAt: now,
    } as ImageItem,
    {
      id: 'img-stool-1',
      type: 'image',
      src: 'https://picsum.photos/seed/stool1/280/340',
      caption: 'High stools for collaboration',
      position: { x: 760, y: 700 },
      rotation: 1.5,
      tags: ['stool', 'collaboration'],
      createdAt: now,
      updatedAt: now,
    } as ImageItem,
    // Sticky note
    {
      id: 'note-sustainable',
      type: 'note',
      content: 'Must have sustainable credentials - check certifications before presenting to client',
      noteColor: 'green',
      position: { x: 840, y: 200 },
      rotation: -2,
      size: { width: 200, height: 120 },
      createdAt: now,
      updatedAt: now,
    } as NoteItem,
  ],
};

const barclaysColorBoard: MoodboardBoard = {
  id: 'board-colors',
  name: 'Color Palette',
  background: 'dark',
  viewMode: 'grid',
  createdAt: now,
  updatedAt: now,
  items: [
    // Header
    {
      id: 'header-palette',
      type: 'header',
      text: 'Primary Palette',
      position: { x: 20, y: 20 },
      fontSize: 'large',
      createdAt: now,
      updatedAt: now,
    } as HeaderItem,
    // Color swatches - primary palette
    {
      id: 'color-1',
      type: 'color',
      hex: '#00aeef',
      name: 'Barclays Blue',
      position: { x: 20, y: 80 },
      rgb: { r: 0, g: 174, b: 239 },
      createdAt: now,
      updatedAt: now,
    } as ColorItem,
    {
      id: 'color-2',
      type: 'color',
      hex: '#012169',
      name: 'Barclays Navy',
      position: { x: 140, y: 80 },
      rgb: { r: 1, g: 33, b: 105 },
      createdAt: now,
      updatedAt: now,
    } as ColorItem,
    {
      id: 'color-3',
      type: 'color',
      hex: '#ffffff',
      name: 'White',
      position: { x: 260, y: 80 },
      rgb: { r: 255, g: 255, b: 255 },
      createdAt: now,
      updatedAt: now,
    } as ColorItem,
    {
      id: 'color-4',
      type: 'color',
      hex: '#333333',
      name: 'Charcoal',
      position: { x: 380, y: 80 },
      rgb: { r: 51, g: 51, b: 51 },
      createdAt: now,
      updatedAt: now,
    } as ColorItem,
    {
      id: 'color-5',
      type: 'color',
      hex: '#f5f5f5',
      name: 'Light Gray',
      position: { x: 500, y: 80 },
      rgb: { r: 245, g: 245, b: 245 },
      createdAt: now,
      updatedAt: now,
    } as ColorItem,
    // Accent colors
    {
      id: 'color-accent-1',
      type: 'color',
      hex: '#00b140',
      name: 'Accent Green',
      position: { x: 20, y: 220 },
      rgb: { r: 0, g: 177, b: 64 },
      createdAt: now,
      updatedAt: now,
    } as ColorItem,
    {
      id: 'color-accent-2',
      type: 'color',
      hex: '#ff6600',
      name: 'Accent Orange',
      position: { x: 140, y: 220 },
      rgb: { r: 255, g: 102, b: 0 },
      createdAt: now,
      updatedAt: now,
    } as ColorItem,
    // Note about brand
    {
      id: 'note-brand',
      type: 'note',
      content: 'Drawn from client brand guidelines - Blue must be exact Pantone match',
      noteColor: 'blue',
      position: { x: 20, y: 350 },
      rotation: 1,
      size: { width: 240, height: 100 },
      createdAt: now,
      updatedAt: now,
    } as NoteItem,
  ],
};

// Empty board template for new projects
const emptyBoard: MoodboardBoard = {
  id: 'board-general',
  name: 'General Inspiration',
  background: 'white',
  viewMode: 'grid',
  items: [],
  createdAt: now,
  updatedAt: now,
};

// Mock moodboards by project
export const mockMoodboards: Record<string, ProjectMoodboard> = {
  'proj-001': {
    projectId: 'proj-001',
    boards: [barclaysReceptionBoard, barclaysSeatingBoard, barclaysColorBoard],
    activeBoard: 'board-reception',
  },
  'proj-002': {
    projectId: 'proj-002',
    boards: [
      {
        ...emptyBoard,
        id: 'board-general-002',
        name: 'Inspiration',
        items: [
          {
            id: 'note-start',
            type: 'note',
            content: 'Add images, colors, and notes to build your moodboard',
            noteColor: 'yellow',
            position: { x: 100, y: 100 },
            rotation: -1,
            size: { width: 220, height: 100 },
            createdAt: now,
            updatedAt: now,
          } as NoteItem,
        ],
      },
    ],
    activeBoard: 'board-general-002',
  },
  'proj-004': {
    projectId: 'proj-004',
    boards: [
      {
        id: 'board-tech',
        name: 'Tech Workspace',
        background: 'grid',
        viewMode: 'grid',
        createdAt: now,
        updatedAt: now,
        items: [
          {
            id: 'img-tech-1',
            type: 'image',
            src: 'https://picsum.photos/seed/tech1/400/300',
            caption: 'Open plan tech office',
            position: { x: 20, y: 20 },
            rotation: 1,
            tags: ['workspace', 'tech'],
            createdAt: now,
            updatedAt: now,
          } as ImageItem,
          {
            id: 'img-tech-2',
            type: 'image',
            src: 'https://picsum.photos/seed/tech2/350/400',
            caption: 'Collaboration pods',
            position: { x: 440, y: 20 },
            rotation: -1.5,
            tags: ['collaboration'],
            createdAt: now,
            updatedAt: now,
          } as ImageItem,
        ],
      },
    ],
    activeBoard: 'board-tech',
  },
  'proj-005': {
    projectId: 'proj-005',
    boards: [{ ...emptyBoard, id: 'board-general-005' }],
    activeBoard: 'board-general-005',
  },
};

// Helper to get moodboard for a project
export function getMoodboardForProject(projectId: string): ProjectMoodboard {
  return (
    mockMoodboards[projectId] || {
      projectId,
      boards: [{ ...emptyBoard, id: `board-${projectId}` }],
      activeBoard: `board-${projectId}`,
    }
  );
}

// Helper to create a new board
export function createNewBoard(name: string): MoodboardBoard {
  const id = `board-${Date.now()}`;
  return {
    id,
    name,
    background: 'white',
    viewMode: 'grid',
    items: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}
