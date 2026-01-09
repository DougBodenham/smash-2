'use client';

import { useState, useEffect } from 'react';
import { TFPLoader } from '@/components/TFPLoader';
import {
  SCENE_STYLES,
  type SceneStyle,
  urlToBase64,
  prepareProductsForGeneration,
  type GenerateSceneResponse,
} from '@/lib/sceneGeneratorHelpers';
import type { LineItemRow } from '@/types/quote';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  subheadingTitle: string;
  contextImageUrl: string;
  products: LineItemRow[];
  quoteId: string;
  subheadingId: string;
}

type ModalStep = 'preview' | 'generating' | 'result';

export function GenerateSceneModal({
  isOpen,
  onClose,
  subheadingTitle,
  contextImageUrl,
  products,
  quoteId,
  subheadingId,
}: Props) {
  const [step, setStep] = useState<ModalStep>('preview');
  const [style, setStyle] = useState<SceneStyle>('modern-office');
  const [includeFabrics, setIncludeFabrics] = useState(true);
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Reset state when modal opens
  useEffect(() => {
    if (isOpen) {
      setStep('preview');
      setStyle('modern-office');
      setIncludeFabrics(true);
      setGeneratedImageUrl(null);
      setError(null);
    }
  }, [isOpen]);

  const handleGenerate = async () => {
    setStep('generating');
    setError(null);

    try {
      // Convert context image to base64
      const contextImageBase64 = await urlToBase64(contextImageUrl);
      if (!contextImageBase64) {
        throw new Error('Failed to load context image');
      }

      // Prepare products with base64 images
      const preparedProducts = await prepareProductsForGeneration(products);

      // Call API
      const response = await fetch('/api/generate-room-scene', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contextImageBase64,
          products: preparedProducts,
          style,
          includeFabrics,
          quoteId,
          subheadingId,
        }),
      });

      const result: GenerateSceneResponse = await response.json();

      if (result.success && result.imageUrl) {
        setGeneratedImageUrl(result.imageUrl);
        setStep('result');
      } else {
        setError(result.error || 'Failed to generate scene');
        setStep('preview');
      }
    } catch (err) {
      console.error('Generation error:', err);
      setError(err instanceof Error ? err.message : 'An error occurred');
      setStep('preview');
    }
  };

  const handleDownload = () => {
    if (!generatedImageUrl) return;

    const link = document.createElement('a');
    link.href = generatedImageUrl;
    link.download = `${subheadingTitle.replace(/[^a-zA-Z0-9]/g, '_')}_scene.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleRegenerate = () => {
    setStep('preview');
    setGeneratedImageUrl(null);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl mx-4 max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b flex-shrink-0">
          <h2 className="text-lg font-semibold text-gray-900">
            {step === 'result' ? 'Generated Room Scene' : 'Generate Room Scene'}
          </h2>
          <button
            onClick={onClose}
            className="p-1 text-gray-400 hover:text-gray-600 rounded"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-4 overflow-y-auto flex-1">
          {/* Step 1: Preview */}
          {step === 'preview' && (
            <div className="space-y-6">
              <div>
                <p className="text-sm text-gray-600 mb-2">
                  Section: <strong>{subheadingTitle}</strong>
                </p>
              </div>

              {error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                  {error}
                </div>
              )}

              <div className="flex gap-6">
                {/* Context image */}
                <div className="flex-shrink-0">
                  <p className="text-xs font-medium text-gray-500 mb-2">Context Image</p>
                  <img
                    src={contextImageUrl}
                    alt="Floor plan context"
                    className="w-32 h-32 object-cover rounded border"
                  />
                </div>

                {/* Products list */}
                <div className="flex-1">
                  <p className="text-xs font-medium text-gray-500 mb-2">
                    Products to include ({products.length})
                  </p>
                  <div className="max-h-40 overflow-y-auto space-y-2">
                    {products.map((product) => (
                      <div key={product.id} className="flex items-center gap-2 text-sm">
                        <span className="text-green-600">✓</span>
                        <span className="truncate">{product.productName || 'Unnamed product'}</span>
                        {product.image && (
                          <img src={product.image} alt="" className="w-6 h-6 object-cover rounded" />
                        )}
                        {product.fabricImage && (
                          <img src={product.fabricImage} alt="" className="w-6 h-6 object-cover rounded" />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Style selector */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Style
                </label>
                <select
                  value={style}
                  onChange={(e) => setStyle(e.target.value as SceneStyle)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  {SCENE_STYLES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Include fabrics option */}
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeFabrics}
                  onChange={(e) => setIncludeFabrics(e.target.checked)}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-sm text-gray-700">Include fabric/finish details</span>
              </label>
            </div>
          )}

          {/* Step 2: Generating */}
          {step === 'generating' && (
            <div className="py-12 text-center">
              <TFPLoader size="lg" message="Generating room scene..." />
              <p className="text-sm text-gray-500 mt-4">
                This may take 30-60 seconds
              </p>
            </div>
          )}

          {/* Step 3: Result */}
          {step === 'result' && generatedImageUrl && (
            <div className="space-y-4">
              <div className="rounded-lg overflow-hidden border">
                <img
                  src={generatedImageUrl}
                  alt="Generated room scene"
                  className="w-full"
                />
              </div>
              <div className="text-sm text-gray-600">
                <p><strong>Section:</strong> {subheadingTitle}</p>
                <p><strong>Style:</strong> {SCENE_STYLES.find(s => s.value === style)?.label}</p>
                <p><strong>Products:</strong> {products.length} items</p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 px-6 py-4 border-t bg-gray-50 rounded-b-lg flex-shrink-0">
          {step === 'preview' && (
            <>
              <button
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-gray-700 hover:text-gray-900"
              >
                Cancel
              </button>
              <button
                onClick={handleGenerate}
                disabled={products.length === 0}
                className="px-4 py-2 text-sm font-medium text-white bg-[#285742] hover:bg-[#1e4332] rounded-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                  <path d="M5 2a1 1 0 011 1v1h1a1 1 0 010 2H6v1a1 1 0 01-2 0V6H3a1 1 0 010-2h1V3a1 1 0 011-1zm0 10a1 1 0 011 1v1h1a1 1 0 110 2H6v1a1 1 0 11-2 0v-1H3a1 1 0 110-2h1v-1a1 1 0 011-1zM12 2a1 1 0 01.967.744L14.146 7.2 17.5 9.134a1 1 0 010 1.732l-3.354 1.935-1.18 4.455a1 1 0 01-1.933 0L9.854 12.8 6.5 10.866a1 1 0 010-1.732l3.354-1.935 1.18-4.455A1 1 0 0112 2z" />
                </svg>
                Generate
              </button>
            </>
          )}

          {step === 'generating' && (
            <button
              onClick={() => setStep('preview')}
              className="px-4 py-2 text-sm font-medium text-gray-700 hover:text-gray-900"
            >
              Cancel
            </button>
          )}

          {step === 'result' && (
            <>
              <button
                onClick={handleDownload}
                className="px-4 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Download
              </button>
              <button
                onClick={handleRegenerate}
                className="px-4 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Regenerate
              </button>
              <button
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-white bg-[#285742] hover:bg-[#1e4332] rounded-lg"
              >
                Done
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
