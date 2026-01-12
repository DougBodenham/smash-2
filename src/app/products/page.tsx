'use client';

import Link from 'next/link';
import { ProductGallery } from '@/components/ProductGallery';

export default function ProductsPage() {
  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: '#f8f8f6' }}>
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="p-2 rounded-lg hover:bg-gray-100 transition-colors"
              title="Back to Dashboard"
            >
              <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
            </Link>
            <div>
              <h1 className="text-xl font-semibold" style={{ color: '#100c08' }}>
                Product Gallery
              </h1>
              <p className="text-sm text-gray-500">
                Browse and search the TFP product catalogue
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {/* TFP Logo */}
            <div className="flex items-center gap-2">
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-sm"
                style={{ backgroundColor: '#285742' }}
              >
                TFP
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Gallery */}
      <div className="flex-1 overflow-hidden">
        <ProductGallery
          selectionMode="none"
          pageSize={24}
        />
      </div>
    </div>
  );
}
