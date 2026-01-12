'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { ProductCard, CenshareProduct } from './ProductCard';

// Use any to bypass type checking for tables not yet in generated types
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

export interface ProductFilters {
  category?: string[];
  brand?: string[];
  chairBaseType?: string;
  tableBaseType?: string;
  gpaPartner?: boolean;
  maxLeadTime?: number;
  countryOfManufacture?: string;
  search?: string;
}

interface FilterOptions {
  categories: string[];
  brands: string[];
  chairBaseTypes: string[];
  tableBaseTypes: string[];
  countries: string[];
}

interface ProductGalleryProps {
  initialFilters?: ProductFilters;
  onSelect?: (product: CenshareProduct) => void;
  selectionMode?: 'single' | 'none';
  pageSize?: number;
}

export function ProductGallery({
  initialFilters = {},
  onSelect,
  selectionMode = 'none',
  pageSize = 24,
}: ProductGalleryProps) {
  const [products, setProducts] = useState<CenshareProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<ProductFilters>(initialFilters);
  const [filterOptions, setFilterOptions] = useState<FilterOptions>({
    categories: [],
    brands: [],
    chairBaseTypes: [],
    tableBaseTypes: [],
    countries: [],
  });
  const [selectedProduct, setSelectedProduct] = useState<CenshareProduct | null>(null);
  const [page, setPage] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [showFilters, setShowFilters] = useState(true);

  // Fetch filter options (distinct values)
  useEffect(() => {
    const fetchFilterOptions = async () => {
      try {
        // Fetch distinct categories
        const { data: catData } = await db
          .from('censhare_products')
          .select('product_category')
          .eq('asset_type', 'Product')
          .not('product_category', 'is', null)
          .order('product_category');

        const categories = [...new Set((catData || []).map((r: { product_category: string }) => r.product_category))].filter(Boolean);

        // Fetch distinct brands
        const { data: brandData } = await db
          .from('censhare_products')
          .select('brand')
          .eq('asset_type', 'Product')
          .not('brand', 'is', null)
          .order('brand');

        const brands = [...new Set((brandData || []).map((r: { brand: string }) => r.brand))].filter(Boolean);

        // Fetch distinct chair base types
        const { data: chairData } = await db
          .from('censhare_products')
          .select('chair_base_type')
          .eq('asset_type', 'Product')
          .not('chair_base_type', 'is', null)
          .order('chair_base_type');

        const chairBaseTypes = [...new Set((chairData || []).map((r: { chair_base_type: string }) => r.chair_base_type))].filter(Boolean);

        // Fetch distinct table base types
        const { data: tableData } = await db
          .from('censhare_products')
          .select('table_base_type')
          .eq('asset_type', 'Product')
          .not('table_base_type', 'is', null)
          .order('table_base_type');

        const tableBaseTypes = [...new Set((tableData || []).map((r: { table_base_type: string }) => r.table_base_type))].filter(Boolean);

        // Fetch distinct countries
        const { data: countryData } = await db
          .from('censhare_products')
          .select('country_of_manufacture')
          .eq('asset_type', 'Product')
          .not('country_of_manufacture', 'is', null)
          .order('country_of_manufacture');

        const countries = [...new Set((countryData || []).map((r: { country_of_manufacture: string }) => r.country_of_manufacture))].filter(Boolean);

        setFilterOptions({
          categories: categories as string[],
          brands: brands as string[],
          chairBaseTypes: chairBaseTypes as string[],
          tableBaseTypes: tableBaseTypes as string[],
          countries: countries as string[],
        });
      } catch (err) {
        console.error('Error fetching filter options:', err);
      }
    };

    fetchFilterOptions();
  }, []);

  // Fetch products
  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      let query = db
        .from('censhare_products')
        .select('*', { count: 'exact' })
        .eq('asset_type', 'Product');

      // Apply filters
      if (filters.category && filters.category.length > 0) {
        query = query.in('product_category', filters.category);
      }

      if (filters.brand && filters.brand.length > 0) {
        query = query.in('brand', filters.brand);
      }

      if (filters.chairBaseType) {
        query = query.eq('chair_base_type', filters.chairBaseType);
      }

      if (filters.tableBaseType) {
        query = query.eq('table_base_type', filters.tableBaseType);
      }

      if (filters.gpaPartner !== undefined) {
        query = query.eq('gpa_partner', filters.gpaPartner);
      }

      if (filters.maxLeadTime) {
        query = query.lte('estimated_lead_time_weeks', filters.maxLeadTime);
      }

      if (filters.countryOfManufacture) {
        query = query.eq('country_of_manufacture', filters.countryOfManufacture);
      }

      // Search filter
      if (filters.search && filters.search.trim()) {
        const searchTerm = `%${filters.search.trim()}%`;
        query = query.or(`item_name.ilike.${searchTerm},product_range.ilike.${searchTerm},supplier_product_code.ilike.${searchTerm}`);
      }

      // Pagination
      const from = page * pageSize;
      const to = from + pageSize - 1;
      query = query.range(from, to).order('item_name');

      const { data, error: queryError, count } = await query;

      if (queryError) throw queryError;

      setProducts(data || []);
      setTotalCount(count || 0);
    } catch (err) {
      console.error('Error fetching products:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch products');
    } finally {
      setLoading(false);
    }
  }, [filters, page, pageSize]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  // Reset page when filters change
  useEffect(() => {
    setPage(0);
  }, [filters]);

  const handleFilterChange = (key: keyof ProductFilters, value: unknown) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const handleCategoryToggle = (category: string) => {
    setFilters(prev => {
      const current = prev.category || [];
      const updated = current.includes(category)
        ? current.filter(c => c !== category)
        : [...current, category];
      return { ...prev, category: updated.length > 0 ? updated : undefined };
    });
  };

  const handleBrandToggle = (brand: string) => {
    setFilters(prev => {
      const current = prev.brand || [];
      const updated = current.includes(brand)
        ? current.filter(b => b !== brand)
        : [...current, brand];
      return { ...prev, brand: updated.length > 0 ? updated : undefined };
    });
  };

  const clearFilters = () => {
    setFilters({});
  };

  const handleProductSelect = (product: CenshareProduct) => {
    setSelectedProduct(product);
    onSelect?.(product);
  };

  const totalPages = Math.ceil(totalCount / pageSize);
  const hasActiveFilters = Object.values(filters).some(v =>
    v !== undefined && (Array.isArray(v) ? v.length > 0 : v !== '')
  );

  return (
    <div className="flex h-full">
      {/* Filter Sidebar */}
      <div className={`${showFilters ? 'w-72' : 'w-0'} flex-shrink-0 transition-all duration-300 overflow-hidden`}>
        <div className="w-72 h-full bg-white border-r border-gray-200 overflow-y-auto">
          <div className="p-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-gray-900">Filters</h2>
              {hasActiveFilters && (
                <button
                  onClick={clearFilters}
                  className="text-xs text-gray-500 hover:text-gray-700"
                >
                  Clear all
                </button>
              )}
            </div>

            {/* Search */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-1">Search</label>
              <input
                type="text"
                value={filters.search || ''}
                onChange={(e) => handleFilterChange('search', e.target.value || undefined)}
                placeholder="Search products..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500"
              />
            </div>

            {/* Category Filter */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">Category</label>
              <div className="max-h-48 overflow-y-auto space-y-1">
                {filterOptions.categories.map(category => (
                  <label key={category} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={(filters.category || []).includes(category)}
                      onChange={() => handleCategoryToggle(category)}
                      className="rounded border-gray-300 text-green-600 focus:ring-green-500"
                    />
                    <span className="text-sm text-gray-600">{category}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Brand Filter */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">Brand</label>
              <div className="max-h-48 overflow-y-auto space-y-1">
                {filterOptions.brands.slice(0, 20).map(brand => (
                  <label key={brand} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={(filters.brand || []).includes(brand)}
                      onChange={() => handleBrandToggle(brand)}
                      className="rounded border-gray-300 text-green-600 focus:ring-green-500"
                    />
                    <span className="text-sm text-gray-600 truncate">{brand}</span>
                  </label>
                ))}
                {filterOptions.brands.length > 20 && (
                  <p className="text-xs text-gray-400 pt-1">+{filterOptions.brands.length - 20} more</p>
                )}
              </div>
            </div>

            {/* Chair Base Type */}
            {filterOptions.chairBaseTypes.length > 0 && (
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-1">Chair Base Type</label>
                <select
                  value={filters.chairBaseType || ''}
                  onChange={(e) => handleFilterChange('chairBaseType', e.target.value || undefined)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500 bg-white"
                >
                  <option value="">All</option>
                  {filterOptions.chairBaseTypes.map(type => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Table Base Type */}
            {filterOptions.tableBaseTypes.length > 0 && (
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-1">Table Base Type</label>
                <select
                  value={filters.tableBaseType || ''}
                  onChange={(e) => handleFilterChange('tableBaseType', e.target.value || undefined)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500 bg-white"
                >
                  <option value="">All</option>
                  {filterOptions.tableBaseTypes.map(type => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>
            )}

            {/* GPA Partner Toggle */}
            <div className="mb-6">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filters.gpaPartner === true}
                  onChange={(e) => handleFilterChange('gpaPartner', e.target.checked ? true : undefined)}
                  className="rounded border-gray-300 text-green-600 focus:ring-green-500"
                />
                <span className="text-sm font-medium text-gray-700">GPA Partners Only</span>
              </label>
            </div>

            {/* Max Lead Time */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Max Lead Time (weeks)
              </label>
              <input
                type="number"
                value={filters.maxLeadTime || ''}
                onChange={(e) => handleFilterChange('maxLeadTime', e.target.value ? parseInt(e.target.value) : undefined)}
                placeholder="Any"
                min={1}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500"
              />
            </div>

            {/* Country of Manufacture */}
            {filterOptions.countries.length > 0 && (
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-1">Country of Manufacture</label>
                <select
                  value={filters.countryOfManufacture || ''}
                  onChange={(e) => handleFilterChange('countryOfManufacture', e.target.value || undefined)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500 bg-white"
                >
                  <option value="">All Countries</option>
                  {filterOptions.countries.map(country => (
                    <option key={country} value={country}>{country}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <div className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="p-2 rounded-lg hover:bg-gray-100 transition-colors"
              title={showFilters ? 'Hide filters' : 'Show filters'}
            >
              <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
              </svg>
            </button>
            <span className="text-sm text-gray-600">
              {loading ? 'Loading...' : `${totalCount.toLocaleString()} products`}
            </span>
            {hasActiveFilters && (
              <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full">
                Filtered
              </span>
            )}
          </div>
        </div>

        {/* Product Grid */}
        <div className="flex-1 overflow-y-auto p-4">
          {error && (
            <div className="bg-red-50 text-red-700 px-4 py-3 rounded-lg mb-4">
              {error}
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {[...Array(8)].map((_, i) => (
                <div key={i} className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden animate-pulse">
                  <div className="aspect-square bg-gray-200" />
                  <div className="p-3 space-y-2">
                    <div className="h-4 bg-gray-200 rounded w-1/3" />
                    <div className="h-4 bg-gray-200 rounded w-full" />
                    <div className="h-3 bg-gray-200 rounded w-2/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="text-center py-12">
              <svg className="w-16 h-16 text-gray-300 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
              </svg>
              <h3 className="text-lg font-medium text-gray-900 mb-1">No products found</h3>
              <p className="text-gray-500">Try adjusting your filters or search terms</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {products.map(product => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onSelect={handleProductSelect}
                  isSelected={selectedProduct?.id === product.id}
                  selectionMode={selectionMode}
                />
              ))}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-6 pb-4">
              <button
                onClick={() => setPage(p => Math.max(0, p - 1))}
                disabled={page === 0}
                className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
              >
                Previous
              </button>
              <span className="text-sm text-gray-600">
                Page {page + 1} of {totalPages}
              </span>
              <button
                onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
                disabled={page >= totalPages - 1}
                className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
              >
                Next
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
