'use client';

import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

interface SortableBudgetItemProps {
  id: string;
  children: React.ReactNode;
  disabled?: boolean;
}

interface SortableBudgetItemInternalProps extends SortableBudgetItemProps {
  sectionId?: string;
  gridColumns?: string;
}

export function SortableBudgetItem({
  id,
  children,
  disabled = false,
  sectionId,
  gridColumns,
}: SortableBudgetItemInternalProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id,
    disabled,
    data: {
      type: 'item',
      sectionId,
    },
  });

  // Row wrapper that CAN be transformed (not using display: contents)
  const rowStyle: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    position: 'relative' as const,
    zIndex: isDragging ? 100 : 0,
    backgroundColor: isDragging ? '#f0fdf4' : undefined,
    // Each row is its own grid with matching columns
    display: 'grid',
    gridTemplateColumns: gridColumns || 'subgrid',
    // Span all columns when in parent grid
    gridColumn: '1 / -1',
  };

  return (
    <div
      ref={setNodeRef}
      style={rowStyle}
      className={`budget-row group hover:bg-gray-50 ${isDragging ? 'ring-2 ring-green-400 rounded' : ''}`}
      {...attributes}
    >
      {React.Children.map(children, (child, index) => {
        // Pass drag listeners to the first cell (drag handle)
        if (index === 0 && React.isValidElement(child)) {
          return React.cloneElement(child as React.ReactElement<any>, {
            dragListeners: listeners,
            isDragging,
          });
        }
        return child;
      })}
    </div>
  );
}

// Drag handle cell for budget items
export function BudgetItemDragHandle({
  dragListeners,
  isDragging,
  onDuplicate,
  onDelete,
}: {
  dragListeners?: Record<string, unknown>;
  isDragging?: boolean;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="px-2 py-2 border-b border-gray-100 flex items-center">
      <div className="flex items-center gap-1">
        {/* Drag Handle */}
        <div
          className={`cursor-grab active:cursor-grabbing p-0.5 rounded transition-all ${
            isDragging
              ? 'cursor-grabbing opacity-100'
              : 'opacity-0 group-hover:opacity-100 text-gray-400 hover:text-gray-600'
          }`}
          {...dragListeners}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-4 w-4"
            viewBox="0 0 20 20"
            fill="currentColor"
          >
            <path d="M7 2a2 2 0 1 0 .001 4.001A2 2 0 0 0 7 2zm0 6a2 2 0 1 0 .001 4.001A2 2 0 0 0 7 8zm0 6a2 2 0 1 0 .001 4.001A2 2 0 0 0 7 14zm6-8a2 2 0 1 0-.001-4.001A2 2 0 0 0 13 6zm0 2a2 2 0 1 0 .001 4.001A2 2 0 0 0 13 8zm0 6a2 2 0 1 0 .001 4.001A2 2 0 0 0 13 14z" />
          </svg>
        </div>
        {/* Action buttons */}
        <div className="flex flex-col gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={onDuplicate}
            className="p-0.5 text-gray-400 hover:text-gray-600"
            title="Duplicate"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
              <path d="M7 9a2 2 0 012-2h6a2 2 0 012 2v6a2 2 0 01-2 2H9a2 2 0 01-2-2V9z" />
              <path d="M5 3a2 2 0 00-2 2v6a2 2 0 002 2V5h8a2 2 0 00-2-2H5z" />
            </svg>
          </button>
          <button
            onClick={onDelete}
            className="p-0.5 text-gray-400 hover:text-red-600"
            title="Delete"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
