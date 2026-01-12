'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useBudget, useSaveBudget, useCreateBudget, type SaveStatus } from '@/hooks/useBudgets';
import { useProject } from '@/hooks/useProjects';
import { exportBudgetToPDF } from './BudgetPDF';
import { exportBudgetToExcel } from './BudgetExcel';
import type { BudgetType } from '@/types/budget';
import { TYPOLOGY_STANDARDS, searchTypologies, type TypologyStandard } from '@/config/typologyStandards';
import { PRODUCT_CATEGORIES } from '@/config/categories';
import {
  type Budget,
  type BudgetItem,
  type BudgetSection,
  type BudgetStatus,
  type HybridTier,
  type Currency,
  type FloorColumn,
  calculateBudgetTotals,
  calculateSectionTotals,
  calculateItemTotal,
  createEmptyBudgetItem,
  createEmptySection,
  createDefaultFloors,
  calculateFloorTotalQuantity,
} from '@/types/budget';
import { Portal } from './Portal';
import {
  DndContext,
  DragEndEvent,
  DragOverEvent,
  DragOverlay,
  DragStartEvent,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable';
import { SortableSection, SectionDragHandle } from './dnd/SortableSection';
import { SortableBudgetItem, BudgetItemDragHandle } from './dnd/SortableBudgetItem';

interface BudgetBuilderProps {
  budgetId: string;
}

// Format currency
function formatCurrency(value: number, currency: Currency = 'GBP'): string {
  const symbols: Record<Currency, string> = { GBP: '£', USD: '$', EUR: '€' };
  return `${symbols[currency]}${value.toLocaleString('en-GB', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

// Typology Combobox Component
function TypologyCombobox({
  value,
  onChange,
  onSelectTypology,
}: {
  value: string;
  onChange: (value: string) => void;
  onSelectTypology: (typology: TypologyStandard) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [dropdownPos, setDropdownPos] = useState({ top: 0, left: 0, width: 320 });
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const filteredTypologies = search ? searchTypologies(search) : TYPOLOGY_STANDARDS;

  const updateDropdownPosition = () => {
    if (inputRef.current) {
      const rect = inputRef.current.getBoundingClientRect();
      setDropdownPos({
        top: rect.bottom + 4,
        left: rect.left,
        width: Math.max(400, rect.width),
      });
    }
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      const clickedInsideContainer = containerRef.current?.contains(target);
      const clickedInsideDropdown = dropdownRef.current?.contains(target);
      if (!clickedInsideContainer && !clickedInsideDropdown) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handleUpdate = () => updateDropdownPosition();
    window.addEventListener('scroll', handleUpdate, true);
    window.addEventListener('resize', handleUpdate);
    return () => {
      window.removeEventListener('scroll', handleUpdate, true);
      window.removeEventListener('resize', handleUpdate);
    };
  }, [isOpen]);

  const handleSelect = (typology: TypologyStandard) => {
    onSelectTypology(typology);
    setSearch('');
    setIsOpen(false);
  };

  const handleOpen = () => {
    updateDropdownPosition();
    setIsOpen(true);
    setSearch('');
  };

  return (
    <div ref={containerRef} className="relative">
      <input
        ref={inputRef}
        type="text"
        value={isOpen ? search : value}
        onChange={(e) => {
          const newValue = e.target.value;
          setSearch(newValue);
          onChange(newValue);
          if (!isOpen) handleOpen();
        }}
        onFocus={handleOpen}
        className="w-full px-2 py-1.5 text-sm rounded border border-gray-300"
        placeholder="Search typology or type custom..."
      />
      {isOpen && (
        <Portal>
          <div
            ref={dropdownRef}
            className="fixed max-h-64 overflow-y-auto bg-white border border-gray-300 rounded-md shadow-lg"
            style={{ top: dropdownPos.top, left: dropdownPos.left, width: dropdownPos.width, zIndex: 9999 }}
          >
            {filteredTypologies.length === 0 ? (
              <div className="px-3 py-2 text-sm text-gray-500">No matching typologies - type custom name</div>
            ) : (
              filteredTypologies.map((typ) => (
                <button
                  key={typ.name}
                  type="button"
                  onClick={() => handleSelect(typ)}
                  className="w-full text-left px-3 py-2 text-sm hover:bg-gray-100 transition-colors border-b border-gray-100 last:border-0"
                >
                  <div className="font-medium text-gray-800">{typ.name}</div>
                  <div className="text-xs text-gray-500 flex gap-3 mt-0.5">
                    <span>{typ.category}</span>
                    <span>B: £{typ.bronze} | S: £{typ.silver} | G: £{typ.gold}</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </Portal>
      )}
    </div>
  );
}

// Category Dropdown Component
function CategoryDropdown({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [dropdownPos, setDropdownPos] = useState({ top: 0, left: 0, width: 280 });
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const filteredCategories = PRODUCT_CATEGORIES.filter(cat =>
    cat.toLowerCase().includes(search.toLowerCase())
  );

  const updateDropdownPosition = () => {
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      setDropdownPos({
        top: rect.bottom + 4,
        left: rect.left,
        width: Math.max(280, rect.width),
      });
    }
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!containerRef.current?.contains(target) && !dropdownRef.current?.contains(target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handleUpdate = () => updateDropdownPosition();
    window.addEventListener('scroll', handleUpdate, true);
    window.addEventListener('resize', handleUpdate);
    return () => {
      window.removeEventListener('scroll', handleUpdate, true);
      window.removeEventListener('resize', handleUpdate);
    };
  }, [isOpen]);

  const handleOpen = () => {
    updateDropdownPosition();
    setIsOpen(true);
    setSearch('');
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => isOpen ? setIsOpen(false) : handleOpen()}
        className="w-full px-2 py-1.5 text-sm rounded border border-gray-300 text-left bg-white truncate"
      >
        {value || 'Select category'}
      </button>
      {isOpen && (
        <Portal>
          <div
            ref={dropdownRef}
            className="fixed max-h-64 overflow-y-auto bg-white border border-gray-300 rounded-md shadow-lg"
            style={{ top: dropdownPos.top, left: dropdownPos.left, width: dropdownPos.width, zIndex: 9999 }}
          >
            <div className="sticky top-0 bg-white border-b border-gray-200 p-2">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full px-2 py-1 text-sm border border-gray-300 rounded"
                placeholder="Search categories..."
                autoFocus
              />
            </div>
            {filteredCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => { onChange(cat); setIsOpen(false); }}
                className={`w-full text-left px-3 py-1.5 text-sm hover:bg-gray-100 ${value === cat ? 'bg-green-50 text-green-700' : ''}`}
              >
                {cat}
              </button>
            ))}
          </div>
        </Portal>
      )}
    </div>
  );
}

// Hybrid Tier Dropdown
function HybridTierDropdown({
  value,
  onChange,
}: {
  value: HybridTier;
  onChange: (value: HybridTier) => void;
}) {
  const options: { value: HybridTier; label: string; color: string }[] = [
    { value: 'bronze', label: 'Bronze', color: '#CD7F32' },
    { value: 'silver', label: 'Silver', color: '#C0C0C0' },
    { value: 'gold', label: 'Gold', color: '#FFD700' },
  ];

  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as HybridTier)}
      className="w-full px-2 py-1.5 text-sm rounded border border-gray-300 bg-white"
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>{opt.label}</option>
      ))}
    </select>
  );
}

// Budget Item Row Component (Standard View) - CSS Grid row with display: contents
function BudgetItemRowContent({
  item,
  currency,
  onUpdate,
  onDelete,
  onDuplicate,
  dragListeners,
  isDragging,
}: {
  item: BudgetItem;
  currency: Currency;
  onUpdate: (updates: Partial<BudgetItem>) => void;
  onDelete: () => void;
  onDuplicate: () => void;
  dragListeners?: Record<string, unknown>;
  isDragging?: boolean;
}) {
  const total = calculateItemTotal(item);

  const handleTypologySelect = (typology: TypologyStandard) => {
    onUpdate({
      typology: typology.name,
      category: typology.category,
      bronze: typology.bronze,
      silver: typology.silver,
      gold: typology.gold,
    });
  };

  return (
    <>
      <BudgetItemDragHandle
        dragListeners={dragListeners}
        isDragging={isDragging}
        onDuplicate={onDuplicate}
        onDelete={onDelete}
      />
      <div className="px-2 py-2 border-b border-gray-100" style={{ minWidth: '200px' }}>
        <TypologyCombobox
          value={item.typology}
          onChange={(value) => onUpdate({ typology: value })}
          onSelectTypology={handleTypologySelect}
        />
      </div>
      <div className="px-2 py-2 border-b border-gray-100" style={{ minWidth: '180px' }}>
        <CategoryDropdown
          value={item.category}
          onChange={(value) => onUpdate({ category: value })}
        />
      </div>
      <div className="px-2 py-2 border-b border-gray-100">
        <input
          type="number"
          value={item.quantity}
          onChange={(e) => onUpdate({ quantity: parseInt(e.target.value) || 0 })}
          className="w-full px-2 py-1.5 text-sm rounded border border-gray-300 text-right"
          min="0"
        />
      </div>
      <div className="px-2 py-2 border-b border-gray-100">
        <input
          type="number"
          value={item.bronze}
          onChange={(e) => onUpdate({ bronze: parseFloat(e.target.value) || 0 })}
          className="w-full px-2 py-1.5 text-sm rounded border border-gray-300 text-right"
          style={{ backgroundColor: '#fdf4e8' }}
        />
      </div>
      <div className="px-2 py-2 border-b border-gray-100">
        <input
          type="number"
          value={item.silver}
          onChange={(e) => onUpdate({ silver: parseFloat(e.target.value) || 0 })}
          className="w-full px-2 py-1.5 text-sm rounded border border-gray-300 text-right"
          style={{ backgroundColor: '#f5f5f5' }}
        />
      </div>
      <div className="px-2 py-2 border-b border-gray-100">
        <input
          type="number"
          value={item.gold}
          onChange={(e) => onUpdate({ gold: parseFloat(e.target.value) || 0 })}
          className="w-full px-2 py-1.5 text-sm rounded border border-gray-300 text-right"
          style={{ backgroundColor: '#fffde7' }}
        />
      </div>
      <div className="px-2 py-2 border-b border-gray-100">
        <HybridTierDropdown
          value={item.hybridTier}
          onChange={(value) => onUpdate({ hybridTier: value })}
        />
      </div>
      <div className="px-2 py-2 border-b border-gray-100 text-right font-medium">
        {formatCurrency(total, currency)}
      </div>
    </>
  );
}

// Budget Item Row Component (Multi-Floor View) - CSS Grid row with display: contents
function MultiFloorItemRowContent({
  item,
  floors,
  currency,
  onUpdate,
  onDelete,
  onDuplicate,
  dragListeners,
  isDragging,
}: {
  item: BudgetItem;
  floors: FloorColumn[];
  currency: Currency;
  onUpdate: (updates: Partial<BudgetItem>) => void;
  onDelete: () => void;
  onDuplicate: () => void;
  dragListeners?: Record<string, unknown>;
  isDragging?: boolean;
}) {
  const totalQty = calculateFloorTotalQuantity(item);
  const total = totalQty * item[item.hybridTier];

  const handleTypologySelect = (typology: TypologyStandard) => {
    onUpdate({
      typology: typology.name,
      category: typology.category,
      bronze: typology.bronze,
      silver: typology.silver,
      gold: typology.gold,
    });
  };

  const handleFloorQtyChange = (floorId: string, qty: number) => {
    const newFloorQuantities = { ...item.floorQuantities, [floorId]: qty };
    const newTotalQty = Object.values(newFloorQuantities).reduce((sum, q) => sum + q, 0);
    onUpdate({ floorQuantities: newFloorQuantities, totalQuantity: newTotalQty });
  };

  return (
    <>
      <BudgetItemDragHandle
        dragListeners={dragListeners}
        isDragging={isDragging}
        onDuplicate={onDuplicate}
        onDelete={onDelete}
      />
      <div className="px-2 py-2 border-b border-gray-100" style={{ minWidth: '180px' }}>
        <TypologyCombobox
          value={item.typology}
          onChange={(value) => onUpdate({ typology: value })}
          onSelectTypology={handleTypologySelect}
        />
      </div>
      <div className="px-2 py-2 border-b border-gray-100" style={{ minWidth: '140px' }}>
        <CategoryDropdown
          value={item.category}
          onChange={(value) => onUpdate({ category: value })}
        />
      </div>
      {floors.map((floor) => (
        <div key={floor.id} className="px-1 py-2 border-b border-gray-100">
          <input
            type="number"
            value={item.floorQuantities?.[floor.id] || 0}
            onChange={(e) => handleFloorQtyChange(floor.id, parseInt(e.target.value) || 0)}
            className="w-full px-1 py-1 text-sm rounded border border-gray-300 text-center"
            min="0"
          />
        </div>
      ))}
      <div className="px-2 py-2 border-b border-gray-100 text-center font-medium bg-gray-50">{totalQty}</div>
      <div className="px-2 py-2 border-b border-gray-100">
        <input
          type="number"
          value={item.bronze}
          onChange={(e) => onUpdate({ bronze: parseFloat(e.target.value) || 0 })}
          className="w-full px-1 py-1 text-sm rounded border border-gray-300 text-right"
          style={{ backgroundColor: '#fdf4e8' }}
        />
      </div>
      <div className="px-2 py-2 border-b border-gray-100">
        <input
          type="number"
          value={item.silver}
          onChange={(e) => onUpdate({ silver: parseFloat(e.target.value) || 0 })}
          className="w-full px-1 py-1 text-sm rounded border border-gray-300 text-right"
          style={{ backgroundColor: '#f5f5f5' }}
        />
      </div>
      <div className="px-2 py-2 border-b border-gray-100">
        <input
          type="number"
          value={item.gold}
          onChange={(e) => onUpdate({ gold: parseFloat(e.target.value) || 0 })}
          className="w-full px-1 py-1 text-sm rounded border border-gray-300 text-right"
          style={{ backgroundColor: '#fffde7' }}
        />
      </div>
      <div className="px-2 py-2 border-b border-gray-100">
        <HybridTierDropdown
          value={item.hybridTier}
          onChange={(value) => onUpdate({ hybridTier: value })}
        />
      </div>
      <div className="px-2 py-2 border-b border-gray-100 text-right font-medium">{formatCurrency(total, currency)}</div>
    </>
  );
}

// Budget Section Component
function BudgetSectionComponent({
  section,
  sectionIndex,
  budget,
  onUpdateSection,
  onUpdateItem,
  onDeleteItem,
  onDuplicateItem,
  onAddItem,
  onDeleteSection,
  onReorderItems,
  dragListeners,
  isDragging,
}: {
  section: BudgetSection;
  sectionIndex: number;
  budget: Budget;
  onUpdateSection: (updates: Partial<BudgetSection>) => void;
  onUpdateItem: (itemIndex: number, updates: Partial<BudgetItem>) => void;
  onDeleteItem: (itemIndex: number) => void;
  onDuplicateItem: (itemIndex: number) => void;
  onAddItem: () => void;
  onDeleteSection: () => void;
  onReorderItems: (oldIndex: number, newIndex: number) => void;
  dragListeners?: Record<string, unknown>;
  isDragging?: boolean;
}) {
  const sectionTotals = calculateSectionTotals(section);
  const isMultiFloor = budget.type === 'multi-floor';

  // Calculate grid columns string for passing to sortable items
  const gridColumns = isMultiFloor
    ? `40px minmax(180px, 1fr) minmax(140px, 1fr) ${budget.floors?.map(() => '64px').join(' ')} 64px 96px 96px 96px 96px 112px`
    : '40px minmax(200px, 1fr) minmax(180px, 1fr) 80px 96px 96px 96px 96px 112px';

  // DnD sensors for item reordering within this section
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleItemDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    console.log('[BudgetSection] Item drag end:', {
      sectionId: section.id,
      sectionName: section.name,
      activeId: active?.id,
      overId: over?.id,
      activeData: active?.data?.current,
      overData: over?.data?.current,
      itemCount: section.items.length,
      itemIds: section.items.map(i => i.id),
    });

    if (!over) {
      console.log('[BudgetSection] No drop target');
      return;
    }

    if (active.id === over.id) {
      console.log('[BudgetSection] Dropped on self, no change');
      return;
    }

    const oldIndex = section.items.findIndex((item) => item.id === active.id);
    const newIndex = section.items.findIndex((item) => item.id === over.id);

    console.log('[BudgetSection] Reorder:', { oldIndex, newIndex });

    if (oldIndex !== -1 && newIndex !== -1) {
      onReorderItems(oldIndex, newIndex);
    } else {
      console.log('[BudgetSection] Could not find items in section');
    }
  };

  return (
    <div className={`bg-white rounded-lg shadow-sm border border-gray-200 mb-4 overflow-hidden ${isDragging ? 'ring-2 ring-green-500' : ''}`}>
      {/* Section Header */}
      <div
        className="flex items-center justify-between px-4 py-3 cursor-pointer"
        style={{ backgroundColor: '#285742' }}
        onClick={() => onUpdateSection({ isCollapsed: !section.isCollapsed })}
      >
        <div className="flex items-center gap-2">
          {/* Drag handle for section */}
          <SectionDragHandle listeners={dragListeners} isDragging={isDragging} />
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className={`h-5 w-5 text-white transition-transform ${section.isCollapsed ? '' : 'rotate-90'}`}
            viewBox="0 0 20 20"
            fill="currentColor"
          >
            <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
          </svg>
          <input
            type="text"
            value={section.name}
            onChange={(e) => { e.stopPropagation(); onUpdateSection({ name: e.target.value }); }}
            onClick={(e) => e.stopPropagation()}
            className="bg-transparent text-white font-semibold text-lg border-none focus:outline-none focus:ring-0"
          />
        </div>
        <div className="flex items-center gap-4 text-white text-sm">
          <span>{section.items.length} items</span>
          <span className="font-semibold">{formatCurrency(sectionTotals.hybrid, budget.currency)}</span>
          <button
            onClick={(e) => { e.stopPropagation(); onDeleteSection(); }}
            className="p-1 hover:bg-white/20 rounded transition-colors"
            title="Delete section"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
          </button>
        </div>
      </div>

      {/* Section Content - Separate Header, Body (with DnD), and Footer */}
      {!section.isCollapsed && (
        <div className="overflow-x-auto">
          {/* Header Row - Own grid */}
          <div
            className="budget-grid-header min-w-full"
            style={{ display: 'grid', gridTemplateColumns: gridColumns }}
          >
            <div className="bg-gray-50 px-2 py-2 text-xs text-gray-600 uppercase font-semibold"></div>
            <div className="bg-gray-50 px-2 py-2 text-xs text-gray-600 uppercase font-semibold text-left">Typology</div>
            <div className="bg-gray-50 px-2 py-2 text-xs text-gray-600 uppercase font-semibold text-left">Category</div>
            {isMultiFloor ? (
              <>
                {budget.floors?.map((floor) => (
                  <div key={floor.id} className="bg-gray-50 px-1 py-2 text-xs text-gray-600 uppercase font-semibold text-center">{floor.shortName}</div>
                ))}
                <div className="bg-gray-100 px-2 py-2 text-xs text-gray-600 uppercase font-semibold text-center">Total</div>
              </>
            ) : (
              <div className="bg-gray-50 px-2 py-2 text-xs text-gray-600 uppercase font-semibold text-center">Qty</div>
            )}
            <div className="px-2 py-2 text-xs text-gray-600 uppercase font-semibold text-right" style={{ backgroundColor: '#fdf4e8' }}>Bronze £</div>
            <div className="px-2 py-2 text-xs text-gray-600 uppercase font-semibold text-right" style={{ backgroundColor: '#f5f5f5' }}>Silver £</div>
            <div className="px-2 py-2 text-xs text-gray-600 uppercase font-semibold text-right" style={{ backgroundColor: '#fffde7' }}>Gold £</div>
            <div className="bg-gray-50 px-2 py-2 text-xs text-gray-600 uppercase font-semibold text-center">Hybrid</div>
            <div className="bg-gray-50 px-2 py-2 text-xs text-gray-600 uppercase font-semibold text-right">Total</div>
          </div>

          {/* Data Rows - DndContext wraps a flex column of grid rows */}
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleItemDragEnd}
          >
            <SortableContext
              items={section.items.map(item => item.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="budget-grid-body min-w-full">
                {section.items.map((item, itemIndex) => (
                  <SortableBudgetItem
                    key={item.id}
                    id={item.id}
                    sectionId={section.id}
                    gridColumns={gridColumns}
                  >
                    {isMultiFloor ? (
                      <MultiFloorItemRowContent
                        item={item}
                        floors={budget.floors || []}
                        currency={budget.currency}
                        onUpdate={(updates) => onUpdateItem(itemIndex, updates)}
                        onDelete={() => onDeleteItem(itemIndex)}
                        onDuplicate={() => onDuplicateItem(itemIndex)}
                      />
                    ) : (
                      <BudgetItemRowContent
                        item={item}
                        currency={budget.currency}
                        onUpdate={(updates) => onUpdateItem(itemIndex, updates)}
                        onDelete={() => onDeleteItem(itemIndex)}
                        onDuplicate={() => onDuplicateItem(itemIndex)}
                      />
                    )}
                  </SortableBudgetItem>
                ))}
              </div>
            </SortableContext>
          </DndContext>

          {/* Footer Row - Own grid */}
          <div
            className="budget-grid-footer min-w-full"
            style={{ display: 'grid', gridTemplateColumns: gridColumns }}
          >
            <div className="bg-gray-50 px-2 py-2" style={{ gridColumn: isMultiFloor ? `span ${3 + (budget.floors?.length || 0) + 1}` : 'span 4' }}>
              <button
                onClick={onAddItem}
                className="flex items-center gap-1 text-sm text-green-700 hover:text-green-800"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
                </svg>
                Add Item
              </button>
            </div>
            <div className="bg-gray-50 px-2 py-2 text-right font-medium" style={{ backgroundColor: '#fdf4e8' }}>{formatCurrency(sectionTotals.bronze, budget.currency)}</div>
            <div className="bg-gray-50 px-2 py-2 text-right font-medium" style={{ backgroundColor: '#f5f5f5' }}>{formatCurrency(sectionTotals.silver, budget.currency)}</div>
            <div className="bg-gray-50 px-2 py-2 text-right font-medium" style={{ backgroundColor: '#fffde7' }}>{formatCurrency(sectionTotals.gold, budget.currency)}</div>
            <div className="bg-gray-50 px-2 py-2"></div>
            <div className="bg-gray-50 px-2 py-2 text-right font-semibold">{formatCurrency(sectionTotals.hybrid, budget.currency)}</div>
          </div>
        </div>
      )}
    </div>
  );
}

// Summary Cards Component
function SummaryCards({ budget }: { budget: Budget }) {
  const totals = calculateBudgetTotals(budget);

  const tiers: { key: 'bronze' | 'silver' | 'gold' | 'hybrid'; label: string; color: string; bgColor: string }[] = [
    { key: 'bronze', label: 'Bronze', color: '#92400e', bgColor: '#fdf4e8' },
    { key: 'silver', label: 'Silver', color: '#4b5563', bgColor: '#f5f5f5' },
    { key: 'gold', label: 'Gold', color: '#92400e', bgColor: '#fffde7' },
    { key: 'hybrid', label: 'Hybrid', color: '#166534', bgColor: '#f0fdf4' },
  ];

  return (
    <div className="grid grid-cols-4 gap-4 mb-6">
      {tiers.map((tier) => {
        const tierTotals = totals[tier.key];
        return (
          <div
            key={tier.key}
            className="rounded-lg border border-gray-200 p-4"
            style={{ backgroundColor: tier.bgColor }}
          >
            <h3 className="font-semibold text-lg mb-3" style={{ color: tier.color }}>{tier.label}</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">Furniture</span>
                <span className="font-medium">{formatCurrency(tierTotals.furnitureTotal, budget.currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">D&I</span>
                <span className="font-medium">{formatCurrency(tierTotals.deliveryInstallation, budget.currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Consultancy</span>
                <span className="font-medium">{formatCurrency(tierTotals.consultancy, budget.currency)}</span>
              </div>
              <div className="flex justify-between border-t border-gray-300 pt-2 mt-2">
                <span className="font-semibold">TOTAL</span>
                <span className="font-bold text-lg">{formatCurrency(tierTotals.grandTotal, budget.currency)}</span>
              </div>
              <div className="flex justify-between text-xs text-gray-500 pt-1">
                <span>Per Head</span>
                <span>{formatCurrency(tierTotals.costPerHead, budget.currency)}</span>
              </div>
              <div className="flex justify-between text-xs text-gray-500">
                <span>Per Sq Ft</span>
                <span>{formatCurrency(tierTotals.costPerSqFt, budget.currency)}</span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// Save Status Indicator Component
function SaveStatusIndicator({ status }: { status: SaveStatus }) {
  if (status === 'idle') return null;

  const statusConfig = {
    saving: { text: 'Saving...', color: 'text-gray-500', icon: (
      <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
      </svg>
    )},
    saved: { text: 'Saved', color: 'text-green-600', icon: (
      <svg className="h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
      </svg>
    )},
    error: { text: 'Save failed', color: 'text-red-600', icon: (
      <svg className="h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
      </svg>
    )},
  };

  const config = statusConfig[status];

  return (
    <div className={`flex items-center gap-1.5 text-sm ${config.color}`}>
      {config.icon}
      <span>{config.text}</span>
    </div>
  );
}

// Helper to parse "new-" prefixed budget IDs
function parseNewBudgetId(budgetId: string): { isNew: boolean; budgetType: BudgetType; projectId: string } | null {
  if (budgetId.startsWith('new-standard-')) {
    return {
      isNew: true,
      budgetType: 'standard',
      projectId: budgetId.replace('new-standard-', ''),
    };
  }
  if (budgetId.startsWith('new-multifloor-')) {
    return {
      isNew: true,
      budgetType: 'multi-floor',
      projectId: budgetId.replace('new-multifloor-', ''),
    };
  }
  return null;
}

// Main BudgetBuilder Component
export function BudgetBuilder({ budgetId }: BudgetBuilderProps) {
  const router = useRouter();
  const newBudgetInfo = parseNewBudgetId(budgetId);
  const isCreatingNew = !!newBudgetInfo;

  // Only fetch existing budget if not creating new
  const { budget: loadedBudget, loading: budgetLoading, error: budgetError } = useBudget(
    isCreatingNew ? '' : budgetId
  );

  // For new budgets, we need the project info from the parsed projectId
  const projectIdForFetch = isCreatingNew ? newBudgetInfo.projectId : (loadedBudget?.projectId || '');
  const { project, loading: projectLoading } = useProject(projectIdForFetch);

  const { saveBudget, saveStatus } = useSaveBudget();
  const { createBudget, loading: createLoading, error: createError } = useCreateBudget();

  const [budget, setBudget] = useState<Budget | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const budgetRef = useRef<Budget | null>(null);
  const hasCreatedRef = useRef(false);

  // Handle new budget creation
  useEffect(() => {
    if (isCreatingNew && !hasCreatedRef.current && project && !isCreating) {
      hasCreatedRef.current = true;
      setIsCreating(true);

      console.log('Creating new budget:', {
        projectId: newBudgetInfo.projectId,
        budgetType: newBudgetInfo.budgetType,
        projectName: project.projectName,
      });

      createBudget({
        projectId: newBudgetInfo.projectId,
        name: `${project.projectName} - Budget`,
        budgetType: newBudgetInfo.budgetType,
        currency: 'GBP',
        headCount: 0,
        areaSqFt: 0,
      }).then((newBudgetId) => {
        if (newBudgetId) {
          console.log('Budget created, redirecting to:', newBudgetId);
          router.replace(`/budget/${newBudgetId}`);
        } else {
          console.error('Failed to create budget');
          setIsCreating(false);
        }
      });
    }
  }, [isCreatingNew, newBudgetInfo, project, isCreating, createBudget, router]);

  // Initialize budget from loaded data (for existing budgets)
  useEffect(() => {
    if (loadedBudget && !budget && !isCreatingNew) {
      setBudget({ ...loadedBudget });
      budgetRef.current = { ...loadedBudget };
    }
  }, [loadedBudget, budget, isCreatingNew]);

  // Auto-save when budget changes
  const triggerAutoSave = useCallback((updatedBudget: Budget) => {
    budgetRef.current = updatedBudget;
    saveBudget(updatedBudget);
  }, [saveBudget]);

  // DnD sensors for section reordering - must be before any early returns
  const sectionSensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Show loading for new budget creation
  if (isCreatingNew || isCreating || createLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4">
        <div className="bg-white rounded-lg shadow-sm p-8 text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-700 mx-auto mb-4"></div>
          <h2 className="text-lg font-semibold text-gray-800 mb-2">Creating Budget...</h2>
          <p className="text-gray-600">Setting up your new {newBudgetInfo?.budgetType === 'multi-floor' ? 'multi-floor' : 'standard'} budget</p>
        </div>
      </div>
    );
  }

  const loading = budgetLoading || projectLoading;

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-4"></div>
          <div className="h-64 bg-gray-200 rounded"></div>
        </div>
      </div>
    );
  }

  if (createError) {
    return (
      <div className="max-w-7xl mx-auto px-4">
        <div className="bg-white rounded-lg shadow-sm p-8 text-center">
          <h2 className="text-xl font-semibold text-red-800 mb-2">Failed to Create Budget</h2>
          <p className="text-gray-600 mb-4">{createError}</p>
          <Link href="/" className="text-green-700 hover:text-green-800">
            ← Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  if (budgetError || !budget) {
    return (
      <div className="max-w-7xl mx-auto px-4">
        <div className="bg-white rounded-lg shadow-sm p-8 text-center">
          <h2 className="text-xl font-semibold text-gray-800 mb-2">Budget Not Found</h2>
          <p className="text-gray-600 mb-4">{budgetError || 'The requested budget could not be found.'}</p>
          <Link href="/" className="text-green-700 hover:text-green-800">
            ← Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const updateBudget = (updates: Partial<Budget>) => {
    setBudget((prev) => {
      if (!prev) return null;
      const updated = { ...prev, ...updates };
      triggerAutoSave(updated);
      return updated;
    });
  };

  const updateSection = (sectionIndex: number, updates: Partial<BudgetSection>) => {
    setBudget((prev) => {
      if (!prev) return null;
      const newSections = [...prev.sections];
      newSections[sectionIndex] = { ...newSections[sectionIndex], ...updates };
      const updated = { ...prev, sections: newSections };
      // Only auto-save for non-collapse changes
      if (!('isCollapsed' in updates)) {
        triggerAutoSave(updated);
      }
      return updated;
    });
  };

  const updateItem = (sectionIndex: number, itemIndex: number, updates: Partial<BudgetItem>) => {
    setBudget((prev) => {
      if (!prev) return null;
      const newSections = [...prev.sections];
      const newItems = [...newSections[sectionIndex].items];
      newItems[itemIndex] = { ...newItems[itemIndex], ...updates };
      newSections[sectionIndex] = { ...newSections[sectionIndex], items: newItems };
      const updated = { ...prev, sections: newSections };
      triggerAutoSave(updated);
      return updated;
    });
  };

  const deleteItem = (sectionIndex: number, itemIndex: number) => {
    setBudget((prev) => {
      if (!prev) return null;
      const newSections = [...prev.sections];
      const newItems = [...newSections[sectionIndex].items];
      newItems.splice(itemIndex, 1);
      newSections[sectionIndex] = { ...newSections[sectionIndex], items: newItems };
      const updated = { ...prev, sections: newSections };
      triggerAutoSave(updated);
      return updated;
    });
  };

  const duplicateItem = (sectionIndex: number, itemIndex: number) => {
    setBudget((prev) => {
      if (!prev) return null;
      const newSections = [...prev.sections];
      const originalItem = newSections[sectionIndex].items[itemIndex];
      const newItem = { ...originalItem, id: crypto.randomUUID() };
      const newItems = [...newSections[sectionIndex].items];
      newItems.splice(itemIndex + 1, 0, newItem);
      newSections[sectionIndex] = { ...newSections[sectionIndex], items: newItems };
      const updated = { ...prev, sections: newSections };
      triggerAutoSave(updated);
      return updated;
    });
  };

  const addItem = (sectionIndex: number) => {
    setBudget((prev) => {
      if (!prev) return null;
      const newSections = [...prev.sections];
      const newItem = createEmptyBudgetItem(crypto.randomUUID());
      if (prev.type === 'multi-floor' && prev.floors) {
        newItem.floorQuantities = {};
        prev.floors.forEach((floor) => {
          newItem.floorQuantities![floor.id] = 0;
        });
        newItem.totalQuantity = 0;
      }
      newSections[sectionIndex] = {
        ...newSections[sectionIndex],
        items: [...newSections[sectionIndex].items, newItem],
      };
      const updated = { ...prev, sections: newSections };
      triggerAutoSave(updated);
      return updated;
    });
  };

  const addSection = () => {
    setBudget((prev) => {
      if (!prev) return null;
      const newSection = createEmptySection(crypto.randomUUID(), `Section ${prev.sections.length + 1}`);
      const updated = { ...prev, sections: [...prev.sections, newSection] };
      triggerAutoSave(updated);
      return updated;
    });
  };

  const deleteSection = (sectionIndex: number) => {
    setBudget((prev) => {
      if (!prev) return null;
      const newSections = [...prev.sections];
      newSections.splice(sectionIndex, 1);
      const updated = { ...prev, sections: newSections };
      triggerAutoSave(updated);
      return updated;
    });
  };

  // Reorder sections (drag and drop)
  const reorderSections = (oldIndex: number, newIndex: number) => {
    setBudget((prev) => {
      if (!prev) return null;
      const newSections = arrayMove(prev.sections, oldIndex, newIndex);
      const updated = { ...prev, sections: newSections };
      triggerAutoSave(updated);
      return updated;
    });
  };

  // Reorder items within a section (drag and drop)
  const reorderItems = (sectionIndex: number, oldIndex: number, newIndex: number) => {
    setBudget((prev) => {
      if (!prev) return null;
      const newSections = [...prev.sections];
      const newItems = arrayMove(newSections[sectionIndex].items, oldIndex, newIndex);
      newSections[sectionIndex] = { ...newSections[sectionIndex], items: newItems };
      const updated = { ...prev, sections: newSections };
      triggerAutoSave(updated);
      return updated;
    });
  };

  // Handle section drag end
  const handleSectionDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    console.log('[BudgetBuilder] Section drag end:', {
      activeId: active?.id,
      overId: over?.id,
      activeType: active?.data?.current?.type,
      overType: over?.data?.current?.type,
      sectionIds: budget.sections.map(s => s.id),
    });

    if (!over) {
      console.log('[BudgetBuilder] No drop target for section');
      return;
    }

    if (active.id === over.id) {
      console.log('[BudgetBuilder] Section dropped on self');
      return;
    }

    const oldIndex = budget.sections.findIndex((s) => s.id === active.id);
    const newIndex = budget.sections.findIndex((s) => s.id === over.id);

    console.log('[BudgetBuilder] Section reorder:', { oldIndex, newIndex });

    if (oldIndex !== -1 && newIndex !== -1) {
      reorderSections(oldIndex, newIndex);
    }
  };

  const addFloor = () => {
    setBudget((prev) => {
      if (!prev || prev.type !== 'multi-floor') return prev;
      const floorNum = (prev.floors?.length || 0) + 1;
      const newFloor: FloorColumn = {
        id: `floor-l${floorNum}`,
        name: `Level ${floorNum}`,
        shortName: `L${floorNum}`,
      };
      const newFloors = [...(prev.floors || []), newFloor];
      // Add floor quantity to all items
      const newSections = prev.sections.map((section) => ({
        ...section,
        items: section.items.map((item) => ({
          ...item,
          floorQuantities: { ...item.floorQuantities, [newFloor.id]: 0 },
        })),
      }));
      const updated = { ...prev, floors: newFloors, sections: newSections };
      triggerAutoSave(updated);
      return updated;
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4">
      {/* Header */}
      <div className="mb-6">
        {/* Breadcrumb Navigation */}
        <div className="flex items-center gap-2 text-sm text-gray-600 mb-4">
          <Link href="/" className="hover:text-gray-800">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l.293.293a1 1 0 001.414-1.414l-7-7z" />
            </svg>
          </Link>
          <span className="text-gray-400">/</span>
          <Link href={`/project/${budget.projectId}`} className="hover:text-gray-800">
            {project?.projectName || 'Project'}
          </Link>
          <span className="text-gray-400">/</span>
          <span className="text-gray-800 font-medium">{budget.title}</span>
        </div>

        <div className="flex items-start justify-between">
          <div>
            <input
              type="text"
              value={budget.title}
              onChange={(e) => updateBudget({ title: e.target.value })}
              className="text-2xl font-bold text-gray-900 bg-transparent border-none focus:outline-none focus:ring-0 w-full"
            />
            <div className="flex items-center gap-3 mt-2">
              <span
                className="px-2 py-1 text-xs font-medium rounded"
                style={{
                  backgroundColor: budget.type === 'multi-floor' ? '#dbeafe' : '#f3e8ff',
                  color: budget.type === 'multi-floor' ? '#1e40af' : '#7c3aed',
                }}
              >
                {budget.type === 'multi-floor' ? 'Multi-Floor' : 'Standard'}
              </span>
              <select
                value={budget.status}
                onChange={(e) => updateBudget({ status: e.target.value as BudgetStatus })}
                className="text-sm px-2 py-1 rounded border border-gray-300"
              >
                <option value="draft">Draft</option>
                <option value="issued">Issued</option>
                <option value="approved">Approved</option>
              </select>
              <select
                value={budget.currency}
                onChange={(e) => updateBudget({ currency: e.target.value as Currency })}
                className="text-sm px-2 py-1 rounded border border-gray-300"
              >
                <option value="GBP">GBP (£)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
              </select>
              {project && (
                <span className="text-sm text-gray-500">
                  {project.clientName} - {project.projectName}
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-3">
            <SaveStatusIndicator status={saveStatus} />
            <Link
              href={`/options-board/${budgetId}`}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path d="M7 3a1 1 0 000 2h6a1 1 0 100-2H7zM4 7a1 1 0 011-1h10a1 1 0 110 2H5a1 1 0 01-1-1zM2 11a2 2 0 012-2h12a2 2 0 012 2v4a2 2 0 01-2 2H4a2 2 0 01-2-2v-4z" />
              </svg>
              Product Options
            </Link>
            <button
              onClick={() => exportBudgetToExcel(budget, project?.projectName, project?.clientName)}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M3 4a1 1 0 011-1h12a1 1 0 011 1v2a1 1 0 01-1 1H4a1 1 0 01-1-1V4zm0 5a1 1 0 011-1h12a1 1 0 011 1v2a1 1 0 01-1 1H4a1 1 0 01-1-1V9zm0 5a1 1 0 011-1h12a1 1 0 011 1v2a1 1 0 01-1 1H4a1 1 0 01-1-1v-2z" clipRule="evenodd" />
              </svg>
              Export Excel
            </button>
            <button
              onClick={() => exportBudgetToPDF(budget, project?.projectName, project?.clientName)}
              className="flex items-center gap-2 px-4 py-2 bg-green-700 text-white rounded-lg hover:bg-green-800 transition-colors text-sm font-medium"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M6 2a2 2 0 00-2 2v12a2 2 0 002 2h8a2 2 0 002-2V7.414A2 2 0 0015.414 6L12 2.586A2 2 0 0010.586 2H6zm5 6a1 1 0 10-2 0v3.586l-1.293-1.293a1 1 0 10-1.414 1.414l3 3a1 1 0 001.414 0l3-3a1 1 0 00-1.414-1.414L11 11.586V8z" clipRule="evenodd" />
              </svg>
              Export PDF
            </button>
          </div>
        </div>
      </div>

      {/* Project Metrics */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-6">
        <h3 className="font-semibold text-gray-800 mb-3">Project Metrics</h3>
        <div className="flex gap-6">
          <div>
            <label className="block text-sm text-gray-600 mb-1">Head Count</label>
            <input
              type="number"
              value={budget.headCount}
              onChange={(e) => updateBudget({ headCount: parseInt(e.target.value) || 0 })}
              className="w-32 px-3 py-2 rounded border border-gray-300 text-right"
              min="0"
            />
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-1">Area (Sq Ft)</label>
            <input
              type="number"
              value={budget.areaSqFt}
              onChange={(e) => updateBudget({ areaSqFt: parseInt(e.target.value) || 0 })}
              className="w-32 px-3 py-2 rounded border border-gray-300 text-right"
              min="0"
            />
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-1">Delivery & Installation</label>
            <input
              type="number"
              value={budget.deliveryInstallation}
              onChange={(e) => updateBudget({ deliveryInstallation: parseFloat(e.target.value) || 0 })}
              className="w-32 px-3 py-2 rounded border border-gray-300 text-right"
              min="0"
            />
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-1">Consultancy</label>
            <input
              type="number"
              value={budget.consultancy}
              onChange={(e) => updateBudget({ consultancy: parseFloat(e.target.value) || 0 })}
              className="w-32 px-3 py-2 rounded border border-gray-300 text-right"
              min="0"
            />
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <SummaryCards budget={budget} />

      {/* Floor Management (Multi-Floor only) */}
      {budget.type === 'multi-floor' && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-gray-800">Floors</h3>
            <button
              onClick={addFloor}
              className="flex items-center gap-1 text-sm text-green-700 hover:text-green-800"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
              </svg>
              Add Floor
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {budget.floors?.map((floor, index) => (
              <div key={floor.id} className="flex items-center gap-2 bg-gray-100 rounded px-3 py-1.5">
                <span className="text-sm font-medium text-gray-600">{floor.shortName}:</span>
                <input
                  type="text"
                  value={floor.name}
                  onChange={(e) => {
                    const newFloors = [...(budget.floors || [])];
                    newFloors[index] = { ...floor, name: e.target.value };
                    updateBudget({ floors: newFloors });
                  }}
                  className="text-sm bg-transparent border-none focus:outline-none w-32"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sections */}
      <DndContext
        sensors={sectionSensors}
        collisionDetection={closestCenter}
        onDragEnd={handleSectionDragEnd}
      >
        <SortableContext
          items={budget.sections.map((s) => s.id)}
          strategy={verticalListSortingStrategy}
        >
          {budget.sections.map((section, sectionIndex) => (
            <SortableSection key={section.id} id={section.id}>
              <BudgetSectionComponent
                section={section}
                sectionIndex={sectionIndex}
                budget={budget}
                onUpdateSection={(updates) => updateSection(sectionIndex, updates)}
                onUpdateItem={(itemIndex, updates) => updateItem(sectionIndex, itemIndex, updates)}
                onDeleteItem={(itemIndex) => deleteItem(sectionIndex, itemIndex)}
                onDuplicateItem={(itemIndex) => duplicateItem(sectionIndex, itemIndex)}
                onAddItem={() => addItem(sectionIndex)}
                onDeleteSection={() => deleteSection(sectionIndex)}
                onReorderItems={(oldIndex, newIndex) => reorderItems(sectionIndex, oldIndex, newIndex)}
              />
            </SortableSection>
          ))}
        </SortableContext>
      </DndContext>

      {/* Add Section Button */}
      <button
        onClick={addSection}
        className="w-full py-3 border-2 border-dashed border-gray-300 rounded-lg text-gray-600 hover:border-green-500 hover:text-green-700 transition-colors flex items-center justify-center gap-2"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
          <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
        </svg>
        Add Section
      </button>
    </div>
  );
}
