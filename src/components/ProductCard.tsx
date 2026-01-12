'use client';

import Image from 'next/image';

export interface CenshareProduct {
  id: string;
  asset_type: string | null;
  supplier: string | null;
  brand: string | null;
  item_name: string | null;
  description: string | null;
  tfp_product_code: string | null;
  supplier_product_code: string | null;
  product_category: string | null;
  product_range: string | null;
  image_1_url: string | null;
  image_2_url: string | null;
  image_3_url: string | null;
  image_4_url: string | null;
  image_5_url: string | null;
  image_6_url: string | null;
  chair_base_type: string | null;
  table_base_type: string | null;
  gpa_partner: boolean | null;
  estimated_lead_time_weeks: number | null;
  country_of_manufacture: string | null;
  list_price_gbp: number | null;
  net_price_gbp: number | null;
}

interface ProductCardProps {
  product: CenshareProduct;
  onSelect?: (product: CenshareProduct) => void;
  isSelected?: boolean;
  selectionMode?: 'single' | 'none';
}

export function ProductCard({ product, onSelect, isSelected, selectionMode = 'none' }: ProductCardProps) {
  const imageUrl = product.image_1_url;
  const isClickable = selectionMode !== 'none' && onSelect;

  const handleClick = () => {
    if (isClickable) {
      onSelect(product);
    }
  };

  return (
    <div
      onClick={handleClick}
      className={`
        bg-white rounded-lg shadow-sm border overflow-hidden transition-all duration-200
        ${isClickable ? 'cursor-pointer hover:shadow-md hover:border-green-300' : ''}
        ${isSelected ? 'ring-2 ring-green-500 border-green-500' : 'border-gray-200'}
      `}
    >
      {/* Image Container */}
      <div className="relative aspect-square bg-gray-100">
        {imageUrl ? (
          <Image
            src={imageUrl}
            alt={product.item_name || 'Product image'}
            fill
            className="object-cover"
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <svg
              className="w-16 h-16 text-gray-300"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
          </div>
        )}
        {/* GPA Partner Badge */}
        {product.gpa_partner && (
          <div className="absolute top-2 right-2 bg-green-600 text-white text-xs font-medium px-2 py-0.5 rounded">
            GPA
          </div>
        )}
        {/* Selection Indicator */}
        {isSelected && (
          <div className="absolute top-2 left-2 bg-green-500 text-white rounded-full p-1">
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                clipRule="evenodd"
              />
            </svg>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-3">
        {/* Category Badge */}
        {product.product_category && (
          <span className="inline-block text-xs font-medium text-gray-500 bg-gray-100 px-2 py-0.5 rounded mb-2">
            {product.product_category}
          </span>
        )}

        {/* Product Name */}
        <h3 className="font-medium text-gray-900 text-sm line-clamp-2 min-h-[2.5rem]">
          {product.item_name || 'Unnamed Product'}
        </h3>

        {/* Brand */}
        {product.brand && (
          <p className="text-xs text-gray-500 mt-1">{product.brand}</p>
        )}

        {/* Product Range */}
        {product.product_range && (
          <p className="text-xs text-gray-400 mt-0.5 truncate">{product.product_range}</p>
        )}

        {/* Price */}
        {product.list_price_gbp !== null && product.list_price_gbp > 0 && (
          <p className="text-sm font-semibold text-gray-900 mt-2">
            £{product.list_price_gbp.toLocaleString('en-GB', { minimumFractionDigits: 2 })}
          </p>
        )}

        {/* Lead Time */}
        {product.estimated_lead_time_weeks && (
          <p className="text-xs text-gray-400 mt-1">
            Lead time: {product.estimated_lead_time_weeks} weeks
          </p>
        )}
      </div>
    </div>
  );
}
