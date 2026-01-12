'use client';

import { useEffect, useRef } from 'react';
import { ProductGallery } from './ProductGallery';
import type { CenshareProduct } from './ProductCard';

interface ProductGalleryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (product: CenshareProduct) => void;
  initialCategory?: string; // Pre-filter by budget item category
}

export function ProductGalleryModal({
  isOpen,
  onClose,
  onSelect,
  initialCategory,
}: ProductGalleryModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);

  // Close on escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      return () => document.removeEventListener('keydown', handleEscape);
    }
  }, [isOpen, onClose]);

  // Prevent body scroll when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = '';
      };
    }
  }, [isOpen]);

  const handleProductSelect = (product: CenshareProduct) => {
    onSelect(product);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60"
        onClick={onClose}
      />

      {/* Modal */}
      <div
        ref={modalRef}
        className="relative bg-white rounded-xl shadow-2xl w-full max-w-7xl h-[90vh] mx-4 overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="flex-shrink-0 px-6 py-4 border-b border-gray-200 bg-white">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold" style={{ color: '#100c08' }}>
                Select Product
              </h2>
              <p className="text-sm text-gray-500 mt-0.5">
                Browse the TFP product catalogue to find a product
                {initialCategory && (
                  <span className="ml-1 text-green-600">
                    (filtered to {initialCategory})
                  </span>
                )}
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-gray-100 transition-colors"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-5 w-5 text-gray-500"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                  clipRule="evenodd"
                />
              </svg>
            </button>
          </div>
        </div>

        {/* Gallery Content */}
        <div className="flex-1 overflow-hidden">
          <ProductGallery
            initialFilters={initialCategory ? { category: [initialCategory] } : {}}
            onSelect={handleProductSelect}
            selectionMode="single"
            pageSize={20}
          />
        </div>
      </div>
    </div>
  );
}

export default ProductGalleryModal;
