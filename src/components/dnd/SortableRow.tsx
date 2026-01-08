'use client';

import React, { useState, useEffect } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

// Cell component props - defined first so it can be used in SortableRow
export interface DragHandleCellProps {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  dragListeners?: Record<string, unknown>;
  isDragging?: boolean;
  variant?: 'light' | 'dark' | 'cream';
  showHandle?: boolean;
}

interface SortableRowProps {
  id: string;
  children: React.ReactNode;
  disabled?: boolean;
  className?: string;
  style?: React.CSSProperties;
  onMouseEnter?: (e: React.MouseEvent<HTMLTableRowElement>) => void;
  onMouseLeave?: (e: React.MouseEvent<HTMLTableRowElement>) => void;
}

export function SortableRow({
  id,
  children,
  disabled = false,
  className = '',
  style: customStyle,
  onMouseEnter,
  onMouseLeave,
}: SortableRowProps) {
  // Track mount state to avoid hydration mismatch with DnD aria attributes
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id, disabled });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
    position: 'relative' as const,
    zIndex: isDragging ? 1 : 0,
    ...customStyle,
  };

  // Only apply DnD attributes after client mount to prevent hydration mismatch
  const dndAttributes = isMounted ? attributes : {};

  return (
    <tr
      ref={setNodeRef}
      style={style}
      className={className}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      {...dndAttributes}
    >
      {React.Children.map(children, (child, index) => {
        // Pass drag listeners to the first cell (which contains the drag handle)
        if (index === 0 && React.isValidElement<DragHandleCellProps>(child)) {
          return React.cloneElement(child, {
            dragListeners: isMounted ? listeners : undefined,
            isDragging,
          });
        }
        return child;
      })}
    </tr>
  );
}

// Drag handle icon component
export function DragHandle({
  variant = 'light',
  className = '',
  listeners,
}: {
  variant?: 'light' | 'dark' | 'cream';
  className?: string;
  listeners?: Record<string, unknown>;
}) {
  const colorClasses = {
    light: 'text-gray-400 hover:text-gray-600',
    dark: 'text-white/60 hover:text-white',
    cream: 'text-gray-500 hover:text-gray-700',
  };

  return (
    <div
      className={`cursor-grab active:cursor-grabbing transition-colors ${colorClasses[variant]} ${className}`}
      {...listeners}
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
  );
}

// Cell component that receives drag listeners from SortableRow
export function DragHandleCell({
  children,
  className = '',
  style,
  dragListeners,
  variant = 'light',
  showHandle = true,
}: DragHandleCellProps) {
  return (
    <td className={className} style={style}>
      <div className="flex flex-col gap-0.5">
        {showHandle && (
          <DragHandle
            variant={variant}
            listeners={dragListeners}
            className="opacity-0 group-hover:opacity-100 transition-opacity"
          />
        )}
        {children}
      </div>
    </td>
  );
}
