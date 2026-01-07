'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { TFPLoader } from '@/components/TFPLoader';
import { matchVendor, cleanProductCode } from '@/lib/vendorMatcher';
import { ExtractedProduct, QuoteInfo } from '@/config/productCapturePrompts';
import { SUPPLIERS, getVendorDisplayName } from '@/config/suppliers';
import { PRODUCT_CATEGORIES } from '@/config/categories';

export interface ImportedLineItem extends ExtractedProduct {
  selected: boolean;
  matchedVendor: string | null;
  category: string;
}

interface SupplierQuoteImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportItems: (items: ImportedLineItem[], quoteInfo: QuoteInfo) => void;
}

type Step = 'upload' | 'processing' | 'review' | 'error';

export function SupplierQuoteImportModal({
  isOpen,
  onClose,
  onImportItems,
}: SupplierQuoteImportModalProps) {
  const [step, setStep] = useState<Step>('upload');
  const [files, setFiles] = useState<File[]>([]);
  const [pageImages, setPageImages] = useState<string[]>([]);
  const [lineItems, setLineItems] = useState<ImportedLineItem[]>([]);
  const [quoteInfo, setQuoteInfo] = useState<QuoteInfo>({});
  const [error, setError] = useState<string | null>(null);
  const [confidence, setConfidence] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [processingStatus, setProcessingStatus] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Reset state when modal opens
  useEffect(() => {
    if (isOpen) {
      setStep('upload');
      setFiles([]);
      setPageImages([]);
      setLineItems([]);
      setQuoteInfo({});
      setError(null);
      setConfidence('');
      setNotes('');
      setProcessingStatus('');
    }
  }, [isOpen]);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    if (selectedFiles.length === 0) return;

    setFiles(selectedFiles);

    // Convert files to base64 images
    const images: string[] = [];
    setProcessingStatus('Processing files...');

    for (const file of selectedFiles) {
      if (file.type === 'application/pdf') {
        // For PDF files, we need to convert to images client-side
        setProcessingStatus(`Converting ${file.name} to images...`);
        const pdfImages = await convertPdfToImages(file);
        images.push(...pdfImages);
      } else if (file.type.startsWith('image/')) {
        // For image files, convert directly to base64
        const base64 = await fileToBase64(file);
        images.push(base64);
      }
    }

    setPageImages(images);
    setProcessingStatus('');
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        // Extract just the base64 part (remove data URL prefix)
        const base64 = result.split(',')[1];
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const convertPdfToImages = async (file: File): Promise<string[]> => {
    // Dynamic import of pdfjs-dist
    const pdfjs = await import('pdfjs-dist');

    // Set up the worker
    pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;

    const images: string[] = [];

    for (let i = 1; i <= pdf.numPages; i++) {
      setProcessingStatus(`Converting page ${i} of ${pdf.numPages}...`);

      const page = await pdf.getPage(i);
      const scale = 1.5;
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d');
      if (!context) continue;

      canvas.width = viewport.width;
      canvas.height = viewport.height;

      await page.render({
        canvasContext: context,
        viewport,
      }).promise;

      // Convert to JPEG for smaller size
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      const base64 = dataUrl.split(',')[1];
      images.push(base64);
    }

    return images;
  };

  const handleAnalyze = async () => {
    if (pageImages.length === 0) return;

    setStep('processing');
    setError(null);
    setProcessingStatus(`Analyzing ${pageImages.length} page${pageImages.length > 1 ? 's' : ''}...`);

    try {
      const response = await fetch('/api/extract-supplier-quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          images: pageImages,
          mediaType: 'image/jpeg',
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to extract quote data');
      }

      // Map line items with vendor matching and selection state
      const mappedItems: ImportedLineItem[] = data.line_items.map(
        (item: ExtractedProduct) => {
          const vendorName = item.vendor_name || data.quote_info?.vendor_name;
          const vendorMatch = vendorName ? matchVendor(vendorName) : null;
          return {
            ...item,
            selected: true,
            matchedVendor: vendorMatch?.matched || null,
            category: guessCategory(item.description),
          };
        }
      );

      setLineItems(mappedItems);
      setQuoteInfo(data.quote_info || {});
      setConfidence(data.confidence || '');
      setNotes(data.notes || '');
      setStep('review');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to extract quote data');
      setStep('error');
    }
  };

  const guessCategory = (description: string): string => {
    if (!description) return 'Seating';
    const lower = description.toLowerCase();
    if (lower.includes('chair') || lower.includes('seat')) return 'Seating';
    if (lower.includes('desk') || lower.includes('workstation')) return 'Desks';
    if (lower.includes('table')) return 'Tables';
    if (lower.includes('storage') || lower.includes('pedestal') || lower.includes('cabinet'))
      return 'Storage';
    if (lower.includes('sofa') || lower.includes('lounge')) return 'Soft Seating';
    if (lower.includes('monitor') || lower.includes('arm')) return 'Accessories';
    return 'Seating';
  };

  const toggleItemSelection = (index: number) => {
    setLineItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, selected: !item.selected } : item))
    );
  };

  const selectAll = () => {
    setLineItems((prev) => prev.map((item) => ({ ...item, selected: true })));
  };

  const deselectAll = () => {
    setLineItems((prev) => prev.map((item) => ({ ...item, selected: false })));
  };

  const updateItem = (index: number, field: keyof ImportedLineItem, value: any) => {
    setLineItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    );
  };

  const handleImport = () => {
    const selectedItems = lineItems.filter((item) => item.selected);
    onImportItems(selectedItems, quoteInfo);
    onClose();
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex min-h-full items-center justify-center p-4">
        {/* Backdrop */}
        <div className="fixed inset-0 bg-black/50" onClick={onClose} />

        {/* Modal */}
        <div className="relative bg-white rounded-lg shadow-xl max-w-5xl w-full max-h-[90vh] overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b">
            <h2 className="text-lg font-semibold text-gray-900">
              Import Supplier Quote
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
          <div className="p-6 overflow-y-auto max-h-[calc(90vh-140px)]">
            {/* Step: Upload */}
            {step === 'upload' && (
              <div className="space-y-4">
                <p className="text-sm text-gray-600">
                  Upload a supplier quote PDF or image. Claude Vision will extract all line items
                  with pricing information.
                </p>

                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-gray-300 rounded-lg p-12 text-center cursor-pointer hover:border-gray-400 transition-colors"
                >
                  <div className="space-y-2">
                    <svg
                      className="mx-auto h-12 w-12 text-gray-400"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                      />
                    </svg>
                    <p className="text-gray-600 font-medium">
                      Click to select PDF or image files
                    </p>
                    <p className="text-sm text-gray-400">
                      Supports PDF, PNG, JPG (multi-page PDFs supported)
                    </p>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,image/*"
                    multiple
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                </div>

                {/* File list */}
                {files.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-gray-700">Selected Files:</h4>
                    {files.map((file, index) => (
                      <div
                        key={index}
                        className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                      >
                        <div className="flex items-center gap-3">
                          <svg
                            className="w-5 h-5 text-gray-400"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                            />
                          </svg>
                          <span className="text-sm text-gray-700">{file.name}</span>
                          <span className="text-xs text-gray-400">
                            ({Math.round(file.size / 1024)} KB)
                          </span>
                        </div>
                        <button
                          onClick={() => removeFile(index)}
                          className="text-gray-400 hover:text-red-500"
                        >
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </div>
                    ))}

                    {processingStatus && (
                      <p className="text-sm text-blue-600">{processingStatus}</p>
                    )}

                    {pageImages.length > 0 && (
                      <p className="text-sm text-green-600">
                        Ready: {pageImages.length} page{pageImages.length > 1 ? 's' : ''} to analyze
                      </p>
                    )}

                    <button
                      onClick={handleAnalyze}
                      disabled={pageImages.length === 0}
                      className="w-full py-3 px-4 bg-black text-white rounded-lg font-medium hover:bg-gray-800 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
                    >
                      Extract Quote Data with Claude Vision
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Step: Processing */}
            {step === 'processing' && (
              <div className="py-12">
                <TFPLoader size="lg" message={processingStatus || 'Extracting quote data...'} variant="rotate" />
              </div>
            )}

            {/* Step: Review */}
            {step === 'review' && (
              <div className="space-y-4">
                {/* Quote Info Summary */}
                {quoteInfo && Object.keys(quoteInfo).length > 0 && (
                  <div className="bg-gray-50 rounded-lg p-4">
                    <h4 className="text-sm font-medium text-gray-700 mb-2">Quote Information</h4>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                      {quoteInfo.quote_reference && (
                        <div>
                          <span className="text-gray-500">Reference:</span>
                          <span className="ml-2 font-medium">{quoteInfo.quote_reference}</span>
                        </div>
                      )}
                      {quoteInfo.vendor_name && (
                        <div>
                          <span className="text-gray-500">Vendor:</span>
                          <span className="ml-2 font-medium">{quoteInfo.vendor_name}</span>
                        </div>
                      )}
                      {quoteInfo.quote_date && (
                        <div>
                          <span className="text-gray-500">Date:</span>
                          <span className="ml-2 font-medium">{quoteInfo.quote_date}</span>
                        </div>
                      )}
                      {quoteInfo.total && (
                        <div>
                          <span className="text-gray-500">Total:</span>
                          <span className="ml-2 font-medium">
                            {quoteInfo.currency || 'GBP'} {quoteInfo.total.toLocaleString()}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-medium text-gray-900">
                      {lineItems.length} Line Item{lineItems.length !== 1 ? 's' : ''} Found
                    </h3>
                    {confidence && (
                      <p className="text-sm text-gray-500">
                        Confidence: <span className="capitalize">{confidence}</span>
                      </p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={selectAll}
                      className="text-sm text-blue-600 hover:text-blue-800"
                    >
                      Select All
                    </button>
                    <span className="text-gray-300">|</span>
                    <button
                      onClick={deselectAll}
                      className="text-sm text-blue-600 hover:text-blue-800"
                    >
                      Deselect All
                    </button>
                    <span className="text-gray-300">|</span>
                    <button
                      onClick={() => setStep('upload')}
                      className="text-sm text-blue-600 hover:text-blue-800"
                    >
                      Try Different File
                    </button>
                  </div>
                </div>

                {notes && (
                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 text-sm text-yellow-800">
                    {notes}
                  </div>
                )}

                {lineItems.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    No line items could be extracted from this quote.
                    Try a clearer PDF or image.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="w-10 px-3 py-3 text-left">
                            <span className="sr-only">Select</span>
                          </th>
                          <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                            Code
                          </th>
                          <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                            Description
                          </th>
                          <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                            Vendor
                          </th>
                          <th className="px-3 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                            Qty
                          </th>
                          <th className="px-3 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                            List Price
                          </th>
                          <th className="px-3 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                            Discount
                          </th>
                          <th className="px-3 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                            Net Price
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {lineItems.map((item, index) => (
                          <tr
                            key={index}
                            className={item.selected ? 'bg-blue-50/30' : ''}
                          >
                            <td className="px-3 py-2">
                              <input
                                type="checkbox"
                                checked={item.selected}
                                onChange={() => toggleItemSelection(index)}
                                className="h-4 w-4 rounded border-gray-300 text-blue-600"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="text"
                                value={item.product_code}
                                onChange={(e) =>
                                  updateItem(index, 'product_code', e.target.value)
                                }
                                className="w-28 px-2 py-1 text-sm border border-gray-200 rounded"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="text"
                                value={item.description}
                                onChange={(e) =>
                                  updateItem(index, 'description', e.target.value)
                                }
                                className="w-full min-w-48 px-2 py-1 text-sm border border-gray-200 rounded"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <select
                                value={item.matchedVendor || ''}
                                onChange={(e) =>
                                  updateItem(index, 'matchedVendor', e.target.value || null)
                                }
                                className="w-36 px-2 py-1 text-sm border border-gray-200 rounded"
                              >
                                <option value="">Select...</option>
                                {SUPPLIERS.map((s) => (
                                  <option key={s} value={s}>
                                    {getVendorDisplayName(s)}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="px-3 py-2 text-right">
                              <input
                                type="number"
                                min="1"
                                value={item.quantity}
                                onChange={(e) =>
                                  updateItem(index, 'quantity', parseInt(e.target.value) || 1)
                                }
                                className="w-16 px-2 py-1 text-sm border border-gray-200 rounded text-right"
                              />
                            </td>
                            <td className="px-3 py-2 text-right">
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={item.list_price}
                                onChange={(e) =>
                                  updateItem(index, 'list_price', parseFloat(e.target.value) || 0)
                                }
                                className="w-24 px-2 py-1 text-sm border border-gray-200 rounded text-right"
                              />
                            </td>
                            <td className="px-3 py-2 text-right">
                              <input
                                type="number"
                                min="0"
                                max="100"
                                value={item.discount_percent}
                                onChange={(e) =>
                                  updateItem(
                                    index,
                                    'discount_percent',
                                    parseFloat(e.target.value) || 0
                                  )
                                }
                                className="w-16 px-2 py-1 text-sm border border-gray-200 rounded text-right"
                              />
                            </td>
                            <td className="px-3 py-2 text-right text-sm text-gray-700">
                              {(
                                item.list_price *
                                (1 - item.discount_percent / 100)
                              ).toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Step: Error */}
            {step === 'error' && (
              <div className="py-8 text-center">
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-red-100 mb-4">
                  <svg className="w-8 h-8 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">Extraction Failed</h3>
                <p className="text-gray-600 mb-6">{error}</p>
                <button
                  onClick={() => setStep('upload')}
                  className="px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800"
                >
                  Try Again
                </button>
              </div>
            )}
          </div>

          {/* Footer */}
          {step === 'review' && lineItems.length > 0 && (
            <div className="flex items-center justify-between p-4 border-t bg-gray-50">
              <p className="text-sm text-gray-600">
                {lineItems.filter((item) => item.selected).length} of {lineItems.length} items
                selected
              </p>
              <div className="flex gap-3">
                <button
                  onClick={onClose}
                  className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-100"
                >
                  Cancel
                </button>
                <button
                  onClick={handleImport}
                  disabled={lineItems.filter((item) => item.selected).length === 0}
                  className="px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800 disabled:bg-gray-300 disabled:cursor-not-allowed"
                >
                  Import {lineItems.filter((item) => item.selected).length} Item
                  {lineItems.filter((item) => item.selected).length !== 1 ? 's' : ''}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default SupplierQuoteImportModal;
