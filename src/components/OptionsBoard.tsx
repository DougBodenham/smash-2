'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useOptionsBoard } from '@/hooks/useOptionsBoard';
import { ProductOptionCard } from './ProductOptionCard';
import type { BudgetItemWithOptions, PriceTier, ProductOptionInput } from '@/types/productOptions';

// Types for PPTX export API
interface ProductOptionExport {
  tier: 'bronze' | 'silver' | 'gold';
  productName: string;
  manufacturer: string;
  price: number;
  imageUrl?: string | null;
  description?: string;
}

interface ItemExport {
  category: string;
  code: string;
  budgetPrice: number;
  quantity: number;
  options: ProductOptionExport[];
}

interface SectionExport {
  name: string;
  items: ItemExport[];
}

interface ExportData {
  projectName: string;
  clientName: string;
  currency?: string;
  meetingTitle?: string;
  consultantName?: string;
  consultantRole?: string;
  consultantEmail?: string;
  consultantPhone?: string;
  sections: SectionExport[];
}

interface OptionsBoardProps {
  budgetId: string;
}

const currencySymbols: Record<string, string> = {
  GBP: '£',
  USD: '$',
  EUR: '€',
};

function OptionsRow({
  item,
  currency,
  onUpdate,
  onSetPreferred,
  onUploadImage,
}: {
  item: BudgetItemWithOptions;
  currency: string;
  onUpdate: (budgetItemId: string, priceTier: PriceTier, data: ProductOptionInput) => void;
  onSetPreferred: (budgetItemId: string, priceTier: PriceTier) => void;
  onUploadImage: (budgetItemId: string, priceTier: PriceTier, file: File) => void;
}) {
  const preferredOption = item.preferredTier ? item.options[item.preferredTier] : undefined;
  const currencySymbol = currencySymbols[currency] || '£';

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-4">
      {/* Row Header */}
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-100">
        <div className="flex items-center gap-3">
          <h3 className="font-semibold text-gray-900">{item.typology_name}</h3>
          <span className="px-2 py-0.5 bg-gray-100 text-gray-600 text-sm rounded-full">
            x{item.quantity}
          </span>
          {item.category && (
            <span className="text-sm text-gray-500">{item.category}</span>
          )}
        </div>
        {item.preferredTier && (
          <span className="text-sm text-green-600 font-medium">
            ✓ {item.preferredTier.charAt(0).toUpperCase() + item.preferredTier.slice(1)} selected
          </span>
        )}
      </div>

      {/* Options Grid */}
      <div className="grid grid-cols-4 gap-4 items-stretch">
        {/* Bronze Option */}
        <div className="flex flex-col">
          <div className="text-xs font-semibold text-amber-700 mb-2 flex items-center justify-between">
            <span>OPTION 01 - BRONZE</span>
            {item.bronze_unit_price && (
              <span className="text-amber-600">{currencySymbol}{item.bronze_unit_price.toLocaleString()}</span>
            )}
          </div>
          <ProductOptionCard
            option={item.options.bronze}
            targetPrice={item.bronze_unit_price}
            priceTier="bronze"
            isPreferred={item.preferredTier === 'bronze'}
            currency={currency}
            category={item.category}
            onUpdate={(data) => onUpdate(item.id, 'bronze', data)}
            onSetPreferred={() => onSetPreferred(item.id, 'bronze')}
            onUploadImage={(file) => onUploadImage(item.id, 'bronze', file)}
          />
        </div>

        {/* Silver Option */}
        <div className="flex flex-col">
          <div className="text-xs font-semibold text-gray-600 mb-2 flex items-center justify-between">
            <span>OPTION 02 - SILVER</span>
            {item.silver_unit_price && (
              <span className="text-gray-500">{currencySymbol}{item.silver_unit_price.toLocaleString()}</span>
            )}
          </div>
          <ProductOptionCard
            option={item.options.silver}
            targetPrice={item.silver_unit_price}
            priceTier="silver"
            isPreferred={item.preferredTier === 'silver'}
            currency={currency}
            category={item.category}
            onUpdate={(data) => onUpdate(item.id, 'silver', data)}
            onSetPreferred={() => onSetPreferred(item.id, 'silver')}
            onUploadImage={(file) => onUploadImage(item.id, 'silver', file)}
          />
        </div>

        {/* Gold Option */}
        <div className="flex flex-col">
          <div className="text-xs font-semibold text-yellow-700 mb-2 flex items-center justify-between">
            <span>OPTION 03 - GOLD</span>
            {item.gold_unit_price && (
              <span className="text-yellow-600">{currencySymbol}{item.gold_unit_price.toLocaleString()}</span>
            )}
          </div>
          <ProductOptionCard
            option={item.options.gold}
            targetPrice={item.gold_unit_price}
            priceTier="gold"
            isPreferred={item.preferredTier === 'gold'}
            currency={currency}
            category={item.category}
            onUpdate={(data) => onUpdate(item.id, 'gold', data)}
            onSetPreferred={() => onSetPreferred(item.id, 'gold')}
            onUploadImage={(file) => onUploadImage(item.id, 'gold', file)}
          />
        </div>

        {/* Preferred Option Display */}
        <div className="flex flex-col">
          <div className="text-xs font-semibold text-green-700 mb-2">
            PREFERRED OPTION
          </div>
          {preferredOption && item.preferredTier ? (
            <div className="flex-1 flex flex-col">
              <ProductOptionCard
                option={preferredOption}
                targetPrice={item[`${item.preferredTier}_unit_price` as keyof typeof item] as number | null}
                priceTier={item.preferredTier}
                isPreferred={true}
                currency={currency}
                onUpdate={() => {}}
                onSetPreferred={() => {}}
                onUploadImage={() => {}}
                readOnly
              />
            </div>
          ) : (
            <div className="flex-1 rounded-lg border-2 border-dashed border-gray-300 p-6 flex flex-col items-center justify-center text-gray-400">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="text-sm text-center">Select a preferred option<br />from the left</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function OptionsBoard({ budgetId }: OptionsBoardProps) {
  const {
    board,
    budget,
    budgetItems,
    loading,
    saving,
    error,
    updateProductOption,
    setPreferredOption,
    uploadProductImage,
    getCompletionStatus,
    generateQuoteFromOptions,
  } = useOptionsBoard(budgetId);

  const [exporting, setExporting] = useState(false);

  const completionStatus = useMemo(() => getCompletionStatus(), [getCompletionStatus]);

  // Group items by section and sort by section_sort_order
  const sortedSections = useMemo(() => {
    const groups: Record<string, BudgetItemWithOptions[]> = {};
    budgetItems.forEach(item => {
      const sectionName = item.section_name || 'Uncategorized';
      if (!groups[sectionName]) {
        groups[sectionName] = [];
      }
      groups[sectionName].push(item);
    });

    // Sort sections by the section_sort_order of their first item
    return Object.entries(groups).sort(([, itemsA], [, itemsB]) => {
      const sortOrderA = itemsA[0]?.section_sort_order ?? 0;
      const sortOrderB = itemsB[0]?.section_sort_order ?? 0;
      return sortOrderA - sortOrderB;
    });
  }, [budgetItems]);

  const allPreferredSelected = completionStatus.complete === completionStatus.total && completionStatus.total > 0;

  // Export presentation handler
  const handleExportPresentation = async () => {
    if (!budget || sortedSections.length === 0) return;

    setExporting(true);
    try {
      // Build export data from current state
      const sections: SectionExport[] = sortedSections.map(([sectionName, items]) => ({
        name: sectionName,
        items: items.map((item): ItemExport => {
          const options: ProductOptionExport[] = [];

          // Build options array in order: bronze, silver, gold
          const tiers: PriceTier[] = ['bronze', 'silver', 'gold'];
          for (const tier of tiers) {
            const opt = item.options[tier];
            if (opt && opt.product_name) {
              options.push({
                tier,
                productName: opt.product_name || '',
                manufacturer: opt.manufacturer || '',
                price: opt.unit_price || 0,
                imageUrl: opt.image_url || null,
                description: opt.description || undefined,
              });
            } else {
              // Include empty option to maintain position
              options.push({
                tier,
                productName: '',
                manufacturer: '',
                price: 0,
                imageUrl: null,
              });
            }
          }

          return {
            category: item.typology_name,
            code: item.category || 'N/A',
            budgetPrice: item.bronze_unit_price || item.silver_unit_price || item.gold_unit_price || 0,
            quantity: item.quantity,
            options,
          };
        }),
      }));

      const exportData: ExportData = {
        projectName: budget.project_name || 'Project',
        clientName: budget.project_name || 'Client', // Using project name as client for now
        meetingTitle: 'Product Options Review',
        consultantName: 'TFP Team',
        consultantRole: 'Furniture Consultant',
        consultantEmail: 'info@furniturepractice.com',
        consultantPhone: '+44 (0) 207 278 8622',
        sections,
      };

      // Call the API
      const response = await fetch('/api/export-pptx', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(exportData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to generate presentation');
      }

      // Download the file
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${budget.project_name || 'Project'}_Product_Options.pptx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Export error:', err);
      alert(err instanceof Error ? err.message : 'Failed to export presentation');
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center">
        <div className="flex items-center gap-3 text-gray-500">
          <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          Loading options board...
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700">
          <p className="font-medium">Error loading options board</p>
          <p className="text-sm mt-1">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          {/* Breadcrumb Navigation */}
          <div className="flex items-center gap-2 mb-2">
            <Link
              href="/"
              className="p-1.5 rounded-md hover:bg-gray-100 transition-colors"
              title="Dashboard"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" style={{ color: '#285742' }} viewBox="0 0 20 20" fill="currentColor">
                <path d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l.293.293a1 1 0 001.414-1.414l-7-7z" />
              </svg>
            </Link>
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-gray-300" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
            </svg>
            {budget?.project_id && (
              <>
                <Link
                  href={`/project/${budget.project_id}`}
                  className="text-sm font-medium transition-colors hover:opacity-80"
                  style={{ color: '#285742' }}
                >
                  {budget.project_name}
                </Link>
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-gray-300" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
                </svg>
              </>
            )}
            <Link
              href={`/budget/${budgetId}`}
              className="text-sm font-medium transition-colors hover:opacity-80"
              style={{ color: '#285742' }}
            >
              {budget?.name || 'Budget'}
            </Link>
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-gray-300" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
            </svg>
            <span className="text-sm text-gray-500">Product Options</span>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">
            {board?.name || 'Product Options'}
          </h1>
          <p className="text-gray-500 text-sm mt-1">
            Select products for each budget item
          </p>
        </div>

        <div className="flex items-center gap-4">
          {/* Completion Status */}
          <div className="text-right">
            <div className="text-sm text-gray-500">Progress</div>
            <div className="flex items-center gap-2">
              <div className="w-32 h-2 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-green-500 transition-all"
                  style={{ width: `${completionStatus.percentage}%` }}
                />
              </div>
              <span className="text-sm font-medium text-gray-700">
                {completionStatus.complete}/{completionStatus.total}
              </span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleExportPresentation}
              disabled={exporting || sortedSections.length === 0}
              className="px-4 py-2 text-sm font-medium border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              title={sortedSections.length === 0 ? 'No items to export' : 'Export presentation'}
            >
              <span className="flex items-center gap-2">
                {exporting ? (
                  <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                )}
                {exporting ? 'Exporting...' : 'Export Presentation'}
              </span>
            </button>
            <button
              type="button"
              onClick={generateQuoteFromOptions}
              disabled={!allPreferredSelected || saving}
              className="px-4 py-2 text-sm font-medium text-white rounded-md disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ backgroundColor: '#0D5C4B' }}
              title={allPreferredSelected ? 'Generate quote from selections' : 'Select all preferred options first'}
            >
              <span className="flex items-center gap-2">
                {saving ? (
                  <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                )}
                Generate Quote
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Items by Section */}
      {sortedSections.map(([sectionName, items]) => (
        <div key={sectionName} className="mb-8">
          <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-green-500"></span>
            {sectionName}
            <span className="text-sm font-normal text-gray-500">({items.length} items)</span>
          </h2>

          {items.map(item => (
            <OptionsRow
              key={item.id}
              item={item}
              currency={budget?.currency || 'GBP'}
              onUpdate={updateProductOption}
              onSetPreferred={setPreferredOption}
              onUploadImage={uploadProductImage}
            />
          ))}
        </div>
      ))}

      {/* Empty State */}
      {budgetItems.length === 0 && (
        <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gray-100 flex items-center justify-center">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-gray-700 mb-2">No Budget Items</h3>
          <p className="text-sm text-gray-500 mb-4">
            This budget doesn&apos;t have any items yet. Add items to the budget first.
          </p>
          <Link
            href={`/budget/${budgetId}`}
            className="inline-flex items-center px-4 py-2 text-sm font-medium text-white rounded-md"
            style={{ backgroundColor: '#0D5C4B' }}
          >
            Go to Budget
          </Link>
        </div>
      )}

      {/* Saving Indicator */}
      {saving && (
        <div className="fixed bottom-4 right-4 bg-gray-800 text-white px-4 py-2 rounded-lg shadow-lg flex items-center gap-2">
          <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          Saving...
        </div>
      )}
    </div>
  );
}

export default OptionsBoard;
