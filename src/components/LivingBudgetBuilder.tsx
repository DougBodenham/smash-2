'use client';

import { useState, useMemo, useCallback } from 'react';
import { useLivingBudget } from '@/hooks/useLivingBudget';
import { TFPLoader } from '@/components/TFPLoader';
import Link from 'next/link';
import type { LivingBudgetTotals, LivingTypology, ApartmentType } from '@/types/living';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  horizontalListSortingStrategy,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

// Sortable column header component
function SortableColumnHeader({
  typology,
  onRemove,
  children
}: {
  typology: LivingTypology;
  onRemove: () => void;
  children?: React.ReactNode;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: typology.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <th
      ref={setNodeRef}
      style={style}
      className="border border-gray-200 px-2 py-2 text-center text-xs font-semibold text-gray-700 min-w-[80px] relative group bg-gray-100"
    >
      <div
        className="flex flex-col items-center cursor-grab active:cursor-grabbing"
        {...attributes}
        {...listeners}
      >
        <div className="truncate" title={typology.name}>{typology.name}</div>
        <div className="text-[10px] text-gray-400 font-normal">{typology.category}</div>
      </div>
      <button
        onClick={(e) => {
          e.stopPropagation();
          if (confirm(`Remove "${typology.name}" column from this budget?`)) {
            onRemove();
          }
        }}
        className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white rounded-full text-xs opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
        title="Remove column"
      >
        ×
      </button>
      {children}
    </th>
  );
}

// Sortable apartment row component
function SortableApartmentRow({
  apartmentType,
  children,
  isEven,
}: {
  apartmentType: ApartmentType;
  children: React.ReactNode;
  isEven: boolean;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: apartmentType.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <tr
      ref={setNodeRef}
      style={style}
      className={isEven ? 'bg-white' : 'bg-gray-50'}
    >
      <td
        className={`border border-gray-200 px-2 py-1 sticky left-0 z-10 cursor-grab active:cursor-grabbing ${isEven ? 'bg-white' : 'bg-gray-50'}`}
        {...attributes}
        {...listeners}
      >
        <div className="flex items-center gap-1">
          <span className="text-gray-400 text-xs">⋮⋮</span>
        </div>
      </td>
      {children}
    </tr>
  );
}

interface Props {
  budgetId: string;
  projectId?: string;
  projectName?: string;
}

