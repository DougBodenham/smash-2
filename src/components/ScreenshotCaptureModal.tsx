'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { TFPLoader } from '@/components/TFPLoader';
import { matchVendor, cleanProductCode, calculateNetPrice } from '@/lib/vendorMatcher';
import { ExtractedProduct } from '@/config/productCapturePrompts';
import { SUPPLIERS, getVendorDisplayName } from '@/config/suppliers';
import { PRODUCT_CATEGORIES } from '@/config/categories';

export interface CapturedProduct extends ExtractedProduct {
  selected: boolean;
  matchedVendor: string | null;
  category: string;
}

interface ScreenshotCaptureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddProducts: (products: CapturedProduct[]) => void;
}

type Step = 'capture' | 'processing' | 'review' | 'error';

export function ScreenshotCaptureModal({
  isOpen,
  onClose,
  onAddProducts,
}: ScreenshotCaptureModalProps) {
  const [step, setStep] = useState<Step>('capture');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<string>('image/png');
  const [products, setProducts] = useState<CapturedProduct[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [confidence, setConfidence] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const dropZoneRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Reset state when modal opens
  useEffect(() => {
    if (isOpen) {
      setStep('capture');
      setImagePreview(null);
      setImageBase64(null);
      setProducts([]);
      setError(null);
      setConfidence('');
      setNotes('');
    }
  }, [isOpen]);

  // Handle paste events
  useEffect(() => {
    if (!isOpen) return;

    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      for (const item of items) {
        if (item.type.startsWith('image/')) {
          e.preventDefault();
          const blob = item.getAsFile();
          if (blob) {
            handleImageFile(blob, item.type);
          }
          break;
        }
      }
    };

    document.addEventListener('paste', handlePaste);
    return () => document.removeEventListener('paste', handlePaste);
  }, [isOpen]);

  const handleImageFile = useCallback((file: File, mimeType?: string) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      setImagePreview(dataUrl);

      // Extract base64 without data URL prefix
      const base64 = dataUrl.split(',')[1];
      setImageBase64(base64);
      setMediaType(mimeType || file.type || 'image/png');
    };
    reader.readAsDataURL(file);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const file = e.dataTransfer.files[0];
      if (file && file.type.startsWith('image/')) {
        handleImageFile(file);
      }
    },
    [handleImageFile]
  );

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleImageFile(file);
    }
  };

  const handleAnalyze = async () => {
    if (!imageBase64) return;

    setStep('processing');
    setError(null);

    try {
      const response = await fetch('/api/capture-product', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64, mediaType }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to analyze image');
      }

      // Map products with vendor matching and selection state
      const mappedProducts: CapturedProduct[] = data.products.map((p: ExtractedProduct) => {
        const vendorMatch = p.vendor_name ? matchVendor(p.vendor_name) : null;
        return {
          ...p,
          selected: true,
          matchedVendor: vendorMatch?.matched || null,
          category: guessCategory(p.description),
        };
      });

      setProducts(mappedProducts);
      setConfidence(data.confidence || '');
      setNotes(data.notes || '');
      setStep('review');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to analyze image');
      setStep('error');
    }
  };

  const guessCategory = (description: string): string => {
    const lower = description.toLowerCase();
    if (lower.includes('chair') || lower.includes('seat')) return 'Seating';
    if (lower.includes('desk') || lower.includes('workstation')) return 'Desks';
    if (lower.includes('table')) return 'Tables';
    if (lower.includes('storage') || lower.includes('pedestal') || lower.includes('cabinet'))
      return 'Storage';
    if (lower.includes('sofa') || lower.includes('lounge')) return 'Soft Seating';
    if (lower.includes('monitor') || lower.includes('arm')) return 'Accessories';
    return 'Seating'; // Default
  };

  const toggleProductSelection = (index: number) => {
    setProducts((prev) =>
      prev.map((p, i) => (i === index ? { ...p, selected: !p.selected } : p))
    );
  };

  const updateProduct = (index: number, field: keyof CapturedProduct, value: any) => {
    setProducts((prev) =>
      prev.map((p, i) => (i === index ? { ...p, [field]: value } : p))
    );
  };

  const handleAddSelected = () => {
    const selectedProducts = products.filter((p) => p.selected);
    onAddProducts(selectedProducts);
    onClose();
  };

  const clearImage = () => {
    setImagePreview(null);
    setImageBase64(null);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex min-h-full items-center justify-center p-4">
        {/* Backdrop */}
        <div className="fixed inset-0 bg-black/50" onClick={onClose} />

        {/* Modal */}
        <div className="relative bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b">
            <h2 className="text-lg font-semibold text-gray-900">
              Capture Product from Screenshot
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
            {/* Step: Capture */}
            {step === 'capture' && (
              <div className="space-y-4">
                <p className="text-sm text-gray-600">
                  Paste a screenshot (Ctrl/Cmd+V) or drag & drop an image of a product page.
                  Claude Vision will extract product details automatically.
                </p>

                {!imagePreview ? (
                  <div
                    ref={dropZoneRef}
                    onDrop={handleDrop}
                    onDragOver={handleDragOver}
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
                          d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                        />
                      </svg>
                      <p className="text-gray-600 font-medium">
                        Paste screenshot or drop image here
                      </p>
                      <p className="text-sm text-gray-400">
                        or click to select a file
                      </p>
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleFileSelect}
                      className="hidden"
                    />
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="relative">
                      <img
                        src={imagePreview}
                        alt="Screenshot preview"
                        className="max-h-96 mx-auto rounded-lg border border-gray-200"
                      />
                      <button
                        onClick={clearImage}
                        className="absolute top-2 right-2 bg-white rounded-full p-1 shadow hover:bg-gray-100"
                      >
                        <svg className="w-5 h-5 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                    <button
                      onClick={handleAnalyze}
                      className="w-full py-3 px-4 bg-black text-white rounded-lg font-medium hover:bg-gray-800 transition-colors"
                    >
                      Analyze with Claude Vision
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Step: Processing */}
            {step === 'processing' && (
              <div className="py-12">
                <TFPLoader size="lg" message="Analyzing product..." variant="rotate" />
              </div>
            )}

            {/* Step: Review */}
            {step === 'review' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-medium text-gray-900">
                      {products.length} Product{products.length !== 1 ? 's' : ''} Found
                    </h3>
                    {confidence && (
                      <p className="text-sm text-gray-500">
                        Confidence: <span className="capitalize">{confidence}</span>
                      </p>
                    )}
                  </div>
                  <button
                    onClick={() => setStep('capture')}
                    className="text-sm text-blue-600 hover:text-blue-800"
                  >
                    Try Different Image
                  </button>
                </div>

                {notes && (
                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 text-sm text-yellow-800">
                    {notes}
                  </div>
                )}

                {products.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    No products could be extracted from this image.
                    Try a clearer screenshot or different image.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {products.map((product, index) => (
                      <div
                        key={index}
                        className={`border rounded-lg p-4 ${
                          product.selected ? 'border-blue-500 bg-blue-50/30' : 'border-gray-200'
                        }`}
                      >
                        <div className="flex items-start gap-4">
                          <input
                            type="checkbox"
                            checked={product.selected}
                            onChange={() => toggleProductSelection(index)}
                            className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                          />
                          <div className="flex-1 grid grid-cols-2 gap-4">
                            {/* Product Code */}
                            <div>
                              <label className="block text-xs font-medium text-gray-500 mb-1">
                                Product Code
                              </label>
                              <input
                                type="text"
                                value={product.product_code}
                                onChange={(e) =>
                                  updateProduct(index, 'product_code', e.target.value)
                                }
                                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                              />
                            </div>

                            {/* Vendor */}
                            <div>
                              <label className="block text-xs font-medium text-gray-500 mb-1">
                                Vendor
                              </label>
                              <select
                                value={product.matchedVendor || ''}
                                onChange={(e) =>
                                  updateProduct(index, 'matchedVendor', e.target.value || null)
                                }
                                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                              >
                                <option value="">
                                  {product.vendor_name || 'Select vendor...'}
                                </option>
                                {SUPPLIERS.map((s) => (
                                  <option key={s} value={s}>
                                    {getVendorDisplayName(s)}
                                  </option>
                                ))}
                              </select>
                            </div>

                            {/* Description */}
                            <div className="col-span-2">
                              <label className="block text-xs font-medium text-gray-500 mb-1">
                                Description
                              </label>
                              <input
                                type="text"
                                value={product.description}
                                onChange={(e) =>
                                  updateProduct(index, 'description', e.target.value)
                                }
                                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                              />
                            </div>

                            {/* Category */}
                            <div>
                              <label className="block text-xs font-medium text-gray-500 mb-1">
                                Category
                              </label>
                              <select
                                value={product.category}
                                onChange={(e) =>
                                  updateProduct(index, 'category', e.target.value)
                                }
                                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                              >
                                {PRODUCT_CATEGORIES.map((cat) => (
                                  <option key={cat} value={cat}>
                                    {cat}
                                  </option>
                                ))}
                              </select>
                            </div>

                            {/* Quantity */}
                            <div>
                              <label className="block text-xs font-medium text-gray-500 mb-1">
                                Quantity
                              </label>
                              <input
                                type="number"
                                min="1"
                                value={product.quantity}
                                onChange={(e) =>
                                  updateProduct(index, 'quantity', parseInt(e.target.value) || 1)
                                }
                                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                              />
                            </div>

                            {/* List Price */}
                            <div>
                              <label className="block text-xs font-medium text-gray-500 mb-1">
                                List Price ({product.currency || 'GBP'})
                              </label>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={product.list_price}
                                onChange={(e) =>
                                  updateProduct(index, 'list_price', parseFloat(e.target.value) || 0)
                                }
                                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                              />
                            </div>

                            {/* Discount */}
                            <div>
                              <label className="block text-xs font-medium text-gray-500 mb-1">
                                Discount %
                              </label>
                              <input
                                type="number"
                                min="0"
                                max="100"
                                value={product.discount_percent}
                                onChange={(e) =>
                                  updateProduct(
                                    index,
                                    'discount_percent',
                                    parseFloat(e.target.value) || 0
                                  )
                                }
                                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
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
                <h3 className="text-lg font-medium text-gray-900 mb-2">Analysis Failed</h3>
                <p className="text-gray-600 mb-6">{error}</p>
                <button
                  onClick={() => setStep('capture')}
                  className="px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800"
                >
                  Try Again
                </button>
              </div>
            )}
          </div>

          {/* Footer */}
          {step === 'review' && products.length > 0 && (
            <div className="flex items-center justify-between p-4 border-t bg-gray-50">
              <p className="text-sm text-gray-600">
                {products.filter((p) => p.selected).length} of {products.length} selected
              </p>
              <div className="flex gap-3">
                <button
                  onClick={onClose}
                  className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-100"
                >
                  Cancel
                </button>
                <button
                  onClick={handleAddSelected}
                  disabled={products.filter((p) => p.selected).length === 0}
                  className="px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800 disabled:bg-gray-300 disabled:cursor-not-allowed"
                >
                  Add {products.filter((p) => p.selected).length} Product
                  {products.filter((p) => p.selected).length !== 1 ? 's' : ''}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default ScreenshotCaptureModal;
