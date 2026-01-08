'use client';

import { useState, useMemo, useCallback } from 'react';
import { useLivingBudget } from '@/hooks/useLivingBudget';
import { TFPLoader } from '@/components/TFPLoader';
import Link from 'next/link';
import type { LivingBudgetTotals } from '@/types/living';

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
  } = useLivingBudget(budgetId);

  const [editingCell, setEditingCell] = useState<string | null>(null);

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

  // Get unit price for typology
  const getUnitPrice = useCallback((typologyId: string): number => {
    const typology = typologies.find(t => t.id === typologyId);
    return typology?.default_unit_price || 0;
  }, [typologies]);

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
    return typologies.reduce((total, typ) => {
      const cellQty = getCellQuantity(apartmentTypeId, typ.id);
      return total + (cellQty * getUnitPrice(typ.id));
    }, 0);
  }, [typologies, getCellQuantity, getUnitPrice]);

  // Grand totals
  const totals: LivingBudgetTotals = useMemo(() => {
    const productTotal = typologies.reduce((sum, typ) => sum + getProductTotal(typ.id), 0);
    const showFlatTotal = typologies.reduce((sum, typ) => {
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
  }, [budget, typologies, getProductTotal, getShowFlatQuantity, getUnitPrice]);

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
              <tr className="bg-gray-100">
                <th className="border border-gray-200 px-3 py-2 text-left text-xs font-semibold text-gray-700 w-24 sticky left-0 bg-gray-100 z-10">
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
                {typologies.map(typ => (
                  <th
                    key={typ.id}
                    className="border border-gray-200 px-2 py-2 text-center text-xs font-semibold text-gray-700 min-w-[80px]"
                  >
                    <div className="truncate" title={typ.name}>{typ.name}</div>
                    <div className="text-[10px] text-gray-400 font-normal">{typ.category}</div>
                  </th>
                ))}
                <th className="border border-gray-200 px-2 py-2 w-10"></th>
              </tr>

              {/* Unit prices row */}
              <tr className="bg-gray-50">
                <td colSpan={4} className="border border-gray-200 px-3 py-2 text-right text-xs font-medium text-gray-600 sticky left-0 bg-gray-50 z-10">
                  Unit Price
                </td>
                <td className="border border-gray-200 px-3 py-2 bg-blue-50"></td>
                {typologies.map(typ => (
                  <td key={typ.id} className="border border-gray-200 px-2 py-2 text-center text-xs text-gray-600">
                    {formatCurrency(getUnitPrice(typ.id))}
                  </td>
                ))}
                <td className="border border-gray-200"></td>
              </tr>

              {/* Total QTYs row */}
              <tr className="bg-amber-50">
                <td colSpan={4} className="border border-gray-200 px-3 py-2 text-right text-xs font-semibold text-amber-800 sticky left-0 bg-amber-50 z-10">
                  Total QTYs
                </td>
                <td className="border border-gray-200 px-3 py-2 bg-blue-100"></td>
                {typologies.map(typ => (
                  <td key={typ.id} className="border border-gray-200 px-2 py-2 text-center text-xs font-bold text-amber-800">
                    {getTotalQuantity(typ.id)}
                  </td>
                ))}
                <td className="border border-gray-200 bg-amber-50"></td>
              </tr>

              {/* Product Total row */}
              <tr className="bg-amber-100">
                <td colSpan={4} className="border border-gray-200 px-3 py-2 text-right text-xs font-semibold text-amber-900 sticky left-0 bg-amber-100 z-10">
                  Product Total
                </td>
                <td className="border border-gray-200 px-3 py-2 bg-blue-100"></td>
                {typologies.map(typ => (
                  <td key={typ.id} className="border border-gray-200 px-2 py-2 text-center text-xs font-semibold text-amber-900">
                    {formatCurrency(getProductTotal(typ.id))}
                  </td>
                ))}
                <td className="border border-gray-200 bg-amber-100"></td>
              </tr>

              {/* Show Flat Quantity row */}
              {budget.show_flat_enabled && (
                <tr className="bg-yellow-50">
                  <td colSpan={4} className="border border-gray-200 px-3 py-2 text-right text-xs font-semibold text-yellow-800 sticky left-0 bg-yellow-50 z-10">
                    Show Flat Qty
                  </td>
                  <td className="border border-gray-200 px-3 py-2 bg-blue-100"></td>
                  {typologies.map(typ => (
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
                  <td colSpan={4} className="border border-gray-200 px-3 py-2 text-right text-xs font-semibold text-yellow-900 sticky left-0 bg-yellow-100 z-10">
                    Show Flat Total
                  </td>
                  <td className="border border-gray-200 px-3 py-2 bg-blue-100"></td>
                  {typologies.map(typ => (
                    <td key={typ.id} className="border border-gray-200 px-2 py-2 text-center text-xs font-semibold text-yellow-900">
                      {formatCurrency(getShowFlatQuantity(typ.id) * getUnitPrice(typ.id))}
                    </td>
                  ))}
                  <td className="border border-gray-200 bg-yellow-100"></td>
                </tr>
              )}
            </thead>

            <tbody>
              {/* Apartment type rows */}
              {apartmentTypes.map((apt, idx) => (
                <tr key={apt.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                  <td className={`border border-gray-200 px-1 py-1 sticky left-0 z-10 ${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}>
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
                  {typologies.map(typ => (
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
                </tr>
              ))}
            </tbody>
          </table>
        </div>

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
    </div>
  );
}
