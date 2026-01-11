'use client';

import { useState, useRef } from 'react';
import Image from 'next/image';
import type { ProductOption, PriceTier, ProductOptionInput } from '@/types/productOptions';

interface ProductOptionCardProps {
  option: ProductOption | undefined;
  targetPrice: number | null;
  priceTier: PriceTier;
  isPreferred: boolean;
  currency?: string;
  onUpdate: (data: ProductOptionInput) => void;
  onSetPreferred: () => void;
  onUploadImage: (file: File) => void;
  readOnly?: boolean;
}

const tierColors: Record<PriceTier, { bg: string; border: string; label: string }> = {
  bronze: { bg: 'bg-amber-50', border: 'border-amber-200', label: 'OPTION 01' },
  silver: { bg: 'bg-gray-50', border: 'border-gray-200', label: 'OPTION 02' },
  gold: { bg: 'bg-yellow-50', border: 'border-yellow-200', label: 'OPTION 03' },
};

const currencySymbols: Record<string, string> = {
  GBP: '£',
  USD: '$',
  EUR: '€',
};

export function ProductOptionCard({
  option,
  targetPrice,
  priceTier,
  isPreferred,
  currency = 'GBP',
  onUpdate,
  onSetPreferred,
  onUploadImage,
  readOnly = false,
}: ProductOptionCardProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [localValues, setLocalValues] = useState({
    product_name: option?.product_name || '',
    manufacturer: option?.manufacturer || '',
    range_name: option?.range_name || '',
    unit_price: option?.unit_price?.toString() || '',
  });

  const currencySymbol = currencySymbols[currency] || '£';
  const colors = tierColors[priceTier];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.type.startsWith('image/')) {
      onUploadImage(file);
    }
    e.target.value = '';
  };

  const handleBlur = (field: keyof typeof localValues) => {
    const value = localValues[field];
    if (field === 'unit_price') {
      const numValue = parseFloat(value) || null;
      if (numValue !== option?.unit_price) {
        onUpdate({ unit_price: numValue });
      }
    } else {
      if (value !== option?.[field]) {
        onUpdate({ [field]: value || null });
      }
    }
  };

  const priceVariance = option?.unit_price && targetPrice
    ? option.unit_price - targetPrice
    : null;

  return (
    <div
      className={`rounded-lg border-2 ${
        isPreferred ? 'border-green-500 ring-2 ring-green-200' : colors.border
      } ${colors.bg} p-3 transition-all hover:shadow-md`}
    >
      {/* Image Area */}
      <div
        className="relative w-full aspect-square bg-white rounded-lg border border-gray-200 mb-3 overflow-hidden cursor-pointer group"
        onClick={() => !readOnly && fileInputRef.current?.click()}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
          disabled={readOnly}
        />

        {option?.image_url ? (
          <>
            <Image
              src={option.image_url}
              alt={option.product_name || 'Product'}
              fill
              className="object-contain p-2"
            />
            {!readOnly && (
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <span className="text-white text-sm font-medium">Change Image</span>
              </div>
            )}
          </>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-400">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            {!readOnly && <span className="text-xs">Click to upload</span>}
          </div>
        )}
      </div>

      {/* Product Details */}
      <div className="space-y-2">
        {readOnly ? (
          <>
            <p className="font-medium text-gray-900 text-sm truncate">
              {option?.product_name || 'No product selected'}
            </p>
            <p className="text-xs text-gray-500 truncate">
              {option?.manufacturer}{option?.range_name ? ` - ${option.range_name}` : ''}
            </p>
            {option?.unit_price && (
              <p className="font-semibold text-gray-900">
                {currencySymbol}{option.unit_price.toLocaleString()}
              </p>
            )}
          </>
        ) : (
          <>
            <input
              type="text"
              value={localValues.product_name}
              onChange={(e) => setLocalValues(prev => ({ ...prev, product_name: e.target.value }))}
              onBlur={() => handleBlur('product_name')}
              placeholder="Product name"
              className="w-full px-2 py-1.5 text-sm border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
            />
            <div className="flex gap-1">
              <input
                type="text"
                value={localValues.manufacturer}
                onChange={(e) => setLocalValues(prev => ({ ...prev, manufacturer: e.target.value }))}
                onBlur={() => handleBlur('manufacturer')}
                placeholder="Manufacturer"
                className="w-1/2 px-2 py-1.5 text-xs border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
              />
              <input
                type="text"
                value={localValues.range_name}
                onChange={(e) => setLocalValues(prev => ({ ...prev, range_name: e.target.value }))}
                onBlur={() => handleBlur('range_name')}
                placeholder="Range"
                className="w-1/2 px-2 py-1.5 text-xs border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
              />
            </div>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <span className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-500 text-sm">
                  {currencySymbol}
                </span>
                <input
                  type="number"
                  value={localValues.unit_price}
                  onChange={(e) => setLocalValues(prev => ({ ...prev, unit_price: e.target.value }))}
                  onBlur={() => handleBlur('unit_price')}
                  placeholder="0"
                  className="w-full pl-6 pr-2 py-1.5 text-sm border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
                />
              </div>
            </div>

            {/* Price Variance */}
            {priceVariance !== null && (
              <p className={`text-xs ${priceVariance > 0 ? 'text-red-600' : 'text-green-600'}`}>
                {priceVariance > 0 ? '+' : ''}{currencySymbol}{Math.abs(priceVariance).toLocaleString()} vs target
              </p>
            )}

            {/* Target Price Reference */}
            {targetPrice && (
              <p className="text-xs text-gray-400">
                Target: {currencySymbol}{targetPrice.toLocaleString()}
              </p>
            )}
          </>
        )}
      </div>

      {/* Action Row */}
      {!readOnly && (
        <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-200">
          <div className="flex gap-1">
            <button
              type="button"
              className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded"
              title="Search products (coming soon)"
              disabled
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            </button>
            <button
              type="button"
              className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded"
              title="Cycle alternatives (coming soon)"
              disabled
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </button>
          </div>

          <button
            type="button"
            onClick={onSetPreferred}
            className={`flex items-center gap-1.5 px-2 py-1 rounded text-xs font-medium transition-colors ${
              isPreferred
                ? 'bg-green-600 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-green-100 hover:text-green-700'
            }`}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-4 w-4"
              fill={isPreferred ? 'currentColor' : 'none'}
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            {isPreferred ? 'Preferred' : 'Select'}
          </button>
        </div>
      )}

      {/* Preferred Badge (read-only mode) */}
      {readOnly && isPreferred && (
        <div className="mt-3 pt-3 border-t border-green-200">
          <span className="inline-flex items-center gap-1 px-2 py-1 bg-green-600 text-white text-xs font-medium rounded">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M5 13l4 4L19 7" stroke="currentColor" strokeWidth={3} fill="none" />
            </svg>
            PREFERRED OPTION
          </span>
        </div>
      )}
    </div>
  );
}

export default ProductOptionCard;
