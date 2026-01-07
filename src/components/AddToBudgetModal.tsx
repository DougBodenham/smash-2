'use client';

import { useState, useEffect, useMemo } from 'react';
import { TFPLoader } from '@/components/TFPLoader';
import { useBudgetFromAnalysis, AnalysisItem } from '@/hooks/useBudgetFromAnalysis';
import { mapAnalysisResultsToBudget, getAllBudgetTypologies } from '@/config/typologyMapping';
import type { Budget, BudgetSection } from '@/types/database';

interface AddToBudgetModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
  jobName: string;
  floorPlanId?: string;
  items: AnalysisItem[];
  onSuccess?: (budgetId: string, sectionId: string) => void;
}

type MergeMode = 'replace' | 'merge' | 'append';
type Step = 'select' | 'review' | 'processing' | 'success' | 'error';

export function AddToBudgetModal({
  isOpen,
  onClose,
  projectId,
  jobName,
  floorPlanId,
  items,
  onSuccess,
}: AddToBudgetModalProps) {
  const {
    addAnalysisToBudget,
    previewMapping,
    fetchProjectBudgets,
    fetchBudgetSections,
    fetchSectionItems,
    isProcessing,
    error: hookError,
  } = useBudgetFromAnalysis();

  // State
  const [step, setStep] = useState<Step>('select');
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [sections, setSections] = useState<BudgetSection[]>([]);
  const [sectionItemCounts, setSectionItemCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  // Selection state
  const [selectedBudgetId, setSelectedBudgetId] = useState<string>('new');
  const [selectedSectionId, setSelectedSectionId] = useState<string>('new');
  const [newSectionName, setNewSectionName] = useState(jobName);
  const [mergeMode, setMergeMode] = useState<MergeMode>('replace');

  // Unmapped items state
  const [unmappedTypologies, setUnmappedTypologies] = useState<Record<string, string>>({});

  // Result state
  const [result, setResult] = useState<{
    itemsAdded: number;
    itemsUpdated: number;
    budgetId: string;
    sectionId: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Calculate mapping preview
  const mappingPreview = useMemo(() => {
    return previewMapping(items);
  }, [items, previewMapping]);

  // Load budgets on open
  useEffect(() => {
    if (isOpen && projectId) {
      loadBudgets();
    }
  }, [isOpen, projectId]);

  // Load sections when budget changes
  useEffect(() => {
    if (selectedBudgetId && selectedBudgetId !== 'new') {
      loadSections(selectedBudgetId);
    } else {
      setSections([]);
      setSectionItemCounts({});
    }
  }, [selectedBudgetId]);

  // Reset state when modal opens
  useEffect(() => {
    if (isOpen) {
      setStep('select');
      setSelectedBudgetId('new');
      setSelectedSectionId('new');
      setNewSectionName(jobName);
      setMergeMode('replace');
      setResult(null);
      setError(null);
      setUnmappedTypologies({});
    }
  }, [isOpen, jobName]);

  async function loadBudgets() {
    setLoading(true);
    const data = await fetchProjectBudgets(projectId);
    setBudgets(data);

    // If there's a budget, select the first one
    if (data.length > 0) {
      setSelectedBudgetId(data[0].id);
    }
    setLoading(false);
  }

  async function loadSections(budgetId: string) {
    const data = await fetchBudgetSections(budgetId);
    setSections(data);

    // Load item counts for each section
    const counts: Record<string, number> = {};
    for (const section of data) {
      const items = await fetchSectionItems(section.id);
      counts[section.id] = items.length;
    }
    setSectionItemCounts(counts);
  }

  function handleBudgetChange(value: string) {
    setSelectedBudgetId(value);
    setSelectedSectionId('new');
  }

  function handleContinueToReview() {
    // Check if there are unmapped items
    if (mappingPreview.unmapped.length > 0) {
      setStep('review');
    } else {
      handleAddToBudget();
    }
  }

  async function handleAddToBudget() {
    setStep('processing');
    setError(null);

    // Apply manual mappings to unmapped items
    const finalItems = items.map((item) => {
      if (unmappedTypologies[item.typology]) {
        return { ...item, typology: unmappedTypologies[item.typology] };
      }
      return item;
    });

    const result = await addAnalysisToBudget({
      projectId,
      budgetId: selectedBudgetId,
      sectionId: selectedSectionId,
      sectionName: selectedSectionId === 'new' ? newSectionName : undefined,
      items: finalItems,
      mode: mergeMode,
      floorPlanId,
    });

    if (result.success) {
      setResult({
        itemsAdded: result.itemsAdded,
        itemsUpdated: result.itemsUpdated,
        budgetId: result.budgetId,
        sectionId: result.sectionId,
      });
      setStep('success');
    } else {
      setError(result.error || 'Failed to add items to budget');
      setStep('error');
    }
  }

  function handleViewBudget() {
    if (result) {
      onSuccess?.(result.budgetId, result.sectionId);
    }
    onClose();
  }

  if (!isOpen) return null;

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const uniqueTypologies = items.length;
  const hasExistingSection = selectedSectionId !== 'new' && sectionItemCounts[selectedSectionId] > 0;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex min-h-full items-center justify-center p-4">
        {/* Backdrop */}
        <div
          className="fixed inset-0 bg-black/50 transition-opacity"
          onClick={onClose}
        />

        {/* Modal */}
        <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-lg transform transition-all">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
            <h2 className="text-xl font-semibold text-gray-900">
              {step === 'select' && 'Add Analysis to Budget'}
              {step === 'review' && 'Review Unmapped Items'}
              {step === 'processing' && 'Adding to Budget...'}
              {step === 'success' && 'Added Successfully'}
              {step === 'error' && 'Error'}
            </h2>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 transition-colors"
            >
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Content */}
          <div className="px-6 py-4">
            {/* Selection Step */}
            {step === 'select' && (
              <div className="space-y-6">
                {/* Summary */}
                <div className="bg-gray-50 rounded-lg p-4">
                  <p className="text-sm text-gray-600">Floor Plan: <span className="font-medium text-gray-900">{jobName}</span></p>
                  <p className="text-sm text-gray-600 mt-1">
                    Items detected: <span className="font-medium text-gray-900">{totalItems} items</span> across <span className="font-medium text-gray-900">{uniqueTypologies} typologies</span>
                  </p>
                  {mappingPreview.unmapped.length > 0 && (
                    <p className="text-sm text-amber-600 mt-1">
                      {mappingPreview.unmapped.length} item(s) need manual mapping
                    </p>
                  )}
                </div>

                {loading ? (
                  <div className="flex justify-center py-8">
                    <TFPLoader size="md" variant="rotate" />
                  </div>
                ) : (
                  <>
                    {/* Budget Selection */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Select Budget
                      </label>
                      <select
                        value={selectedBudgetId}
                        onChange={(e) => handleBudgetChange(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                      >
                        <option value="new">+ Create New Budget</option>
                        {budgets.length > 0 && <option disabled>───────────────</option>}
                        {budgets.map((budget) => (
                          <option key={budget.id} value={budget.id}>
                            {budget.name} ({budget.status}) - v{budget.version}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Section Selection */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Target Section
                      </label>
                      {selectedBudgetId === 'new' ? (
                        <input
                          type="text"
                          value={newSectionName}
                          onChange={(e) => setNewSectionName(e.target.value)}
                          placeholder="Section name"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                        />
                      ) : (
                        <select
                          value={selectedSectionId}
                          onChange={(e) => setSelectedSectionId(e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                        >
                          <option value="new">+ Create New Section: "{newSectionName}"</option>
                          {sections.length > 0 && <option disabled>───────────────</option>}
                          {sections.map((section) => (
                            <option key={section.id} value={section.id}>
                              {section.name} {sectionItemCounts[section.id] > 0 ? `(${sectionItemCounts[section.id]} items)` : '(empty)'}
                            </option>
                          ))}
                        </select>
                      )}
                      {selectedSectionId === 'new' && selectedBudgetId !== 'new' && (
                        <input
                          type="text"
                          value={newSectionName}
                          onChange={(e) => setNewSectionName(e.target.value)}
                          placeholder="New section name"
                          className="mt-2 w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                        />
                      )}
                    </div>

                    {/* Merge Mode (only if existing section has items) */}
                    {hasExistingSection && (
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Existing items in section:
                        </label>
                        <div className="space-y-2">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="mergeMode"
                              value="replace"
                              checked={mergeMode === 'replace'}
                              onChange={() => setMergeMode('replace')}
                              className="text-green-600 focus:ring-green-500"
                            />
                            <span className="text-sm text-gray-700">Replace all items in section</span>
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="mergeMode"
                              value="merge"
                              checked={mergeMode === 'merge'}
                              onChange={() => setMergeMode('merge')}
                              className="text-green-600 focus:ring-green-500"
                            />
                            <span className="text-sm text-gray-700">Merge with existing (add quantities)</span>
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="mergeMode"
                              value="append"
                              checked={mergeMode === 'append'}
                              onChange={() => setMergeMode('append')}
                              className="text-green-600 focus:ring-green-500"
                            />
                            <span className="text-sm text-gray-700">Add as new items (keep existing)</span>
                          </label>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* Review Unmapped Step */}
            {step === 'review' && (
              <div className="space-y-4">
                <p className="text-sm text-gray-600">
                  The following items couldn't be automatically mapped to budget typologies.
                  Please select the correct mapping or skip them.
                </p>

                <div className="max-h-64 overflow-y-auto space-y-3">
                  {mappingPreview.unmapped.map((item, index) => (
                    <div key={index} className="bg-gray-50 rounded-lg p-3">
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <p className="text-sm font-medium text-gray-900">{item.aiTypology}</p>
                          <p className="text-xs text-gray-500">Quantity: {item.quantity}</p>
                        </div>
                      </div>
                      <select
                        value={unmappedTypologies[item.aiTypology] || ''}
                        onChange={(e) => setUnmappedTypologies({
                          ...unmappedTypologies,
                          [item.aiTypology]: e.target.value,
                        })}
                        className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:ring-2 focus:ring-green-500 focus:border-green-500"
                      >
                        <option value="">Skip this item</option>
                        {getAllBudgetTypologies().map((typology) => (
                          <option key={typology} value={typology}>{typology}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Processing Step */}
            {step === 'processing' && (
              <div className="text-center py-8">
                <TFPLoader size="lg" variant="rotate" message="Adding items to budget..." />
              </div>
            )}

            {/* Success Step */}
            {step === 'success' && result && (
              <div className="text-center py-6">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-green-100 flex items-center justify-center">
                  <svg className="w-8 h-8 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Items Added Successfully</h3>
                <p className="text-gray-600">
                  {result.itemsAdded > 0 && <span>{result.itemsAdded} items added</span>}
                  {result.itemsAdded > 0 && result.itemsUpdated > 0 && <span>, </span>}
                  {result.itemsUpdated > 0 && <span>{result.itemsUpdated} items updated</span>}
                </p>
              </div>
            )}

            {/* Error Step */}
            {step === 'error' && (
              <div className="text-center py-6">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-100 flex items-center justify-center">
                  <svg className="w-8 h-8 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Error</h3>
                <p className="text-red-600">{error || hookError}</p>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-200 bg-gray-50 rounded-b-xl">
            {step === 'select' && (
              <>
                <button
                  onClick={onClose}
                  className="px-4 py-2 text-gray-700 font-medium rounded-lg hover:bg-gray-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleContinueToReview}
                  disabled={loading || (!newSectionName && selectedSectionId === 'new')}
                  className="px-4 py-2 text-white font-medium rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{ backgroundColor: '#285742' }}
                >
                  {mappingPreview.unmapped.length > 0 ? 'Review & Add' : 'Add to Budget'}
                </button>
              </>
            )}

            {step === 'review' && (
              <>
                <button
                  onClick={() => setStep('select')}
                  className="px-4 py-2 text-gray-700 font-medium rounded-lg hover:bg-gray-100 transition-colors"
                >
                  Back
                </button>
                <button
                  onClick={handleAddToBudget}
                  className="px-4 py-2 text-white font-medium rounded-lg transition-colors"
                  style={{ backgroundColor: '#285742' }}
                >
                  Continue
                </button>
              </>
            )}

            {step === 'success' && (
              <>
                <button
                  onClick={onClose}
                  className="px-4 py-2 text-gray-700 font-medium rounded-lg hover:bg-gray-100 transition-colors"
                >
                  Close
                </button>
                <button
                  onClick={handleViewBudget}
                  className="px-4 py-2 text-white font-medium rounded-lg transition-colors"
                  style={{ backgroundColor: '#285742' }}
                >
                  View Budget
                </button>
              </>
            )}

            {step === 'error' && (
              <>
                <button
                  onClick={() => setStep('select')}
                  className="px-4 py-2 text-gray-700 font-medium rounded-lg hover:bg-gray-100 transition-colors"
                >
                  Try Again
                </button>
                <button
                  onClick={onClose}
                  className="px-4 py-2 text-white font-medium rounded-lg transition-colors"
                  style={{ backgroundColor: '#285742' }}
                >
                  Close
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default AddToBudgetModal;
