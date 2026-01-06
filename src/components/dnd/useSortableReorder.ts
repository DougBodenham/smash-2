import { useCallback } from 'react';
import { arrayMove } from '@dnd-kit/sortable';

export interface SortableItem {
  id: string;
}

/**
 * Hook for managing sortable list reordering
 * Returns a function that moves an item from one index to another
 */
export function useSortableReorder<T extends SortableItem>(
  items: T[],
  onItemsChange: (items: T[]) => void,
  postProcess?: (items: T[]) => T[]
) {
  const handleReorder = useCallback(
    (oldIndex: number, newIndex: number) => {
      let newItems = arrayMove(items, oldIndex, newIndex);

      // Apply post-processing if provided (e.g., propagate job numbers)
      if (postProcess) {
        newItems = postProcess(newItems);
      }

      onItemsChange(newItems);
    },
    [items, onItemsChange, postProcess]
  );

  return handleReorder;
}