export function LivingBudgetBuilder({ budgetId, projectId, projectName }: Props) {
  const {
    budget,
    apartmentTypes,
    typologies,
    items,
    showFlatItems,
    loading,
    error,
    updateCell,
    updateShowFlat,
    addApartmentType,
    updateApartmentType,
    deleteApartmentType,
    reorderApartmentTypes,
    // New price management
    getUnitPrice,
    updateUnitPrice,
    // New typology management
    budgetTypologies,
    addTypologyToBudget,
    removeTypologyFromBudget,
    createCustomTypology,
    reorderBudgetTypologies,
  } = useLivingBudget(budgetId);

  const [editingCell, setEditingCell] = useState<string | null>(null);
  const [showAddTypologyModal, setShowAddTypologyModal] = useState(false);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [newTypology, setNewTypology] = useState({ name: '', category: 'Living', price: 0 });

  // DnD sensors
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Filter typologies to only show those in this budget, respecting budgetTypologies order
  const displayedTypologies = useMemo(() => {
    const filtered = typologies.filter(t =>
      budgetTypologies.includes(t.id) ||
      items.some(item => item.typology_id === t.id) ||
      showFlatItems.some(item => item.typology_id === t.id)
    );
    // Sort by budgetTypologies order
    return filtered.sort((a, b) => {
      const aIndex = budgetTypologies.indexOf(a.id);
      const bIndex = budgetTypologies.indexOf(b.id);
      // Items not in budgetTypologies go to the end
      if (aIndex === -1 && bIndex === -1) return 0;
      if (aIndex === -1) return 1;
      if (bIndex === -1) return -1;
      return aIndex - bIndex;
    });
  }, [typologies, budgetTypologies, items, showFlatItems]);

  // Available typologies (not yet in budget)
  const availableTypologies = useMemo(() => {
    return typologies.filter(t => !budgetTypologies.includes(t.id));
  }, [typologies, budgetTypologies]);

  // Get cell value
  const getCellQuantity = useCallback((apartmentTypeId: string, typologyId: string): number => {
    const item = items.find(i =>
      i.apartment_type_id === apartmentTypeId && i.typology_id === typologyId
    );
    return item?.quantity_per_unit || 0;
  }, [items]);

  // Get show flat quantity for a typology
  const getShowFlatQuantity = useCallback((typologyId: string): number => {
    const item = showFlatItems.find(i => i.typology_id === typologyId);
    return item?.quantity || 0;
  }, [showFlatItems]);

  // Calculate total quantity for a typology (across all apartment types)
  const getTotalQuantity = useCallback((typologyId: string): number => {
    return apartmentTypes.reduce((total, apt) => {
      const cellQty = getCellQuantity(apt.id, typologyId);
      return total + (cellQty * apt.quantity);
    }, 0);
  }, [apartmentTypes, getCellQuantity]);

  // Calculate product total for a typology
  const getProductTotal = useCallback((typologyId: string): number => {
    return getTotalQuantity(typologyId) * getUnitPrice(typologyId);
  }, [getTotalQuantity, getUnitPrice]);

  // Calculate price per apartment type
  const getPricePerApartment = useCallback((apartmentTypeId: string): number => {
    return displayedTypologies.reduce((total, typ) => {
      const cellQty = getCellQuantity(apartmentTypeId, typ.id);
      return total + (cellQty * getUnitPrice(typ.id));
    }, 0);
  }, [displayedTypologies, getCellQuantity, getUnitPrice]);

  // Grand totals
  const totals: LivingBudgetTotals = useMemo(() => {
    const productTotal = displayedTypologies.reduce((sum, typ) => sum + getProductTotal(typ.id), 0);
    const showFlatTotal = displayedTypologies.reduce((sum, typ) => {
      return sum + (getShowFlatQuantity(typ.id) * getUnitPrice(typ.id));
    }, 0);
    const diAmount = budget?.di_percentage
      ? (productTotal + showFlatTotal) * (budget.di_percentage / 100)
      : budget?.di_fixed_amount || 0;
    const subtotal = productTotal + showFlatTotal + diAmount;
    const vat = subtotal * ((budget?.vat_rate || 20) / 100);

    return {
      productTotal,
      showFlatTotal,
      diAmount,
      subtotal,
      vat,
      total: subtotal + vat,
    };
  }, [budget, displayedTypologies, getProductTotal, getShowFlatQuantity, getUnitPrice]);

  // Format currency
  const formatCurrency = (amount: number): string => {
    const symbol = budget?.currency === 'USD' ? '$' : budget?.currency === 'EUR' ? '€' : '£';
    return `${symbol}${amount.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  // Handle cell input change with debounce
  const handleCellChange = (apartmentTypeId: string, typologyId: string, value: string) => {
    const qty = parseInt(value) || 0;
    updateCell(apartmentTypeId, typologyId, qty);
  };

  // Handle show flat change
  const handleShowFlatChange = (typologyId: string, value: string) => {
    const qty = parseInt(value) || 0;
    updateShowFlat(typologyId, qty);
  };

  // Handle unit price change
  const handleUnitPriceChange = (typologyId: string, value: string) => {
    const price = parseFloat(value) || 0;
    updateUnitPrice(typologyId, price);
  };

  // Handle creating custom typology
  const handleCreateCustomTypology = async () => {
    if (!newTypology.name) return;
    await createCustomTypology(newTypology.name, newTypology.category, newTypology.price);
    setNewTypology({ name: '', category: 'Living', price: 0 });
    setIsCreatingNew(false);
    setShowAddTypologyModal(false);
  };

  // Handle column drag end (reorder typologies)
  const handleColumnDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      const oldIndex = displayedTypologies.findIndex(t => t.id === active.id);
      const newIndex = displayedTypologies.findIndex(t => t.id === over.id);

      const reordered = arrayMove(displayedTypologies, oldIndex, newIndex);
      reorderBudgetTypologies(reordered.map(t => t.id));
    }
  };

  // Handle row drag end (reorder apartment types)
  const handleRowDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      const oldIndex = apartmentTypes.findIndex(a => a.id === active.id);
      const newIndex = apartmentTypes.findIndex(a => a.id === over.id);

      const reordered = arrayMove(apartmentTypes, oldIndex, newIndex);
      reorderApartmentTypes(reordered);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <TFPLoader size="lg" message="Loading budget..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <p className="text-red-600 mb-4">{error}</p>
          <Link href={projectId ? `/project/${projectId}` : '/'} className="text-blue-600 hover:underline">
            Go back
          </Link>
        </div>
      </div>
    );
  }

  if (!budget) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-gray-500">Budget not found</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b sticky top-0 z-10">
        <div className="px-6 py-4">
          {/* Breadcrumb */}
          <div className="flex items-center gap-2 text-sm text-gray-500 mb-2">
            <Link href="/" className="hover:text-gray-700">Home</Link>
            <span>/</span>
            {projectId && (
              <>
                <Link href={`/project/${projectId}`} className="hover:text-gray-700">
                  {projectName || 'Project'}
                </Link>
                <span>/</span>
              </>
            )}
            <span className="text-gray-900">{budget.name}</span>
          </div>

          <div className="flex justify-between items-center">
            <h1 className="text-2xl font-bold text-gray-900">{budget.name}</h1>
            <div className="flex gap-2">
              <button
                onClick={() => setShowAddTypologyModal(true)}
                className="px-4 py-2 text-sm bg-[#0D5C4B] text-white rounded-lg hover:bg-[#0A4A3D] flex items-center gap-2"
              >
                <span>+</span>
                <span>Add Item</span>
              </button>
              <button className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50">
                Export PDF
              </button>
              <button className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50">
                Export Excel
              </button>
              <button className="px-4 py-2 text-sm bg-[#285742] text-white rounded-lg hover:bg-[#1e4332]">
                Sync to Quote
              </button>
            </div>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="px-6 pb-4">
          <div className="grid grid-cols-5 gap-4">
            <div className="bg-white border rounded-lg p-4">
              <div className="text-sm text-gray-500">Product Total</div>
              <div className="text-xl font-bold text-gray-900">{formatCurrency(totals.productTotal)}</div>
            </div>
            <div className="bg-white border rounded-lg p-4">
              <div className="text-sm text-gray-500">{budget.di_percentage}% D&I</div>
              <div className="text-xl font-bold text-gray-900">{formatCurrency(totals.diAmount)}</div>
            </div>
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
              <div className="text-sm text-gray-500">Show Flat</div>
              <div className="text-xl font-bold text-gray-900">{formatCurrency(totals.showFlatTotal)}</div>
            </div>
            <div className="bg-white border rounded-lg p-4">
              <div className="text-sm text-gray-500">Total ex VAT</div>
              <div className="text-xl font-bold text-gray-900">{formatCurrency(totals.subtotal)}</div>
            </div>
            <div className="bg-green-50 border border-green-200 rounded-lg p-4">
              <div className="text-sm text-gray-500">Total inc VAT</div>
              <div className="text-xl font-bold text-green-700">{formatCurrency(totals.total)}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="p-6">
        <div className="overflow-x-auto bg-white rounded-lg shadow">
          <table className="min-w-full border-collapse">
            <thead>
              {/* Typology headers row */}
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleColumnDragEnd}
              >
                <SortableContext
                  items={displayedTypologies.map(t => t.id)}
                  strategy={horizontalListSortingStrategy}
                >
                  <tr className="bg-gray-100">
                    <th className="border border-gray-200 px-2 py-2 w-8 bg-gray-100">
                      {/* Drag handle column header */}
                    </th>
                    <th className="border border-gray-200 px-3 py-2 text-left text-xs font-semibold text-gray-700 w-24 sticky left-8 bg-gray-100 z-10">
                      Apt Code
                    </th>
                    <th className="border border-gray-200 px-3 py-2 text-left text-xs font-semibold text-gray-700 w-24">
                      Type Name
                    </th>
                    <th className="border border-gray-200 px-3 py-2 text-right text-xs font-semibold text-gray-700 w-20">
                      Qty
                    </th>
                    <th className="border border-gray-200 px-3 py-2 text-right text-xs font-semibold text-gray-700 w-20">
                      Furnished
                    </th>
                    <th className="border border-gray-200 px-3 py-2 text-right text-xs font-semibold text-gray-700 w-28 bg-blue-50">
                      Per Apt £
                    </th>
                    {displayedTypologies.map(typ => (
                      <SortableColumnHeader
                        key={typ.id}
                        typology={typ}
                        onRemove={() => removeTypologyFromBudget(typ.id)}
                      />
                    ))}
                    <th className="border border-gray-200 px-2 py-2 w-10"></th>
                  </tr>
                </SortableContext>
              </DndContext>

              {/* Unit prices row - now editable */}
              <tr className="bg-gray-50">
                <td colSpan={5} className="border border-gray-200 px-3 py-2 text-right text-xs font-medium text-gray-600 sticky left-0 bg-gray-50 z-10">
                  Unit Price
                </td>
                <td className="border border-gray-200 px-3 py-2 bg-blue-50"></td>
                {displayedTypologies.map(typ => (
                  <td key={typ.id} className="border border-gray-200 px-1 py-1">
                    <div className="flex items-center">
                      <span className="text-gray-500 text-xs mr-1">£</span>
                      <input
                        type="number"
                        className="w-full text-center text-xs border border-gray-200 rounded p-1 focus:ring-1 focus:ring-blue-400 focus:border-blue-400"
                        value={getUnitPrice(typ.id) || ''}
                        onChange={(e) => handleUnitPriceChange(typ.id, e.target.value)}
                        min={0}
                        step={0.01}
                        placeholder="0"
                      />
                    </div>
                  </td>
                ))}
                <td className="border border-gray-200"></td>
              </tr>

              {/* Total QTYs row */}
              <tr className="bg-amber-50">
                <td colSpan={5} className="border border-gray-200 px-3 py-2 text-right text-xs font-semibold text-amber-800 sticky left-0 bg-amber-50 z-10">
                  Total QTYs
                </td>
                <td className="border border-gray-200 px-3 py-2 bg-blue-100"></td>
                {displayedTypologies.map(typ => (
                  <td key={typ.id} className="border border-gray-200 px-2 py-2 text-center text-xs font-bold text-amber-800">
                    {getTotalQuantity(typ.id)}
                  </td>
                ))}
                <td className="border border-gray-200 bg-amber-50"></td>
              </tr>

              {/* Product Total row */}
              <tr className="bg-amber-100">
                <td colSpan={5} className="border border-gray-200 px-3 py-2 text-right text-xs font-semibold text-amber-900 sticky left-0 bg-amber-100 z-10">
                  Product Total
                </td>
                <td className="border border-gray-200 px-3 py-2 bg-blue-100"></td>
                {displayedTypologies.map(typ => (
                  <td key={typ.id} className="border border-gray-200 px-2 py-2 text-center text-xs font-semibold text-amber-900">
                    {formatCurrency(getProductTotal(typ.id))}
                  </td>
                ))}
                <td className="border border-gray-200 bg-amber-100"></td>
              </tr>

              {/* Show Flat Quantity row */}
              {budget.show_flat_enabled && (
                <tr className="bg-yellow-50">
                  <td colSpan={5} className="border border-gray-200 px-3 py-2 text-right text-xs font-semibold text-yellow-800 sticky left-0 bg-yellow-50 z-10">
                    Show Flat Qty
                  </td>
                  <td className="border border-gray-200 px-3 py-2 bg-blue-100"></td>
                  {displayedTypologies.map(typ => (
                    <td key={typ.id} className="border border-gray-200 px-1 py-1 bg-yellow-50">
                      <input
                        type="number"
                        className="w-full text-center text-xs border border-yellow-200 rounded p-1 bg-white focus:ring-1 focus:ring-yellow-400 focus:border-yellow-400"
                        value={getShowFlatQuantity(typ.id) || ''}
                        onChange={(e) => handleShowFlatChange(typ.id, e.target.value)}
                        min={0}
                        placeholder="0"
                      />
                    </td>
                  ))}
                  <td className="border border-gray-200 bg-yellow-50"></td>
                </tr>
              )}

              {/* Show Flat Total row */}
              {budget.show_flat_enabled && (
                <tr className="bg-yellow-100">
                  <td colSpan={5} className="border border-gray-200 px-3 py-2 text-right text-xs font-semibold text-yellow-900 sticky left-0 bg-yellow-100 z-10">
                    Show Flat Total
                  </td>
                  <td className="border border-gray-200 px-3 py-2 bg-blue-100"></td>
                  {displayedTypologies.map(typ => (
                    <td key={typ.id} className="border border-gray-200 px-2 py-2 text-center text-xs font-semibold text-yellow-900">
                      {formatCurrency(getShowFlatQuantity(typ.id) * getUnitPrice(typ.id))}
                    </td>
                  ))}
                  <td className="border border-gray-200 bg-yellow-100"></td>
                </tr>
              )}
            </thead>

            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleRowDragEnd}
            >
              <SortableContext
                items={apartmentTypes.map(a => a.id)}
                strategy={verticalListSortingStrategy}
              >
                <tbody>
                  {/* Apartment type rows */}
                  {apartmentTypes.map((apt, idx) => (
                    <SortableApartmentRow
                      key={apt.id}
                      apartmentType={apt}
                      isEven={idx % 2 === 0}
                    >
                      <td className={`border border-gray-200 px-1 py-1 sticky left-8 z-10 ${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}>
                        <input
                          type="text"
                          className="w-full text-xs border border-gray-200 rounded p-1.5 focus:ring-1 focus:ring-blue-400 focus:border-blue-400"
                          value={apt.code}
                          onChange={(e) => updateApartmentType(apt.id, { code: e.target.value })}
                          placeholder="Code"
                        />
                      </td>
                      <td className="border border-gray-200 px-1 py-1">
                        <input
                          type="text"
                          className="w-full text-xs border border-gray-200 rounded p-1.5 focus:ring-1 focus:ring-blue-400 focus:border-blue-400"
                          value={apt.name || ''}
                          onChange={(e) => updateApartmentType(apt.id, { name: e.target.value })}
                          placeholder="Type name"
                        />
                      </td>
                      <td className="border border-gray-200 px-1 py-1">
                        <input
                          type="number"
                          className="w-full text-right text-xs border border-gray-200 rounded p-1.5 focus:ring-1 focus:ring-blue-400 focus:border-blue-400"
                          value={apt.quantity || ''}
                          onChange={(e) => updateApartmentType(apt.id, { quantity: parseInt(e.target.value) || 0 })}
                          min={0}
                          placeholder="0"
                        />
                      </td>
                      <td className="border border-gray-200 px-1 py-1">
                        <input
                          type="number"
                          className="w-full text-right text-xs border border-gray-200 rounded p-1.5 focus:ring-1 focus:ring-blue-400 focus:border-blue-400"
                          value={apt.furnished_quantity || ''}
                          onChange={(e) => updateApartmentType(apt.id, { furnished_quantity: parseInt(e.target.value) || 0 })}
                          min={0}
                          placeholder="0"
                        />
                      </td>
                      <td className="border border-gray-200 px-3 py-2 text-right text-xs font-semibold bg-blue-50">
                        {formatCurrency(getPricePerApartment(apt.id))}
                      </td>
                      {displayedTypologies.map(typ => (
                        <td key={typ.id} className="border border-gray-200 px-1 py-1">
                          <input
                            type="number"
                            className="w-full text-center text-xs border border-gray-200 rounded p-1.5 focus:ring-1 focus:ring-blue-400 focus:border-blue-400"
                            value={getCellQuantity(apt.id, typ.id) || ''}
                            onChange={(e) => handleCellChange(apt.id, typ.id, e.target.value)}
                            min={0}
                            placeholder="0"
                          />
                        </td>
                      ))}
                      <td className="border border-gray-200 px-2 py-1">
                        <button
                          onClick={() => {
                            if (confirm('Delete this apartment type?')) {
                              deleteApartmentType(apt.id);
                            }
                          }}
                          className="text-red-500 hover:text-red-700 p-1"
                          title="Delete row"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                          </svg>
                        </button>
                      </td>
                    </SortableApartmentRow>
                  ))}
                </tbody>
              </SortableContext>
            </DndContext>
          </table>
        </div>

        {/* Empty state for no columns */}
        {displayedTypologies.length === 0 && (
          <div className="mt-4 bg-white rounded-lg border border-dashed border-gray-300 p-8 text-center">
            <p className="text-gray-500 mb-4">No item columns added yet. Add items to start building your budget.</p>
            <button
              onClick={() => setShowAddTypologyModal(true)}
              className="px-4 py-2 text-sm bg-[#0D5C4B] text-white rounded-lg hover:bg-[#0A4A3D]"
            >
              + Add Item
            </button>
          </div>
        )}

        {/* Add Row Button */}
        <button
          className="mt-4 px-4 py-2 text-sm bg-white border border-gray-300 hover:bg-gray-50 rounded-lg flex items-center gap-2 shadow-sm"
          onClick={() => {
            const nextNum = apartmentTypes.length + 1;
            addApartmentType(`${nextNum}B${nextNum + 1}P`, `TYPE ${nextNum}`);
          }}
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
          </svg>
          Add Apartment Type
        </button>
      </div>

      {/* Add Typology Modal */}
      {showAddTypologyModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md mx-4 relative">
            {/* Close button */}
            <button
              onClick={() => {
                setShowAddTypologyModal(false);
                setIsCreatingNew(false);
                setNewTypology({ name: '', category: 'Living', price: 0 });
              }}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>

            <div className="p-6">
              <h3 className="text-lg font-bold mb-4">Add Item Column</h3>

              {!isCreatingNew ? (
                <>
                  <p className="text-sm text-gray-600 mb-3">Select from existing items:</p>
                  <div className="max-h-60 overflow-y-auto border rounded mb-4">
                    {availableTypologies.length > 0 ? (
                      availableTypologies.map(typology => (
                        <button
                          key={typology.id}
                          onClick={() => {
                            addTypologyToBudget(typology.id);
                            setShowAddTypologyModal(false);
                          }}
                          className="w-full px-3 py-2 text-left hover:bg-gray-100 border-b last:border-b-0 flex justify-between items-center"
                        >
                          <div>
                            <span className="font-medium">{typology.name}</span>
                            <span className="text-gray-500 text-sm ml-2">({typology.category})</span>
                          </div>
                          <span className="text-gray-500 text-sm">£{typology.default_unit_price}</span>
                        </button>
                      ))
                    ) : (
                      <div className="px-3 py-4 text-center text-gray-500 text-sm">
                        All available items are already added to this budget.
                      </div>
                    )}
                  </div>

                  <button
                    onClick={() => setIsCreatingNew(true)}
                    className="w-full px-4 py-2 border border-dashed border-gray-300 rounded text-gray-600 hover:bg-gray-50 flex items-center justify-center gap-2"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
                    </svg>
                    Create Custom Item
                  </button>
                </>
              ) : (
                <>
                  <div className="space-y-3 mb-4">
                    <div>
                      <label className="block text-sm font-medium mb-1">Item Name</label>
                      <input
                        type="text"
                        className="w-full border rounded px-3 py-2"
                        value={newTypology.name}
                        onChange={(e) => setNewTypology(prev => ({ ...prev, name: e.target.value }))}
                        placeholder="e.g., Floor Lamp"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">Category</label>
                      <select
                        className="w-full border rounded px-3 py-2"
                        value={newTypology.category}
                        onChange={(e) => setNewTypology(prev => ({ ...prev, category: e.target.value }))}
                      >
                        <option value="Living">Living</option>
                        <option value="Dining">Dining</option>
                        <option value="Bedroom">Bedroom</option>
                        <option value="Outdoor">Outdoor</option>
                        <option value="Storage">Storage</option>
                        <option value="Accessories">Accessories</option>
                        <option value="Lighting">Lighting</option>
                        <option value="Soft Furnishings">Soft Furnishings</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">Default Price (£)</label>
                      <input
                        type="number"
                        className="w-full border rounded px-3 py-2"
                        value={newTypology.price || ''}
                        onChange={(e) => setNewTypology(prev => ({ ...prev, price: parseFloat(e.target.value) || 0 }))}
                        min={0}
                        step={0.01}
                        placeholder="0.00"
                      />
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => setIsCreatingNew(false)}
                      className="flex-1 px-4 py-2 border rounded hover:bg-gray-50"
                    >
                      Back
                    </button>
                    <button
                      onClick={handleCreateCustomTypology}
                      className="flex-1 px-4 py-2 bg-[#0D5C4B] text-white rounded hover:bg-[#0A4A3D] disabled:opacity-50"
                      disabled={!newTypology.name}
                    >
                      Create
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
