'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { Project } from '@/types/project';
import {
  MoodboardItem,
  MoodboardBoard,
  ProjectMoodboard,
  ViewMode,
  BoardBackground,
  NoteColor,
  ImageItem,
  NoteItem,
  ColorItem,
  LinkItem,
  HeaderItem,
  NOTE_COLORS,
  BOARD_BACKGROUNDS,
  createImageItem,
  createNoteItem,
  createColorItem,
  createHeaderItem,
} from '@/types/moodboard';
import { getMoodboardForProject, createNewBoard } from '@/data/mockMoodboards';

interface MoodboardViewProps {
  project: Project;
}

// Add Item Modal
function AddItemModal({
  type,
  onClose,
  onAdd,
}: {
  type: 'image' | 'note' | 'color' | 'header' | null;
  onClose: () => void;
  onAdd: (item: MoodboardItem) => void;
}) {
  const [imageUrl, setImageUrl] = useState('');
  const [imageCaption, setImageCaption] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteColor, setNoteColor] = useState<NoteColor>('yellow');
  const [colorHex, setColorHex] = useState('#285742');
  const [colorName, setColorName] = useState('');
  const [headerText, setHeaderText] = useState('');

  if (!type) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const position = { x: Math.random() * 200 + 50, y: Math.random() * 200 + 50 };

    switch (type) {
      case 'image':
        if (imageUrl) {
          onAdd(createImageItem(imageUrl, position, { caption: imageCaption || undefined }));
        }
        break;
      case 'note':
        if (noteContent) {
          onAdd(createNoteItem(noteContent, position, noteColor));
        }
        break;
      case 'color':
        if (colorHex) {
          onAdd(createColorItem(colorHex, position, { name: colorName || undefined }));
        }
        break;
      case 'header':
        if (headerText) {
          onAdd(createHeaderItem(headerText, position));
        }
        break;
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={onClose}>
      <div
        className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-md"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-lg font-semibold mb-4">
          {type === 'image' && 'Add Image'}
          {type === 'note' && 'Add Note'}
          {type === 'color' && 'Add Color Swatch'}
          {type === 'header' && 'Add Header'}
        </h3>
        <form onSubmit={handleSubmit}>
          {type === 'image' && (
            <>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">Image URL</label>
                <input
                  type="url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://example.com/image.jpg"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                  autoFocus
                />
              </div>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">Caption (optional)</label>
                <input
                  type="text"
                  value={imageCaption}
                  onChange={(e) => setImageCaption(e.target.value)}
                  placeholder="Describe this image..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                />
              </div>
              <p className="text-xs text-gray-500 mb-4">
                Tip: Use picsum.photos/seed/name/400/300 for placeholder images
              </p>
            </>
          )}

          {type === 'note' && (
            <>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">Note Content</label>
                <textarea
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  placeholder="Write your note..."
                  rows={4}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 resize-none"
                  autoFocus
                />
              </div>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">Note Color</label>
                <div className="flex gap-2">
                  {(Object.keys(NOTE_COLORS) as NoteColor[]).map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setNoteColor(color)}
                      className={`w-8 h-8 rounded-lg border-2 transition-all ${
                        noteColor === color ? 'ring-2 ring-offset-2 ring-gray-400' : ''
                      }`}
                      style={{
                        backgroundColor: NOTE_COLORS[color].bg,
                        borderColor: NOTE_COLORS[color].border,
                      }}
                    />
                  ))}
                </div>
              </div>
            </>
          )}

          {type === 'color' && (
            <>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">Color</label>
                <div className="flex gap-2">
                  <input
                    type="color"
                    value={colorHex}
                    onChange={(e) => setColorHex(e.target.value)}
                    className="w-12 h-10 rounded border border-gray-300 cursor-pointer"
                  />
                  <input
                    type="text"
                    value={colorHex}
                    onChange={(e) => setColorHex(e.target.value)}
                    placeholder="#285742"
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 font-mono"
                  />
                </div>
              </div>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">Color Name (optional)</label>
                <input
                  type="text"
                  value={colorName}
                  onChange={(e) => setColorName(e.target.value)}
                  placeholder="e.g., Brand Green"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                />
              </div>
              <div
                className="h-16 rounded-lg mb-4"
                style={{ backgroundColor: colorHex }}
              />
            </>
          )}

          {type === 'header' && (
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">Header Text</label>
              <input
                type="text"
                value={headerText}
                onChange={(e) => setHeaderText(e.target.value)}
                placeholder="Section title..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 text-lg font-semibold"
                autoFocus
              />
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-white rounded-lg transition-colors"
              style={{ backgroundColor: '#285742' }}
            >
              Add
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Lightbox for viewing images
function Lightbox({
  item,
  onClose,
}: {
  item: ImageItem | null;
  onClose: () => void;
}) {
  if (!item) return null;

  return (
    <div
      className="fixed inset-0 bg-black/90 flex items-center justify-center z-50 cursor-pointer"
      onClick={onClose}
    >
      <button
        className="absolute top-4 right-4 text-white hover:text-gray-300 transition-colors"
        onClick={onClose}
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
      <div className="max-w-4xl max-h-[90vh] p-4" onClick={(e) => e.stopPropagation()}>
        <img
          src={item.src}
          alt={item.caption || 'Moodboard image'}
          className="max-w-full max-h-[80vh] object-contain rounded-lg shadow-2xl"
        />
        {item.caption && (
          <p className="text-white text-center mt-4 text-lg">{item.caption}</p>
        )}
        {item.sourceUrl && (
          <p className="text-gray-400 text-center mt-2 text-sm">
            Source: <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline hover:text-white">{item.sourceUrl}</a>
          </p>
        )}
      </div>
    </div>
  );
}

// Present Mode
function PresentMode({
  items,
  onClose,
}: {
  items: MoodboardItem[];
  onClose: () => void;
}) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const imageItems = items.filter((item): item is ImageItem => item.type === 'image');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') setCurrentIndex((i) => Math.min(i + 1, imageItems.length - 1));
      if (e.key === 'ArrowLeft') setCurrentIndex((i) => Math.max(i - 1, 0));
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [imageItems.length, onClose]);

  if (imageItems.length === 0) {
    return (
      <div className="fixed inset-0 bg-black flex items-center justify-center z-50">
        <div className="text-white text-center">
          <p className="text-xl mb-4">No images to present</p>
          <button onClick={onClose} className="px-4 py-2 bg-white/20 rounded-lg hover:bg-white/30">
            Close
          </button>
        </div>
      </div>
    );
  }

  const current = imageItems[currentIndex];

  return (
    <div className="fixed inset-0 bg-black flex flex-col z-50">
      <div className="absolute top-4 right-4 flex items-center gap-4">
        <span className="text-white/60">
          {currentIndex + 1} / {imageItems.length}
        </span>
        <button onClick={onClose} className="text-white hover:text-gray-300">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div className="flex-1 flex items-center justify-center p-8">
        <button
          onClick={() => setCurrentIndex((i) => Math.max(i - 1, 0))}
          disabled={currentIndex === 0}
          className="p-4 text-white/50 hover:text-white disabled:opacity-20"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>

        <div className="flex-1 flex flex-col items-center justify-center max-w-4xl">
          <img
            src={current.src}
            alt={current.caption || ''}
            className="max-w-full max-h-[70vh] object-contain rounded-lg"
          />
          {current.caption && (
            <p className="text-white text-xl mt-6">{current.caption}</p>
          )}
          {current.tags && current.tags.length > 0 && (
            <div className="flex gap-2 mt-3">
              {current.tags.map((tag) => (
                <span key={tag} className="px-3 py-1 bg-white/10 rounded-full text-white/70 text-sm">
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>

        <button
          onClick={() => setCurrentIndex((i) => Math.min(i + 1, imageItems.length - 1))}
          disabled={currentIndex === imageItems.length - 1}
          className="p-4 text-white/50 hover:text-white disabled:opacity-20"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>

      <div className="p-4 flex justify-center gap-2">
        {imageItems.map((_, i) => (
          <button
            key={i}
            onClick={() => setCurrentIndex(i)}
            className={`w-2 h-2 rounded-full transition-all ${
              i === currentIndex ? 'bg-white w-4' : 'bg-white/30 hover:bg-white/50'
            }`}
          />
        ))}
      </div>
    </div>
  );
}

// Image Card Component
function ImageCard({
  item,
  onClick,
  onDelete,
  isDark,
}: {
  item: ImageItem;
  onClick: () => void;
  onDelete: () => void;
  isDark: boolean;
}) {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <div
      className="group relative cursor-pointer"
      style={{ transform: `rotate(${item.rotation || 0}deg)` }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={onClick}
    >
      {/* Polaroid frame */}
      <div className={`p-2 pb-6 ${isDark ? 'bg-gray-800' : 'bg-white'} shadow-lg rounded-sm`}>
        <img
          src={item.src}
          alt={item.caption || 'Moodboard image'}
          className="w-full h-auto rounded-sm"
          style={{ maxHeight: '300px', objectFit: 'cover' }}
        />
        {item.caption && (
          <p className={`mt-2 text-sm text-center ${isDark ? 'text-gray-300' : 'text-gray-600'}`} style={{ fontFamily: 'cursive' }}>
            {item.caption}
          </p>
        )}
      </div>

      {/* Tags */}
      {item.tags && item.tags.length > 0 && (
        <div className="absolute -bottom-2 left-2 flex gap-1 flex-wrap max-w-full">
          {item.tags.slice(0, 2).map((tag) => (
            <span
              key={tag}
              className="px-1.5 py-0.5 text-xs rounded bg-black/60 text-white"
            >
              {tag}
            </span>
          ))}
        </div>
      )}

      {/* Hover actions */}
      {isHovered && (
        <div className="absolute top-2 right-2 flex gap-1">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            className="p-1.5 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9z" clipRule="evenodd" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}

// Note Card Component
function NoteCard({
  item,
  onDelete,
}: {
  item: NoteItem;
  onDelete: () => void;
}) {
  const [isHovered, setIsHovered] = useState(false);
  const colors = NOTE_COLORS[item.noteColor];

  return (
    <div
      className="group relative"
      style={{
        transform: `rotate(${item.rotation || 0}deg)`,
        width: item.size?.width || 200,
        minHeight: item.size?.height || 120,
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Pin decoration */}
      <div className="absolute -top-2 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-red-500 shadow-md z-10" />

      <div
        className="p-4 shadow-lg rounded-sm"
        style={{
          backgroundColor: colors.bg,
          borderLeft: `3px solid ${colors.border}`,
        }}
      >
        <p className="text-gray-700 whitespace-pre-wrap" style={{ fontFamily: 'cursive' }}>
          {item.content}
        </p>
      </div>

      {/* Hover actions */}
      {isHovered && (
        <button
          onClick={onDelete}
          className="absolute top-0 right-0 p-1 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
          </svg>
        </button>
      )}
    </div>
  );
}

// Color Swatch Component
function ColorSwatchCard({
  item,
  onDelete,
  isDark,
}: {
  item: ColorItem;
  onDelete: () => void;
  isDark: boolean;
}) {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <div
      className="group relative"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div
        className={`p-2 ${isDark ? 'bg-gray-800' : 'bg-white'} shadow-lg rounded-lg`}
        style={{ width: 100 }}
      >
        <div
          className="w-full h-20 rounded-md mb-2"
          style={{ backgroundColor: item.hex }}
        />
        {item.name && (
          <p className={`text-xs font-medium text-center truncate ${isDark ? 'text-gray-200' : 'text-gray-700'}`}>
            {item.name}
          </p>
        )}
        <p className={`text-xs text-center font-mono ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
          {item.hex.toUpperCase()}
        </p>
      </div>

      {/* Hover actions */}
      {isHovered && (
        <button
          onClick={onDelete}
          className="absolute -top-2 -right-2 p-1 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
          </svg>
        </button>
      )}
    </div>
  );
}

// Header Component
function HeaderCard({
  item,
  onDelete,
  isDark,
}: {
  item: HeaderItem;
  onDelete: () => void;
  isDark: boolean;
}) {
  const [isHovered, setIsHovered] = useState(false);
  const sizeClasses = {
    small: 'text-lg',
    medium: 'text-2xl',
    large: 'text-3xl',
  };

  return (
    <div
      className="group relative w-full"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <h2
        className={`font-bold ${sizeClasses[item.fontSize || 'large']} ${
          isDark ? 'text-white' : 'text-gray-800'
        }`}
      >
        {item.text}
      </h2>
      <div className={`h-0.5 mt-2 ${isDark ? 'bg-white/20' : 'bg-gray-200'}`} />

      {/* Hover actions */}
      {isHovered && (
        <button
          onClick={onDelete}
          className="absolute top-0 right-0 p-1 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
          </svg>
        </button>
      )}
    </div>
  );
}

// New Board Modal
function NewBoardModal({
  onClose,
  onCreate,
}: {
  onClose: () => void;
  onCreate: (name: string) => void;
}) {
  const [name, setName] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim()) {
      onCreate(name.trim());
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={onClose}>
      <div
        className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-sm"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-lg font-semibold mb-4">New Board</h3>
        <form onSubmit={handleSubmit}>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Board name..."
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 mb-4"
            autoFocus
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-white rounded-lg"
              style={{ backgroundColor: '#285742' }}
            >
              Create
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Background Picker
function BackgroundPicker({
  current,
  onChange,
}: {
  current: BoardBackground;
  onChange: (bg: BoardBackground) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 flex items-center gap-2"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
          <path fillRule="evenodd" d="M4 2a2 2 0 00-2 2v11a3 3 0 106 0V4a2 2 0 00-2-2H4zm1 14a1 1 0 100-2 1 1 0 000 2zm5-1.757l4.9-4.9a2 2 0 000-2.828L13.485 5.1a2 2 0 00-2.828 0L10 5.757v8.486zM16 18H9.071l6-6H16a2 2 0 012 2v2a2 2 0 01-2 2z" clipRule="evenodd" />
        </svg>
        Background
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute right-0 top-full mt-1 bg-white rounded-lg shadow-xl border border-gray-200 p-2 z-50 w-48">
            {(Object.keys(BOARD_BACKGROUNDS) as BoardBackground[]).map((bg) => (
              <button
                key={bg}
                onClick={() => {
                  onChange(bg);
                  setIsOpen(false);
                }}
                className={`w-full px-3 py-2 text-left text-sm rounded hover:bg-gray-100 flex items-center gap-2 ${
                  current === bg ? 'bg-gray-100' : ''
                }`}
              >
                <div
                  className="w-6 h-6 rounded border border-gray-300"
                  style={{
                    backgroundColor: bg === 'dark' ? '#1f2937' : bg === 'cork' ? '#fef3c7' : '#fff',
                    backgroundImage: bg === 'grid' ? 'linear-gradient(to right, #e5e5e5 1px, transparent 1px), linear-gradient(to bottom, #e5e5e5 1px, transparent 1px)' : undefined,
                    backgroundSize: bg === 'grid' ? '4px 4px' : undefined,
                  }}
                />
                {BOARD_BACKGROUNDS[bg].label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// Collaboration Coming Soon Section
function CollaborationPlaceholder() {
  return (
    <div className="border-t border-gray-200 mt-6 pt-4">
      <div className="flex items-center gap-2 mb-3">
        <span className="text-xs font-medium text-gray-400 uppercase tracking-wide">Collaboration</span>
        <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">Coming Soon</span>
      </div>
      <div className="flex gap-2 opacity-50">
        <button disabled className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg flex items-center gap-1.5">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
            <path d="M15 8a3 3 0 10-2.977-2.63l-4.94 2.47a3 3 0 100 4.319l4.94 2.47a3 3 0 10.895-1.789l-4.94-2.47a3.027 3.027 0 000-.74l4.94-2.47C13.456 7.68 14.19 8 15 8z" />
          </svg>
          Share with Client
        </button>
        <button disabled className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg flex items-center gap-1.5">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M18 13V5a2 2 0 00-2-2H4a2 2 0 00-2 2v8a2 2 0 002 2h3l3 3 3-3h3a2 2 0 002-2zM5 7a1 1 0 011-1h8a1 1 0 110 2H6a1 1 0 01-1-1zm1 3a1 1 0 100 2h3a1 1 0 100-2H6z" clipRule="evenodd" />
          </svg>
          Comments
        </button>
        <button disabled className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg flex items-center gap-1.5">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
          </svg>
          Version History
        </button>
      </div>
    </div>
  );
}

// Integration Hints
function IntegrationHints() {
  return (
    <div className="border-t border-gray-200 mt-4 pt-4">
      <div className="flex items-center gap-2 mb-3">
        <span className="text-xs font-medium text-gray-400 uppercase tracking-wide">Integrations</span>
        <span className="text-xs px-2 py-0.5 rounded-full bg-purple-100 text-purple-700">Future</span>
      </div>
      <div className="flex gap-2 opacity-50">
        <button disabled className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg flex items-center gap-1.5">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M12.586 4.586a2 2 0 112.828 2.828l-3 3a2 2 0 01-2.828 0 1 1 0 00-1.414 1.414 4 4 0 005.656 0l3-3a4 4 0 00-5.656-5.656l-1.5 1.5a1 1 0 101.414 1.414l1.5-1.5zm-5 5a2 2 0 012.828 0 1 1 0 101.414-1.414 4 4 0 00-5.656 0l-3 3a4 4 0 105.656 5.656l1.5-1.5a1 1 0 10-1.414-1.414l-1.5 1.5a2 2 0 11-2.828-2.828l3-3z" clipRule="evenodd" />
          </svg>
          Link to Budget
        </button>
        <button disabled className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg flex items-center gap-1.5">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M3 3a1 1 0 000 2v8a2 2 0 002 2h2.586l-1.293 1.293a1 1 0 101.414 1.414L10 15.414l2.293 2.293a1 1 0 001.414-1.414L12.414 15H15a2 2 0 002-2V5a1 1 0 100-2H3zm11.707 4.707a1 1 0 00-1.414-1.414L10 9.586 8.707 8.293a1 1 0 00-1.414 0l-2 2a1 1 0 101.414 1.414L8 10.414l1.293 1.293a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
          </svg>
          Add to Presentation
        </button>
        <button disabled className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg flex items-center gap-1.5">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
            <path d="M4 3a2 2 0 100 4h12a2 2 0 100-4H4z" />
            <path fillRule="evenodd" d="M3 8h14v7a2 2 0 01-2 2H5a2 2 0 01-2-2V8zm5 3a1 1 0 011-1h2a1 1 0 110 2H9a1 1 0 01-1-1z" clipRule="evenodd" />
          </svg>
          Import from PIM
        </button>
      </div>
    </div>
  );
}

// Main Component
export function MoodboardView({ project }: MoodboardViewProps) {
  const [moodboard, setMoodboard] = useState<ProjectMoodboard>(() =>
    getMoodboardForProject(project.id)
  );
  const [addModalType, setAddModalType] = useState<'image' | 'note' | 'color' | 'header' | null>(null);
  const [showNewBoardModal, setShowNewBoardModal] = useState(false);
  const [lightboxItem, setLightboxItem] = useState<ImageItem | null>(null);
  const [isPresentMode, setIsPresentMode] = useState(false);

  const activeBoard = moodboard.boards.find((b) => b.id === moodboard.activeBoard) || moodboard.boards[0];
  const isDark = activeBoard?.background === 'dark';

  const handleAddItem = useCallback(
    (item: MoodboardItem) => {
      setMoodboard((prev) => ({
        ...prev,
        boards: prev.boards.map((b) =>
          b.id === prev.activeBoard
            ? { ...b, items: [...b.items, item], updatedAt: new Date().toISOString() }
            : b
        ),
      }));
    },
    []
  );

  const handleDeleteItem = useCallback(
    (itemId: string) => {
      setMoodboard((prev) => ({
        ...prev,
        boards: prev.boards.map((b) =>
          b.id === prev.activeBoard
            ? { ...b, items: b.items.filter((i) => i.id !== itemId), updatedAt: new Date().toISOString() }
            : b
        ),
      }));
    },
    []
  );

  const handleViewModeChange = useCallback(
    (mode: ViewMode) => {
      setMoodboard((prev) => ({
        ...prev,
        boards: prev.boards.map((b) =>
          b.id === prev.activeBoard ? { ...b, viewMode: mode } : b
        ),
      }));
    },
    []
  );

  const handleBackgroundChange = useCallback(
    (bg: BoardBackground) => {
      setMoodboard((prev) => ({
        ...prev,
        boards: prev.boards.map((b) =>
          b.id === prev.activeBoard ? { ...b, background: bg } : b
        ),
      }));
    },
    []
  );

  const handleCreateBoard = useCallback(
    (name: string) => {
      const newBoard = createNewBoard(name);
      setMoodboard((prev) => ({
        ...prev,
        boards: [...prev.boards, newBoard],
        activeBoard: newBoard.id,
      }));
    },
    []
  );

  const handleSelectBoard = useCallback(
    (boardId: string) => {
      setMoodboard((prev) => ({ ...prev, activeBoard: boardId }));
    },
    []
  );

  // Render grid item
  const renderItem = (item: MoodboardItem) => {
    switch (item.type) {
      case 'image':
        return (
          <ImageCard
            key={item.id}
            item={item}
            onClick={() => setLightboxItem(item)}
            onDelete={() => handleDeleteItem(item.id)}
            isDark={isDark}
          />
        );
      case 'note':
        return (
          <NoteCard
            key={item.id}
            item={item}
            onDelete={() => handleDeleteItem(item.id)}
          />
        );
      case 'color':
        return (
          <ColorSwatchCard
            key={item.id}
            item={item}
            onDelete={() => handleDeleteItem(item.id)}
            isDark={isDark}
          />
        );
      case 'header':
        return (
          <HeaderCard
            key={item.id}
            item={item}
            onDelete={() => handleDeleteItem(item.id)}
            isDark={isDark}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-xl font-bold" style={{ color: '#100c08' }}>
            Moodboard
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            Collect inspiration for {project.projectName}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Add buttons */}
          <div className="flex gap-1 mr-4">
            <button
              onClick={() => setAddModalType('image')}
              className="px-3 py-1.5 text-sm font-medium rounded-lg transition-colors flex items-center gap-1.5"
              style={{ backgroundColor: '#285742', color: '#ffffff' }}
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
              </svg>
              Image
            </button>
            <button
              onClick={() => setAddModalType('note')}
              className="px-3 py-1.5 text-sm font-medium rounded-lg transition-colors flex items-center gap-1.5 bg-yellow-100 text-yellow-800 hover:bg-yellow-200"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path d="M18 5v8a2 2 0 01-2 2h-5l-5 4v-4H4a2 2 0 01-2-2V5a2 2 0 012-2h12a2 2 0 012 2zM7 8H5v2h2V8zm2 0h2v2H9V8zm6 0h-2v2h2V8z" />
              </svg>
              Note
            </button>
            <button
              onClick={() => setAddModalType('color')}
              className="px-3 py-1.5 text-sm font-medium rounded-lg transition-colors flex items-center gap-1.5 bg-purple-100 text-purple-800 hover:bg-purple-200"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M4 2a2 2 0 00-2 2v11a3 3 0 106 0V4a2 2 0 00-2-2H4zm1 14a1 1 0 100-2 1 1 0 000 2zm5-1.757l4.9-4.9a2 2 0 000-2.828L13.485 5.1a2 2 0 00-2.828 0L10 5.757v8.486zM16 18H9.071l6-6H16a2 2 0 012 2v2a2 2 0 01-2 2z" clipRule="evenodd" />
              </svg>
              Color
            </button>
            <button
              onClick={() => setAddModalType('header')}
              className="px-3 py-1.5 text-sm font-medium rounded-lg transition-colors flex items-center gap-1.5 bg-gray-100 text-gray-700 hover:bg-gray-200"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M3 5a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zM3 10a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zM3 15a1 1 0 011-1h6a1 1 0 110 2H4a1 1 0 01-1-1z" clipRule="evenodd" />
              </svg>
              Header
            </button>
          </div>

          {/* View toggle */}
          <div className="flex border border-gray-300 rounded-lg overflow-hidden">
            <button
              onClick={() => handleViewModeChange('grid')}
              className={`px-3 py-1.5 text-sm ${
                activeBoard?.viewMode === 'grid'
                  ? 'bg-gray-100 text-gray-800'
                  : 'text-gray-500 hover:bg-gray-50'
              }`}
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path d="M5 3a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2V5a2 2 0 00-2-2H5zM5 11a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2v-2a2 2 0 00-2-2H5zM11 5a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V5zM11 13a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
              </svg>
            </button>
            <button
              onClick={() => handleViewModeChange('freeform')}
              className={`px-3 py-1.5 text-sm ${
                activeBoard?.viewMode === 'freeform'
                  ? 'bg-gray-100 text-gray-800'
                  : 'text-gray-500 hover:bg-gray-50'
              }`}
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path d="M3 4a1 1 0 011-1h12a1 1 0 011 1v2a1 1 0 01-1 1H4a1 1 0 01-1-1V4zM3 10a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H4a1 1 0 01-1-1v-6zM14 9a1 1 0 00-1 1v6a1 1 0 001 1h2a1 1 0 001-1v-6a1 1 0 00-1-1h-2z" />
              </svg>
            </button>
          </div>

          <BackgroundPicker
            current={activeBoard?.background || 'white'}
            onChange={handleBackgroundChange}
          />

          {/* Present Mode */}
          <button
            onClick={() => setIsPresentMode(true)}
            className="px-3 py-1.5 text-sm font-medium rounded-lg transition-colors flex items-center gap-1.5 border border-gray-300 hover:bg-gray-50"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path d="M2 6a2 2 0 012-2h6a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V6zM14.553 7.106A1 1 0 0014 8v4a1 1 0 00.553.894l2 1A1 1 0 0018 13V7a1 1 0 00-1.447-.894l-2 1z" />
            </svg>
            Present
          </button>
        </div>
      </div>

      {/* Board Tabs */}
      <div className="flex items-center gap-2 border-b border-gray-200 pb-2">
        {moodboard.boards.map((board) => (
          <button
            key={board.id}
            onClick={() => handleSelectBoard(board.id)}
            className={`px-4 py-2 text-sm font-medium rounded-t-lg transition-colors ${
              board.id === moodboard.activeBoard
                ? 'bg-white border border-b-0 border-gray-200 text-gray-800 -mb-[1px]'
                : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
            }`}
          >
            {board.name}
          </button>
        ))}
        <button
          onClick={() => setShowNewBoardModal(true)}
          className="px-3 py-2 text-sm text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded-lg transition-colors flex items-center gap-1"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
          </svg>
          New Board
        </button>
      </div>

      {/* Canvas */}
      <div
        className={`rounded-xl min-h-[600px] overflow-hidden transition-colors ${
          BOARD_BACKGROUNDS[activeBoard?.background || 'white'].css
        }`}
      >
        {activeBoard?.viewMode === 'grid' ? (
          // Grid View - Masonry style
          <div className="p-6">
            {activeBoard.items.length === 0 ? (
              <div className={`text-center py-20 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-16 w-16 mx-auto mb-4 opacity-50"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1}
                    d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                  />
                </svg>
                <p className="text-lg font-medium mb-2">Start building your moodboard</p>
                <p className="text-sm">Add images, notes, and colors to collect inspiration</p>
              </div>
            ) : (
              <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-4 space-y-4">
                {activeBoard.items.map((item) => (
                  <div key={item.id} className="break-inside-avoid">
                    {renderItem(item)}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          // Freeform Canvas View
          <div className="relative p-6 min-h-[600px]">
            {activeBoard.items.length === 0 ? (
              <div className={`absolute inset-0 flex items-center justify-center ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                <div className="text-center">
                  <p className="text-lg font-medium mb-2">Freeform Canvas</p>
                  <p className="text-sm">Items will appear here - drag to reposition</p>
                </div>
              </div>
            ) : (
              activeBoard.items.map((item) => (
                <div
                  key={item.id}
                  className="absolute cursor-move"
                  style={{
                    left: item.position.x,
                    top: item.position.y,
                    zIndex: item.zIndex || 1,
                  }}
                >
                  {renderItem(item)}
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Collaboration & Integration placeholders */}
      <CollaborationPlaceholder />
      <IntegrationHints />

      {/* Modals */}
      <AddItemModal
        type={addModalType}
        onClose={() => setAddModalType(null)}
        onAdd={handleAddItem}
      />

      {showNewBoardModal && (
        <NewBoardModal
          onClose={() => setShowNewBoardModal(false)}
          onCreate={handleCreateBoard}
        />
      )}

      <Lightbox item={lightboxItem} onClose={() => setLightboxItem(null)} />

      {isPresentMode && (
        <PresentMode
          items={activeBoard?.items || []}
          onClose={() => setIsPresentMode(false)}
        />
      )}
    </div>
  );
}
