'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { pdf } from '@react-pdf/renderer';
import { QuoteData, QuoteRow, HeadingRow, SubheadingRow, LineItemRow, Address, TFPContact, PurchasingCurrency, SellingCurrency, TFPSubsidiary, OpsAdminPercent } from '@/types/quote';
import { QuotePDF } from './pdf/QuotePDF';
import { PRODUCT_CATEGORIES } from '@/config/categories';
import { SUPPLIERS, getVendorDisplayName } from '@/config/suppliers';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  useQuoteForJob,
  useCreateQuote,
  useSaveQuoteHeader,
  useSaveLineItems,
  useSuppliers,
  useUpdateJobTotals,
  type QuoteLineItem,
} from '@/hooks/useQuotes';
import { useJob, useSubsidiaries } from '@/hooks/useProjects';
import { hasLineItemPO, getPOForLineItem } from '@/data/poStore';
import { syncHeadingToJob } from '@/data/scheduleStore';
import { POPreviewModal } from './POPreviewModal';
import { SortableList, SortableRow, DragHandle, DragHandleCell } from './dnd';
import { arrayMove } from '@dnd-kit/sortable';
import { Portal } from './Portal';
import { ScreenshotCaptureModal, CapturedProduct } from './ScreenshotCaptureModal';
import { SupplierQuoteImportModal, ImportedLineItem } from './SupplierQuoteImportModal';
import { QuoteInfo } from '@/config/productCapturePrompts';
import { downloadNetSuiteExcel, type ExportContext } from '@/lib/netsuiteExport';
import { uploadProductImage, uploadFabricImage } from '@/lib/imageUpload';
import { downloadScheduleExcel, downloadSchedulePDFPuppeteer, type ScheduleExportContext } from '@/lib/scheduleExport';
import { ContextImageUploadModal } from './ContextImageUploadModal';
import { GenerateSceneModal } from './GenerateSceneModal';
import { getProductsUnderSubheading } from '@/lib/sceneGeneratorHelpers';

interface QuoteFormProps {
  projectId?: string; // If provided, syncs with project jobs
  jobId?: string; // If provided, works with a specific job's quote in Supabase
  quoteId?: string; // If provided, loads quote directly by ID (for living budget quotes)
}

// Generate proper UUIDs for line items to match database format
const generateId = () => crypto.randomUUID();

const emptyHeading = (): HeadingRow => ({
  id: generateId(),
  type: 'heading',
  jobNumber: '',
  title: '',
});

const emptySubheading = (): SubheadingRow => ({
  id: generateId(),
  type: 'subheading',
  title: '',
});

const emptyLineItem = (): LineItemRow => ({
  id: generateId(),
  type: 'lineItem',
  jobNumber: '',
  jobNumberInherited: true,
  productCode: '',
  productName: '',
  vendor: '',
  category: '',
  quantity: 1,
  unitPrice: 0,
  listPrice: 0,
  discount: 0,
  margin: 0,
  gpa: 0,
  opsAdminPercent: 4,
  purchasingCurrency: 'GBP',
  exchangeRate: 1,
  supplierDeliveryCost: 0,
});

// Currency options for dropdown
const CURRENCY_OPTIONS: { value: PurchasingCurrency; label: string; symbol: string }[] = [
  { value: 'GBP', label: 'GBP', symbol: '£' },
  { value: 'USD', label: 'USD', symbol: '$' },
  { value: 'EUR', label: 'EUR', symbol: '€' },
  { value: 'INR', label: 'INR', symbol: '₹' },
];

// Subsidiary options
const SUBSIDIARY_OPTIONS: { value: TFPSubsidiary; label: string; defaultCurrency: SellingCurrency }[] = [
  { value: 'TFP Limited', label: 'TFP Limited', defaultCurrency: 'GBP' },
  { value: 'TFP BV', label: 'TFP BV', defaultCurrency: 'EUR' },
  { value: 'TFP LLC', label: 'TFP LLC', defaultCurrency: 'USD' },
  { value: 'TFP India', label: 'TFP India', defaultCurrency: 'INR' },
];

// Selling currency options (same as purchasing but for quote output)
const SELLING_CURRENCY_OPTIONS: { value: SellingCurrency; label: string; symbol: string }[] = [
  { value: 'GBP', label: 'GBP', symbol: '£' },
  { value: 'USD', label: 'USD', symbol: '$' },
  { value: 'EUR', label: 'EUR', symbol: '€' },
  { value: 'INR', label: 'INR', symbol: '₹' },
];

// Ops Admin Cost % options
const OPS_ADMIN_OPTIONS: { value: OpsAdminPercent; label: string; description: string }[] = [
  { value: 4, label: '4%', description: 'Via warehouse' },
  { value: 2, label: '2%', description: 'Direct to site' },
  { value: 0, label: '0%', description: 'Non-product' },
];

// Origin countries for Intrastat (common furniture-exporting countries first)
const ORIGIN_COUNTRIES: { code: string; name: string }[] = [
  // Common origins (show first)
  { code: 'GB', name: 'United Kingdom' },
  { code: 'DE', name: 'Germany' },
  { code: 'IT', name: 'Italy' },
  { code: 'DK', name: 'Denmark' },
  { code: 'US', name: 'United States' },
  { code: 'CN', name: 'China' },
  { code: 'PL', name: 'Poland' },
  { code: 'NL', name: 'Netherlands' },
  { code: 'SE', name: 'Sweden' },
  { code: 'NO', name: 'Norway' },
  { code: 'FR', name: 'France' },
  { code: 'ES', name: 'Spain' },
  { code: 'BE', name: 'Belgium' },
  { code: 'AT', name: 'Austria' },
  { code: 'CH', name: 'Switzerland' },
  { code: 'PT', name: 'Portugal' },
  { code: 'CZ', name: 'Czech Republic' },
  { code: 'IE', name: 'Ireland' },
  { code: 'FI', name: 'Finland' },
  { code: 'JP', name: 'Japan' },
  { code: 'IN', name: 'India' },
  { code: 'VN', name: 'Vietnam' },
  { code: 'TW', name: 'Taiwan' },
  { code: 'MY', name: 'Malaysia' },
  { code: 'TH', name: 'Thailand' },
  { code: 'ID', name: 'Indonesia' },
  { code: 'TR', name: 'Turkey' },
  { code: 'MX', name: 'Mexico' },
  { code: 'BR', name: 'Brazil' },
  { code: 'RO', name: 'Romania' },
  { code: 'HU', name: 'Hungary' },
  { code: 'SK', name: 'Slovakia' },
  { code: 'SI', name: 'Slovenia' },
  { code: 'HR', name: 'Croatia' },
  { code: 'LT', name: 'Lithuania' },
  { code: 'LV', name: 'Latvia' },
  { code: 'EE', name: 'Estonia' },
  { code: 'BG', name: 'Bulgaria' },
  { code: 'GR', name: 'Greece' },
];

// Fetch exchange rate from frankfurter.app API (from purchasing to selling currency)
const fetchExchangeRate = async (from: PurchasingCurrency, to: SellingCurrency): Promise<number> => {
  if (from === to) return 1;
  try {
    const response = await fetch(`https://api.frankfurter.app/latest?from=${from}&to=${to}`);
    const data = await response.json();
    return data.rates[to];
  } catch (error) {
    console.error('Error fetching exchange rate:', error);
    return 1;
  }
};

// Calculate derived pricing values
// Net Price = List Price after discount (in purchasing currency)
const calculateNetPrice = (listPrice: number, discount: number): number => {
  return listPrice * (1 - discount / 100);
};

// Net Cost = Net Price × Exchange Rate (single unit cost in selling currency)
const calculateNetCostSelling = (listPrice: number, discount: number, exchangeRate: number): number => {
  const netPrice = calculateNetPrice(listPrice, discount);
  return netPrice * exchangeRate;
};

// Margin formula: Unit Price = Net Cost ÷ (1 - Margin/100)
// Margin is applied to the selling currency cost
const calculateUnitPrice = (listPrice: number, discount: number, margin: number, exchangeRate: number): number => {
  const netCostSelling = calculateNetCostSelling(listPrice, discount, exchangeRate);
  if (margin >= 100) return netCostSelling; // Prevent division by zero
  return netCostSelling / (1 - margin / 100);
};

// Margin = Unit Price - Net Cost (in selling currency)
const calculateMarginAmount = (netCostSelling: number, unitPrice: number): number => {
  return unitPrice - netCostSelling;
};

// Calculate total net cost in selling currency (for multiple units)
const calculateTotalNetCostSelling = (netPrice: number, quantity: number, exchangeRate: number): number => {
  return netPrice * quantity * exchangeRate;
};

// Calculate supplier delivery cost in selling currency
const calculateDeliveryCostSelling = (deliveryCost: number, exchangeRate: number): number => {
  return deliveryCost * exchangeRate;
};

// Intercompany calculation interface
interface IntercompanyCalculations {
  icNetUnitCost: number;
  icSalesRate: number;
  icDeliveryCostNet: number;
  icDeliveryCostSalesRate: number;
  icSalesRateTotalWithDelivery: number;
  icNetCostTotalWithDelivery: number;
  icMarginPercent: number;
  icProfit: number;
  revisedSalesMarginPercent: number;
  revisedSalesProfit: number;
  revisedSalesMarginWithGpaPercent: number;
  revisedSalesProfitWithGpa: number;
}

// Calculate intercompany fields for a line item
const calculateIntercompanyFields = (
  netCost: number,
  quantity: number,
  sellPrice: number,
  supplierDeliveryCost: number,
  exchangeRate: number,
  gpaValue: number,
  icMarkupPercent: number = 10
): IntercompanyCalculations => {
  const markupMultiplier = 1 + (icMarkupPercent / 100);

  // Net cost in selling currency (per unit)
  const icNetUnitCost = netCost;

  // IC Sales Rate = net cost × markup multiplier
  const icSalesRate = icNetUnitCost * markupMultiplier;

  // Delivery costs
  const deliveryNet = supplierDeliveryCost * exchangeRate;
  const icDeliveryCostNet = deliveryNet;
  const icDeliveryCostSalesRate = deliveryNet * markupMultiplier;

  // Totals with delivery
  const icSalesRateTotalWithDelivery = (icSalesRate * quantity) + icDeliveryCostSalesRate;
  const icNetCostTotalWithDelivery = (icNetUnitCost * quantity) + icDeliveryCostNet;

  // IC Margin % = markup / (1 + markup) × 100
  // e.g., 10% markup = 10/1.1 = 9.09% margin
  const icMarginPercent = (icMarkupPercent / markupMultiplier);

  // IC Profit
  const icProfit = icSalesRateTotalWithDelivery - icNetCostTotalWithDelivery;

  // Revised figures for main sales job (their "cost" is now IC sales rate)
  const revisedCost = icSalesRate;
  const revisedSalesMarginPercent = sellPrice > 0 ? ((sellPrice - revisedCost) / sellPrice) * 100 : 0;
  const revisedSalesProfit = (sellPrice - revisedCost) * quantity;

  // With GPA
  const revisedSalesMarginWithGpaPercent = sellPrice > 0
    ? ((sellPrice - revisedCost + (gpaValue / Math.max(quantity, 1))) / sellPrice) * 100
    : 0;
  const revisedSalesProfitWithGpa = revisedSalesProfit + gpaValue;

  return {
    icNetUnitCost,
    icSalesRate,
    icDeliveryCostNet,
    icDeliveryCostSalesRate,
    icSalesRateTotalWithDelivery,
    icNetCostTotalWithDelivery,
    icMarginPercent,
    icProfit,
    revisedSalesMarginPercent,
    revisedSalesProfit,
    revisedSalesMarginWithGpaPercent,
    revisedSalesProfitWithGpa,
  };
};

// Get purchasing currency symbol
const getPurchasingCurrencySymbol = (currency: PurchasingCurrency): string => {
  return CURRENCY_OPTIONS.find(c => c.value === currency)?.symbol || '£';
};

// Get selling currency symbol
const getSellingCurrencySymbol = (currency: SellingCurrency): string => {
  return SELLING_CURRENCY_OPTIONS.find(c => c.value === currency)?.symbol || '£';
};

// Get currency symbol (legacy - keeping for compatibility)
const getCurrencySymbol = (currency: PurchasingCurrency): string => {
  return CURRENCY_OPTIONS.find(c => c.value === currency)?.symbol || '£';
};

// Collapsible section component
function CollapsibleSection({
  title,
  children,
  defaultOpen = false,
}: {
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 mb-6">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between p-4 text-left hover:bg-gray-50 transition-colors rounded-lg"
      >
        <h2 className="text-lg font-semibold" style={{ color: '#100c08' }}>
          {title}
        </h2>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className={`h-5 w-5 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
          style={{ color: '#6b7280' }}
          viewBox="0 0 20 20"
          fill="currentColor"
        >
          <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
        </svg>
      </button>
      <div
        className={`overflow-hidden transition-all duration-200 ${isOpen ? 'max-h-[2000px] opacity-100' : 'max-h-0 opacity-0'}`}
      >
        <div className="p-6 pt-0">
          {children}
        </div>
      </div>
    </div>
  );
}

const emptyAddress = (): Address => ({
  contactName: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  postcode: '',
  country: 'United Kingdom',
  tel: '',
  mobile: '',
  email: '',
});

const emptyTFPContact = (): TFPContact => ({
  name: '',
  tel: '',
  mobile: '',
  email: '',
});

const generateReferenceNumber = (): string => {
  const storedCounter = typeof window !== 'undefined'
    ? localStorage.getItem('tfp_quote_counter')
    : null;
  const counter = storedCounter ? parseInt(storedCounter, 10) + 1 : 1;

  if (typeof window !== 'undefined') {
    localStorage.setItem('tfp_quote_counter', counter.toString());
  }

  return `TFP-QUOTE-${counter.toString().padStart(3, '0')}`;
};

// Reusable input component
function FormInput({
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <div>
      <label className="block text-xs font-medium mb-1" style={{ color: '#263c56' }}>
        {label}
      </label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded-md transition-colors"
        onFocus={(e) => {
          e.target.style.borderColor = '#285742';
          e.target.style.boxShadow = '0 0 0 2px rgba(40, 87, 66, 0.1)';
        }}
        onBlur={(e) => {
          e.target.style.borderColor = '#d1d5db';
          e.target.style.boxShadow = 'none';
        }}
        placeholder={placeholder}
      />
    </div>
  );
}

// Address form component
function AddressForm({
  title,
  address,
  onChange,
}: {
  title: string;
  address: Address;
  onChange: (address: Address) => void;
}) {
  const updateField = (field: keyof Address, value: string) => {
    onChange({ ...address, [field]: value });
  };

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold" style={{ color: '#285742' }}>{title}</h3>
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <FormInput label="Contact Name" value={address.contactName} onChange={(v) => updateField('contactName', v)} placeholder="Contact name" />
        </div>
        <div className="col-span-2">
          <FormInput label="Address Line 1" value={address.addressLine1} onChange={(v) => updateField('addressLine1', v)} placeholder="Street address" />
        </div>
        <div className="col-span-2">
          <FormInput label="Address Line 2" value={address.addressLine2} onChange={(v) => updateField('addressLine2', v)} placeholder="Building, floor, etc." />
        </div>
        <FormInput label="City" value={address.city} onChange={(v) => updateField('city', v)} placeholder="City" />
        <FormInput label="Postcode" value={address.postcode} onChange={(v) => updateField('postcode', v)} placeholder="Postcode" />
        <div className="col-span-2">
          <FormInput label="Country" value={address.country} onChange={(v) => updateField('country', v)} placeholder="Country" />
        </div>
        <FormInput label="Tel" value={address.tel} onChange={(v) => updateField('tel', v)} placeholder="Telephone" type="tel" />
        <FormInput label="Mobile" value={address.mobile} onChange={(v) => updateField('mobile', v)} placeholder="Mobile" type="tel" />
        <div className="col-span-2">
          <FormInput label="Email" value={address.email} onChange={(v) => updateField('email', v)} placeholder="Email address" type="email" />
        </div>
      </div>
    </div>
  );
}

// Searchable category combobox component
function CategoryCombobox({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [dropdownPos, setDropdownPos] = useState({ top: 0, left: 0, width: 320 });
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Filter categories based on search
  const filteredCategories = PRODUCT_CATEGORIES.filter(cat =>
    cat.toLowerCase().includes(search.toLowerCase())
  );

  // Group filtered categories by prefix
  const groupedCategories = filteredCategories.reduce((acc, cat) => {
    const prefix = cat.split(' - ')[0];
    if (!acc[prefix]) acc[prefix] = [];
    acc[prefix].push(cat);
    return acc;
  }, {} as Record<string, string[]>);

  // Update dropdown position when opening
  const updateDropdownPosition = () => {
    if (inputRef.current) {
      const rect = inputRef.current.getBoundingClientRect();
      setDropdownPos({
        top: rect.bottom + 4,
        left: rect.left,
        width: Math.max(320, rect.width),
      });
    }
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      const clickedInsideContainer = containerRef.current?.contains(target);
      const clickedInsideDropdown = dropdownRef.current?.contains(target);
      if (!clickedInsideContainer && !clickedInsideDropdown) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Update position on scroll/resize
  useEffect(() => {
    if (!isOpen) return;
    const handleUpdate = () => updateDropdownPosition();
    window.addEventListener('scroll', handleUpdate, true);
    window.addEventListener('resize', handleUpdate);
    return () => {
      window.removeEventListener('scroll', handleUpdate, true);
      window.removeEventListener('resize', handleUpdate);
    };
  }, [isOpen]);

  const handleSelect = (category: string) => {
    onChange(category);
    setSearch('');
    setIsOpen(false);
  };

  const handleOpen = () => {
    updateDropdownPosition();
    setIsOpen(true);
    setSearch('');
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          value={isOpen ? search : value}
          onChange={(e) => {
            setSearch(e.target.value);
            if (!isOpen) handleOpen();
          }}
          onFocus={handleOpen}
          className="w-full px-2 py-1.5 pr-7 text-sm rounded border border-gray-300 transition-colors"
          style={{ minWidth: '160px' }}
          placeholder="Select category"
        />
        <button
          type="button"
          onClick={() => isOpen ? setIsOpen(false) : handleOpen()}
          className="absolute right-1 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
          </svg>
        </button>
      </div>

      {isOpen && (
        <Portal>
          <div
            ref={dropdownRef}
            className="fixed max-h-64 overflow-y-auto bg-white border border-gray-300 rounded-md shadow-lg"
            style={{
              top: dropdownPos.top,
              left: dropdownPos.left,
              width: dropdownPos.width,
              zIndex: 9999,
            }}
          >
            {Object.keys(groupedCategories).length === 0 ? (
              <div className="px-3 py-2 text-sm text-gray-500">No matching categories</div>
            ) : (
              Object.entries(groupedCategories).map(([prefix, cats]) => (
                <div key={prefix}>
                  <div className="px-3 py-1.5 text-xs font-semibold text-gray-500 bg-gray-50 sticky top-0">
                    {prefix}
                  </div>
                  {cats.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => handleSelect(cat)}
                      className={`w-full text-left px-3 py-1.5 text-sm hover:bg-gray-100 transition-colors ${value === cat ? 'bg-green-50 text-green-700' : ''}`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              ))
            )}
          </div>
        </Portal>
      )}
    </div>
  );
}

// Searchable supplier combobox component
function SupplierCombobox({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [dropdownPos, setDropdownPos] = useState({ top: 0, left: 0, width: 320 });
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Filter suppliers based on search (matches anywhere in string)
  const filteredSuppliers = SUPPLIERS.filter(supplier =>
    supplier.toLowerCase().includes(search.toLowerCase())
  );

  // Check if the search term exactly matches any supplier
  const exactMatch = SUPPLIERS.some(
    supplier => supplier.toLowerCase() === search.toLowerCase()
  );

  // Update dropdown position when opening
  const updateDropdownPosition = () => {
    if (inputRef.current) {
      const rect = inputRef.current.getBoundingClientRect();
      setDropdownPos({
        top: rect.bottom + 4,
        left: rect.left,
        width: Math.max(320, rect.width),
      });
    }
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      const clickedInsideContainer = containerRef.current?.contains(target);
      const clickedInsideDropdown = dropdownRef.current?.contains(target);
      if (!clickedInsideContainer && !clickedInsideDropdown) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Update position on scroll/resize
  useEffect(() => {
    if (!isOpen) return;
    const handleUpdate = () => updateDropdownPosition();
    window.addEventListener('scroll', handleUpdate, true);
    window.addEventListener('resize', handleUpdate);
    return () => {
      window.removeEventListener('scroll', handleUpdate, true);
      window.removeEventListener('resize', handleUpdate);
    };
  }, [isOpen]);

  const handleSelect = (supplier: string) => {
    onChange(supplier);
    setSearch('');
    setIsOpen(false);
  };

  const handleAddNew = () => {
    if (search.trim()) {
      onChange(search.trim());
      setSearch('');
      setIsOpen(false);
    }
  };

  const handleOpen = () => {
    updateDropdownPosition();
    setIsOpen(true);
    setSearch('');
  };

  // Get display value (show vendor name without V: prefix when not editing)
  const displayValue = value ? getVendorDisplayName(value) : '';

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          value={isOpen ? search : displayValue}
          onChange={(e) => {
            setSearch(e.target.value);
            if (!isOpen) handleOpen();
          }}
          onFocus={handleOpen}
          className="w-full px-2 py-1.5 pr-7 text-sm rounded border border-gray-300 transition-colors"
          style={{ minWidth: '120px' }}
          placeholder="Select vendor"
        />
        <button
          type="button"
          onClick={() => isOpen ? setIsOpen(false) : handleOpen()}
          className="absolute right-1 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
          </svg>
        </button>
      </div>

      {isOpen && (
        <Portal>
          <div
            ref={dropdownRef}
            className="fixed max-h-64 overflow-y-auto bg-white border border-gray-300 rounded-md shadow-lg"
            style={{
              top: dropdownPos.top,
              left: dropdownPos.left,
              width: dropdownPos.width,
              zIndex: 9999,
            }}
          >
            {/* Add new vendor option */}
            {search.trim() && !exactMatch && (
              <button
                type="button"
                onClick={handleAddNew}
                className="w-full text-left px-3 py-2 text-sm hover:bg-purple-50 transition-colors border-b border-gray-200 flex items-center gap-2"
                style={{ color: '#7c3aed' }}
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
                </svg>
                Add &quot;{search.trim()}&quot; as new vendor
              </button>
            )}

            {/* Filtered suppliers list */}
            {filteredSuppliers.length === 0 && !search.trim() ? (
              <div className="px-3 py-2 text-sm text-gray-500">Start typing to search suppliers</div>
            ) : filteredSuppliers.length === 0 ? (
              <div className="px-3 py-2 text-sm text-gray-500">No matching suppliers</div>
            ) : (
              filteredSuppliers.map((supplier) => {
                const vendorId = supplier.match(/^V:(\d+)/)?.[1] || '';
                const vendorName = getVendorDisplayName(supplier);
                return (
                  <button
                    key={supplier}
                    type="button"
                    onClick={() => handleSelect(supplier)}
                    className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-100 transition-colors flex items-center justify-between ${value === supplier ? 'bg-green-50' : ''}`}
                  >
                    <span className={value === supplier ? 'text-green-700 font-medium' : 'text-gray-700'}>
                      {vendorName}
                    </span>
                    <span className="text-xs text-gray-400 font-mono">V:{vendorId}</span>
                  </button>
                );
              })
            )}
          </div>
        </Portal>
      )}
    </div>
  );
}

// Image lightbox modal for viewing full-size images
function ImageLightbox({
  imageSrc,
  alt,
  onClose,
}: {
  imageSrc: string;
  alt: string;
  onClose: () => void;
}) {
  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center animate-fade-in"
      onClick={onClose}
      style={{ animation: 'fadeIn 0.2s ease-out' }}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/80" />

      {/* Close button */}
      <button
        type="button"
        onClick={onClose}
        className="absolute top-4 right-4 z-10 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
        title="Close (Esc)"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>

      {/* Image container */}
      <div
        className="relative z-10 max-w-[90vw] max-h-[90vh] p-4"
        onClick={(e) => e.stopPropagation()}
      >
        <Image
          src={imageSrc}
          alt={alt}
          width={800}
          height={800}
          className="max-w-full max-h-[85vh] object-contain rounded-lg shadow-2xl"
          style={{ width: 'auto', height: 'auto' }}
        />
      </div>

      {/* CSS for fade-in animation */}
      <style jsx>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
      `}</style>
    </div>
  );
}

// Image upload button component with lightbox support
function ImageUploadButton({
  itemId,
  currentImage,
  onImageChange,
  onViewImage,
  imageType = 'product',
}: {
  itemId: string;
  currentImage?: string;
  onImageChange: (id: string, image: string | undefined) => void;
  onViewImage?: (imageSrc: string) => void;
  imageType?: 'product' | 'fabric';
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please select an image file (PNG or JPG)');
      return;
    }

    setIsUploading(true);
    try {
      // Upload to Supabase Storage
      const uploadFn = imageType === 'product' ? uploadProductImage : uploadFabricImage;
      const publicUrl = await uploadFn(file, itemId);

      if (publicUrl) {
        onImageChange(itemId, publicUrl);
      } else {
        // Fallback to base64 if upload fails
        console.warn('Supabase upload failed, falling back to base64');
        const reader = new FileReader();
        reader.onload = (event) => {
          const base64 = event.target?.result as string;
          onImageChange(itemId, base64);
        };
        reader.readAsDataURL(file);
      }
    } catch (error) {
      console.error('Image upload error:', error);
      // Fallback to base64 on error
      const reader = new FileReader();
      reader.onload = (event) => {
        const base64 = event.target?.result as string;
        onImageChange(itemId, base64);
      };
      reader.readAsDataURL(file);
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleRemoveImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    onImageChange(itemId, undefined);
  };

  const handleImageClick = () => {
    if (currentImage && onViewImage) {
      onViewImage(currentImage);
    }
  };

  const handleChangeImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    fileInputRef.current?.click();
  };

  return (
    <div className="flex items-center gap-2">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/jpg,image/webp"
        onChange={handleFileChange}
        className="hidden"
        disabled={isUploading}
      />

      {isUploading ? (
        <div className="w-[120px] h-[120px] rounded-lg border-2 border-dashed border-green-400 flex flex-col items-center justify-center text-green-600 bg-green-50">
          <svg className="animate-spin h-8 w-8 mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <span className="text-xs">Uploading...</span>
        </div>
      ) : currentImage ? (
        <div className="relative group">
          {/* Image thumbnail - click to view */}
          <div
            className="w-[120px] h-[120px] rounded-lg border border-gray-200 overflow-hidden cursor-pointer bg-gray-50 flex items-center justify-center transition-all duration-200 hover:border-green-500 hover:shadow-md hover:scale-[1.02]"
            onClick={handleImageClick}
            title="Click to view full size"
          >
            <Image
              src={currentImage}
              alt="Product"
              width={120}
              height={120}
              className="max-w-full max-h-full object-contain"
            />
          </div>
          {/* Change image button - appears on hover */}
          <button
            type="button"
            onClick={handleChangeImage}
            className="absolute bottom-1 left-1 w-7 h-7 bg-white/90 hover:bg-white text-gray-600 hover:text-gray-800 rounded-md text-xs opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center shadow-sm border border-gray-200"
            title="Change image"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </button>
          {/* Remove image button */}
          <button
            type="button"
            onClick={handleRemoveImage}
            className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 hover:bg-red-600 text-white rounded-full text-xs opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center shadow-sm"
            title="Remove image"
          >
            ×
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="w-[120px] h-[120px] rounded-lg border-2 border-dashed border-gray-300 flex items-center justify-center text-gray-400 hover:border-gray-400 hover:text-gray-500 hover:bg-gray-50 transition-colors"
          title="Add image"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        </button>
      )}
    </div>
  );
}

// Insert menu component for adding rows at a specific position
function InsertMenu({
  rowId,
  index,
  isOpen,
  onToggle,
  onInsertHeading,
  onInsertSubheading,
  onInsertLineItem,
  variant = 'light',
}: {
  rowId: string;
  index: number;
  isOpen: boolean;
  onToggle: (id: string | null) => void;
  onInsertHeading: (index: number) => void;
  onInsertSubheading: (index: number) => void;
  onInsertLineItem: (index: number) => void;
  variant?: 'light' | 'dark' | 'cream';
}) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0 });

  // Update menu position when opening
  const updateMenuPosition = () => {
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      setMenuPos({
        top: rect.bottom + 4,
        left: rect.left,
      });
    }
  };

  // Close menu when clicking outside
  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      const clickedInsideButton = buttonRef.current?.contains(target);
      const clickedInsideMenu = menuRef.current?.contains(target);
      if (!clickedInsideButton && !clickedInsideMenu) {
        onToggle(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, onToggle]);

  // Update position on scroll/resize
  useEffect(() => {
    if (!isOpen) return;
    const handleUpdate = () => updateMenuPosition();
    window.addEventListener('scroll', handleUpdate, true);
    window.addEventListener('resize', handleUpdate);
    return () => {
      window.removeEventListener('scroll', handleUpdate, true);
      window.removeEventListener('resize', handleUpdate);
    };
  }, [isOpen]);

  const handleToggle = () => {
    if (!isOpen) {
      updateMenuPosition();
    }
    onToggle(isOpen ? null : rowId);
  };

  const buttonColors = {
    light: 'text-gray-400 hover:text-gray-600',
    dark: 'text-white/50 hover:text-white',
    cream: 'text-gray-400 hover:text-gray-600',
  };

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={handleToggle}
        className={`p-0.5 transition-colors ${buttonColors[variant]} ${isOpen ? '!opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
        title="Insert row below"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
          <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
        </svg>
      </button>
      {isOpen && (
        <Portal>
          <div
            ref={menuRef}
            className="fixed bg-white rounded-md shadow-lg border border-gray-200 py-1 min-w-[160px]"
            style={{
              top: menuPos.top,
              left: menuPos.left,
              zIndex: 9999,
            }}
          >
            <button
              type="button"
              onClick={() => onInsertHeading(index)}
              className="w-full text-left px-3 py-1.5 text-sm hover:bg-gray-100 transition-colors flex items-center gap-2"
              style={{ color: '#285742' }}
            >
              <span className="w-2 h-2 rounded-sm" style={{ backgroundColor: '#285742' }}></span>
              Insert Heading
            </button>
            <button
              type="button"
              onClick={() => onInsertSubheading(index)}
              className="w-full text-left px-3 py-1.5 text-sm hover:bg-gray-100 transition-colors flex items-center gap-2"
              style={{ color: '#92400e' }}
            >
              <span className="w-2 h-2 rounded-sm" style={{ backgroundColor: '#e4e4ce' }}></span>
              Insert Subheading
            </button>
            <button
              type="button"
              onClick={() => onInsertLineItem(index)}
              className="w-full text-left px-3 py-1.5 text-sm hover:bg-gray-100 transition-colors flex items-center gap-2"
              style={{ color: '#374151' }}
            >
              <span className="w-2 h-2 rounded-sm border border-gray-300"></span>
              Insert Item
            </button>
          </div>
        </Portal>
      )}
    </div>
  );
}

export function QuoteForm({ projectId, jobId, quoteId }: QuoteFormProps) {
  const router = useRouter();

  // Fetch job data if jobId is provided (for Supabase mode)
  const { job: jobData, loading: jobLoading } = useJob(jobId || '');

  // Fetch quote data from Supabase - either by quoteId or jobId
  const {
    quote: supabaseQuote,
    lineItems: supabaseLineItems,
    loading: quoteLoading,
    saveStatus,
    setSaveStatus,
    refetch: refetchQuote,
  } = useQuoteForJob(jobId || null, quoteId || null);

  // Hooks for saving to Supabase
  const { createQuote } = useCreateQuote();
  const { saveQuoteHeader } = useSaveQuoteHeader();
  const { saveAllLineItems, deleteLineItem } = useSaveLineItems();
  const { updateJobTotals } = useUpdateJobTotals();

  // Fetch subsidiaries from Supabase
  const { subsidiaries } = useSubsidiaries();

  // Fetch suppliers from Supabase
  const { suppliers } = useSuppliers();

  // Derive project/client info from job data when in Supabase mode
  const clientName = jobData?.project?.client?.name || '';
  const projectName = jobData?.project?.name || '';

  const [quoteData, setQuoteData] = useState<QuoteData>({
    referenceNumber: '',
    subsidiary: 'TFP Limited',
    sellingCurrency: 'GBP',
    clientName: '',
    projectName: '',
    quoteDate: new Date().toISOString().split('T')[0],
    invoiceAddress: emptyAddress(),
    deliveryAddress: emptyAddress(),
    tfpContact: emptyTFPContact(),
    quoteContact: '',
    adminFixedCost: 0,
    nlWarehouse: '',
    ukWarehouse: '',
    rows: [emptyLineItem()],
  });
  const [isGenerating, setIsGenerating] = useState(false);
  const [showWarehouseFields, setShowWarehouseFields] = useState(false);
  const [copyToDelivery, setCopyToDelivery] = useState(false);
  const [loadingExchangeRates, setLoadingExchangeRates] = useState<Set<string>>(new Set());
  const [collapsedHeadings, setCollapsedHeadings] = useState<Set<string>>(new Set());
  const [insertMenuOpenFor, setInsertMenuOpenFor] = useState<string | null>(null);
  const [focusRowId, setFocusRowId] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const [selectedForPO, setSelectedForPO] = useState<Set<string>>(new Set());
  const [showPOPreviewModal, setShowPOPreviewModal] = useState(false);
  const [showScreenshotCaptureModal, setShowScreenshotCaptureModal] = useState(false);
  const [showSupplierQuoteModal, setShowSupplierQuoteModal] = useState(false);
  const [activeQuoteId, setActiveQuoteId] = useState<string | null>(null);
  // Scene generator state
  const [contextImageUploadSubheading, setContextImageUploadSubheading] = useState<SubheadingRow | null>(null);
  const [generateSceneSubheading, setGenerateSceneSubheading] = useState<SubheadingRow | null>(null);
  // Initialize with false for SSR, then load from localStorage in useEffect
  const [showIntercompanyColumns, setShowIntercompanyColumns] = useState(false);
  const [showIntrastatColumns, setShowIntrastatColumns] = useState(false);

  // Load column visibility preferences from localStorage after hydration
  useEffect(() => {
    setShowIntercompanyColumns(localStorage.getItem('smash_show_intercompany') === 'true');
    setShowIntrastatColumns(localStorage.getItem('smash_show_intrastat') === 'true');
  }, []);

  // Track if we have unsaved changes
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isCreatingQuote = useRef(false);

  // Filter state for line items
  const [filters, setFilters] = useState<{
    vendor: string | null;
    category: string | null;
    jobNumber: string | null;
    currencies: string[];
    opsAdminType: number | null;
  }>({
    vendor: null,
    category: null,
    jobNumber: null,
    currencies: [],
    opsAdminType: null,
  });

  // Sort state for line items
  const [sortConfig, setSortConfig] = useState<{
    field: string | null;
    direction: 'asc' | 'desc';
  }>({ field: null, direction: 'asc' });

  // Convert Supabase line items to QuoteRow format
  const convertFromSupabase = useCallback((items: typeof supabaseLineItems): QuoteRow[] => {
    return items.map(item => {
      if (item.rowType === 'heading') {
        return {
          id: item.id,
          type: 'heading' as const,
          jobNumber: item.jobNumber || '',
          title: item.description || '',
        };
      } else if (item.rowType === 'subheading') {
        return {
          id: item.id,
          type: 'subheading' as const,
          title: item.description || '',
        };
      } else {
        return {
          id: item.id,
          type: 'lineItem' as const,
          jobNumber: item.jobNumber || '',
          jobNumberInherited: true,
          productCode: item.productCode || '',
          productName: item.description || '',
          vendor: item.vendorName || '',
          category: item.category || '',
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          listPrice: item.listPrice,
          discount: item.discountPercent,
          margin: item.marginPercent,
          gpa: item.gpaPercent,
          opsAdminPercent: item.opsAdminPercent as OpsAdminPercent,
          purchasingCurrency: item.purchasingCurrency as PurchasingCurrency,
          exchangeRate: item.exchangeRate,
          supplierDeliveryCost: item.supplierDeliveryCost,
          image: item.productImageUrl || undefined,
          fabricImage: item.fabricImageUrl || undefined,
        };
      }
    });
  }, []);

  // Convert QuoteRow to Supabase format
  const convertToSupabase = useCallback((rows: QuoteRow[], qId: string): Omit<QuoteLineItem, 'quoteId'>[] => {
    return rows.map((row, index) => {
      const baseItem = {
        id: row.id,
        sortOrder: index,
      };

      if (row.type === 'heading') {
        return {
          ...baseItem,
          rowType: 'heading' as const,
          jobNumber: row.jobNumber,
          description: row.title,
          productCode: null,
          vendorId: null,
          vendorName: null,
          category: null,
          quantity: 0,
          listPrice: 0,
          discountPercent: 0,
          netPrice: 0,
          purchasingCurrency: 'GBP',
          exchangeRate: 1,
          netCost: 0,
          supplierDeliveryCost: 0,
          supplierDeliveryCostGbp: 0,
          marginPercent: 0,
          unitPrice: 0,
          marginValue: 0,
          gpaPercent: 0,
          gpaValue: 0,
          totalProfit: 0,
          revisedMarginPercent: 0,
          opsAdminPercent: 0,
          opsAdminValue: 0,
          lineTotal: 0,
          productImageUrl: null,
          fabricImageUrl: null,
          opsComplete: false,
          poReference: null,
        };
      } else if (row.type === 'subheading') {
        return {
          ...baseItem,
          rowType: 'subheading' as const,
          jobNumber: null,
          description: row.title,
          productCode: null,
          vendorId: null,
          vendorName: null,
          category: null,
          quantity: 0,
          listPrice: 0,
          discountPercent: 0,
          netPrice: 0,
          purchasingCurrency: 'GBP',
          exchangeRate: 1,
          netCost: 0,
          supplierDeliveryCost: 0,
          supplierDeliveryCostGbp: 0,
          marginPercent: 0,
          unitPrice: 0,
          marginValue: 0,
          gpaPercent: 0,
          gpaValue: 0,
          totalProfit: 0,
          revisedMarginPercent: 0,
          opsAdminPercent: 0,
          opsAdminValue: 0,
          lineTotal: 0,
          productImageUrl: null,
          fabricImageUrl: null,
          opsComplete: false,
          poReference: null,
        };
      } else {
        const lineTotal = row.quantity * row.unitPrice;
        const netPrice = row.listPrice * (1 - row.discount / 100);
        const netCost = netPrice * row.exchangeRate;
        const marginValue = row.unitPrice - netCost;
        const gpaValue = lineTotal * (row.gpa / 100);
        const opsAdminValue = lineTotal * (row.opsAdminPercent / 100);
        const totalProfit = (marginValue * row.quantity) - opsAdminValue;

        return {
          ...baseItem,
          rowType: 'item' as const,
          jobNumber: row.jobNumber,
          description: row.productName,
          productCode: row.productCode,
          vendorId: null,
          vendorName: row.vendor || null,
          category: row.category,
          quantity: row.quantity,
          listPrice: row.listPrice,
          discountPercent: row.discount,
          netPrice: netPrice,
          purchasingCurrency: row.purchasingCurrency,
          exchangeRate: row.exchangeRate,
          netCost: netCost,
          supplierDeliveryCost: row.supplierDeliveryCost,
          supplierDeliveryCostGbp: row.supplierDeliveryCost * row.exchangeRate,
          marginPercent: row.margin,
          unitPrice: row.unitPrice,
          marginValue: marginValue,
          gpaPercent: row.gpa,
          gpaValue: gpaValue,
          totalProfit: totalProfit,
          revisedMarginPercent: row.margin,
          opsAdminPercent: row.opsAdminPercent,
          opsAdminValue: opsAdminValue,
          lineTotal: lineTotal,
          productImageUrl: row.image || null,
          fabricImageUrl: row.fabricImage || null,
          opsComplete: false,
          poReference: null,
        };
      }
    });
  }, []);

  // Initialize quote - handles quoteId, jobId, or projectId-only cases
  useEffect(() => {
    const initQuote = async () => {
      console.log('[QuoteForm] Init effect running:', {
        quoteId,
        jobId,
        projectId,
        quoteLoading,
        isInitialized,
        isCreatingQuote: isCreatingQuote.current,
        hasSupabaseQuote: !!supabaseQuote,
        supabaseQuoteId: supabaseQuote?.id,
        supabaseLineItemsCount: supabaseLineItems?.length || 0,
      });

      // Don't reinitialize if already done or creation in progress
      if (isInitialized || isCreatingQuote.current) {
        console.log('[QuoteForm] Skipping init - already initialized or creation in progress');
        return;
      }

      // Wait for quote loading to complete
      if (quoteLoading) {
        console.log('[QuoteForm] Still loading quote, waiting...');
        return;
      }

      // Case 1: We have a quoteId prop - load that quote directly
      if (quoteId && supabaseQuote) {
        console.log('[QuoteForm] Loading existing quote by ID:', quoteId);
        const rows = supabaseLineItems.length > 0
          ? convertFromSupabase(supabaseLineItems)
          : [emptyLineItem()];
        console.log('[QuoteForm] Converted rows:', { count: rows.length });
        setQuoteData((prev) => ({
          ...prev,
          clientName,
          projectName,
          referenceNumber: supabaseQuote.quoteReference,
          sellingCurrency: supabaseQuote.sellingCurrency as SellingCurrency,
          rows,
        }));
        setActiveQuoteId(supabaseQuote.id);
        setIsInitialized(true);
        return;
      }

      // Case 2: We have a jobId - use existing logic
      if (jobId) {
        if (supabaseQuote && supabaseLineItems.length > 0) {
          // Load from Supabase
          console.log('[QuoteForm] Loading from Supabase for job:', {
            quoteId: supabaseQuote.id,
            quoteRef: supabaseQuote.quoteReference,
            lineItemCount: supabaseLineItems.length,
          });
          const rows = convertFromSupabase(supabaseLineItems);
          setQuoteData((prev) => ({
            ...prev,
            clientName,
            projectName,
            referenceNumber: supabaseQuote.quoteReference,
            sellingCurrency: supabaseQuote.sellingCurrency as SellingCurrency,
            rows: rows.length > 0 ? rows : [emptyLineItem()],
          }));
          setActiveQuoteId(supabaseQuote.id);
        } else if (supabaseQuote && supabaseLineItems.length === 0) {
          // Quote exists but no line items
          console.log('[QuoteForm] Quote exists but no line items:', supabaseQuote.id);
          setQuoteData((prev) => ({
            ...prev,
            clientName,
            projectName,
            referenceNumber: supabaseQuote.quoteReference,
            sellingCurrency: supabaseQuote.sellingCurrency as SellingCurrency,
            rows: [emptyLineItem()],
          }));
          setActiveQuoteId(supabaseQuote.id);
        } else {
          // No existing quote - start fresh
          console.log('[QuoteForm] No existing quote for job, starting fresh');
          setQuoteData((prev) => ({
            ...prev,
            clientName,
            projectName,
            referenceNumber: generateReferenceNumber(),
            rows: [emptyLineItem()],
          }));
        }
        setIsInitialized(true);
        return;
      }

      // Case 3: We have a projectId but no quoteId/jobId - CREATE a new quote
      if (projectId && !quoteId && !jobId) {
        // Set flag IMMEDIATELY before any async work to prevent duplicate creation
        isCreatingQuote.current = true;
        console.log('[QuoteForm] Creating new project-level quote for project:', projectId);

        const newRef = generateReferenceNumber();
        const newQuoteId = await createQuote({
          projectId,
          quoteReference: newRef,
          sellingCurrency: 'GBP',
        });

        if (newQuoteId) {
          console.log('[QuoteForm] New quote created:', newQuoteId);
          setQuoteData((prev) => ({
            ...prev,
            referenceNumber: newRef,
            sellingCurrency: 'GBP',
            rows: [emptyLineItem()],
          }));
          setActiveQuoteId(newQuoteId);

          // Update URL to include the new quote ID (so refresh works)
          router.replace(`/quote/${newQuoteId}`);
          setIsInitialized(true);
        } else {
          console.error('[QuoteForm] Failed to create quote for project:', projectId);
          isCreatingQuote.current = false; // Reset on failure to allow retry
        }
        // Note: Don't reset isCreatingQuote.current on success - leave it true to prevent any future attempts
        return;
      }

      // Case 4: No identifiers - standalone mode, just initialize empty
      console.log('[QuoteForm] Standalone mode, initializing empty');
      setQuoteData((prev) => ({
        ...prev,
        referenceNumber: generateReferenceNumber(),
        rows: [emptyLineItem()],
      }));
      setIsInitialized(true);
    };

    initQuote();
  }, [quoteId, jobId, projectId, quoteLoading, supabaseQuote, supabaseLineItems, clientName, projectName, isInitialized, convertFromSupabase, createQuote, router]);

  // Auto-save to Supabase when we have a quote identifier (quoteId, jobId, projectId, or activeQuoteId)
  useEffect(() => {
    // Check if we have any way to identify the quote
    const hasQuoteIdentifier = !!(quoteId || activeQuoteId || jobId || projectId);

    console.log('[QuoteForm] Auto-save useEffect triggered:', {
      jobId,
      projectId,
      quoteId,
      activeQuoteId,
      hasQuoteIdentifier,
      isInitialized,
      hasUnsavedChanges,
      supabaseQuoteId: supabaseQuote?.id,
    });

    if (!hasQuoteIdentifier || !isInitialized || !hasUnsavedChanges) {
      console.log('[QuoteForm] Auto-save skipped:', {
        reason: !hasQuoteIdentifier ? 'no quote identifier (quoteId, activeQuoteId, jobId, or projectId)' : !isInitialized ? 'not initialized' : 'no unsaved changes',
      });
      return;
    }

    // Clear existing timeout
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    console.log('[QuoteForm] Auto-save scheduled (2s debounce)');

    // Set new timeout for auto-save
    saveTimeoutRef.current = setTimeout(async () => {
      console.log('[QuoteForm] ========== AUTO-SAVE STARTING ==========');
      console.log('[QuoteForm] Auto-save triggered, quote state:', {
        quoteId,
        activeQuoteId,
        supabaseQuoteId: supabaseQuote?.id,
        hasQuote: !!(quoteId || activeQuoteId || supabaseQuote?.id),
        lineItemCount: quoteData.rows?.length,
      });

      setSaveStatus('saving');

      try {
        // Use existing quote ID from prop, state, or supabase query
        let currentQuoteId: string | null | undefined = quoteId || activeQuoteId || supabaseQuote?.id;
        console.log('[QuoteForm] Current quote ID resolved to:', currentQuoteId);

        // Create quote if it doesn't exist and we have a jobId or projectId
        if (!currentQuoteId && (jobId || projectId)) {
          console.log('[QuoteForm] No quote exists, creating new quote...');
          currentQuoteId = await createQuote({
            jobId: jobId || undefined,
            projectId: projectId || undefined,
            quoteReference: quoteData.referenceNumber,
            sellingCurrency: quoteData.sellingCurrency,
          });
          console.log('[QuoteForm] Create quote result:', { newQuoteId: currentQuoteId });
          if (currentQuoteId) {
            setActiveQuoteId(currentQuoteId);
          }
        }

        if (currentQuoteId) {
          // Save line items
          console.log('[QuoteForm] Saving line items to Supabase...');
          const supabaseItems = convertToSupabase(quoteData.rows, currentQuoteId);
          console.log('[QuoteForm] Converted items:', { count: supabaseItems.length });
          const saveResult = await saveAllLineItems(currentQuoteId, supabaseItems as QuoteLineItem[]);
          console.log('[QuoteForm] Save line items result:', { success: saveResult });

          // Calculate and update job totals (only if this is a job-level quote)
          if (jobId) {
            const lineItems = quoteData.rows.filter(r => r.type === 'lineItem') as LineItemRow[];
            const totalValue = lineItems.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0);
            const totalProfit = lineItems.reduce((sum, item) => {
              const netCost = item.listPrice * (1 - item.discount / 100) * item.exchangeRate;
              const marginValue = item.unitPrice - netCost;
              return sum + (marginValue * item.quantity);
            }, 0);

            console.log('[QuoteForm] Updating job totals:', { jobId, totalValue, totalProfit });
            await updateJobTotals(jobId, totalValue, totalProfit);
          }

          console.log('[QuoteForm] ========== AUTO-SAVE COMPLETE ==========');
          setSaveStatus('saved');
          setHasUnsavedChanges(false);

          // Reset to idle after 2 seconds
          setTimeout(() => setSaveStatus('idle'), 2000);
        } else {
          console.error('[QuoteForm] ========== AUTO-SAVE FAILED ==========');
          console.error('[QuoteForm] No quote ID available after creation attempt');
        }
      } catch (err) {
        console.error('[QuoteForm] ========== AUTO-SAVE ERROR ==========');
        console.error('[QuoteForm] Auto-save error:', err);
        setSaveStatus('error');
      }
    }, 2000); // 2 second debounce

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [jobId, projectId, isInitialized, hasUnsavedChanges, quoteId, activeQuoteId, supabaseQuote?.id, quoteData, createQuote, saveAllLineItems, updateJobTotals, convertToSupabase, setSaveStatus]);

  // Warn user before navigating away with unsaved changes
  useEffect(() => {
    const hasQuoteIdentifier = !!(quoteId || activeQuoteId || jobId || projectId);
    if (!hasQuoteIdentifier || !hasUnsavedChanges) return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = 'You have unsaved changes. Are you sure you want to leave?';
      return e.returnValue;
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [quoteId, activeQuoteId, jobId, projectId, hasUnsavedChanges]);

  // Copy invoice address to delivery when checkbox is toggled
  useEffect(() => {
    if (copyToDelivery) {
      setQuoteData((prev) => ({
        ...prev,
        deliveryAddress: { ...prev.invoiceAddress },
      }));
    }
  }, [copyToDelivery, quoteData.invoiceAddress]);

  const updateField = (field: keyof QuoteData, value: string | number) => {
    setQuoteData((prev) => ({ ...prev, [field]: value }));
  };

  const updateInvoiceAddress = (address: Address) => {
    setQuoteData((prev) => ({ ...prev, invoiceAddress: address }));
  };

  const updateDeliveryAddress = (address: Address) => {
    setQuoteData((prev) => ({ ...prev, deliveryAddress: address }));
  };

  const updateTFPContact = (field: keyof TFPContact, value: string) => {
    setQuoteData((prev) => ({
      ...prev,
      tfpContact: { ...prev.tfpContact, [field]: value },
    }));
  };

  // Handle subsidiary change - also updates default selling currency
  const handleSubsidiaryChange = (subsidiary: TFPSubsidiary) => {
    const defaultCurrency = SUBSIDIARY_OPTIONS.find(s => s.value === subsidiary)?.defaultCurrency || 'GBP';
    setQuoteData((prev) => ({
      ...prev,
      subsidiary,
      sellingCurrency: defaultCurrency,
    }));
  };

  // Helper to propagate job numbers from headings to line items
  const propagateJobNumbers = (rows: QuoteRow[]): QuoteRow[] => {
    let currentJobNumber = '';
    return rows.map(row => {
      if (row.type === 'heading') {
        currentJobNumber = row.jobNumber;
        return row;
      } else if (row.type === 'lineItem' && row.jobNumberInherited) {
        return { ...row, jobNumber: currentJobNumber };
      }
      return row;
    });
  };

  const updateRow = (id: string, field: string, value: string | number | boolean) => {
    setQuoteData((prev) => {
      let updatedRows = prev.rows.map((row) => {
        if (row.id !== id) return row;

        if (row.type === 'lineItem') {
          const updatedItem = { ...row, [field]: value } as LineItemRow;

          // Auto-calculate unitPrice when pricing fields change (including exchange rate)
          if (field === 'listPrice' || field === 'discount' || field === 'margin' || field === 'exchangeRate') {
            updatedItem.unitPrice = calculateUnitPrice(
              field === 'listPrice' ? (value as number) : updatedItem.listPrice,
              field === 'discount' ? (value as number) : updatedItem.discount,
              field === 'margin' ? (value as number) : updatedItem.margin,
              field === 'exchangeRate' ? (value as number) : updatedItem.exchangeRate
            );
          }

          // If job number is manually changed, mark as not inherited
          if (field === 'jobNumber') {
            updatedItem.jobNumberInherited = false;
          }

          return updatedItem;
        } else if (row.type === 'heading') {
          return { ...row, [field]: value } as HeadingRow;
        } else {
          return { ...row, [field]: value } as SubheadingRow;
        }
      });

      // Propagate job numbers if a heading's job number changed
      const changedRow = prev.rows.find(r => r.id === id);
      if (changedRow?.type === 'heading' && field === 'jobNumber') {
        updatedRows = propagateJobNumbers(updatedRows);
      }

      return { ...prev, rows: updatedRows };
    });

    // Trigger auto-save when we have a quote identifier
    if (quoteId || activeQuoteId || jobId || projectId) {
      setHasUnsavedChanges(true);
    }
  };

  const updateLineItemImage = (id: string, image: string | undefined) => {
    setQuoteData((prev) => ({
      ...prev,
      rows: prev.rows.map((row) =>
        row.type === 'lineItem' && row.id === id ? { ...row, image } : row
      ),
    }));
  };

  const updateLineItemFabricImage = (id: string, fabricImage: string | undefined) => {
    setQuoteData((prev) => ({
      ...prev,
      rows: prev.rows.map((row) =>
        row.type === 'lineItem' && row.id === id ? { ...row, fabricImage } : row
      ),
    }));
  };

  // Handle context image upload for subheadings (for scene generation)
  const handleContextImageUpload = async (base64: string, file: File) => {
    const effectiveQuoteId = quoteId || activeQuoteId || supabaseQuote?.id;
    if (!contextImageUploadSubheading || !effectiveQuoteId) return;

    // Upload to Supabase storage via API
    const response = await fetch('/api/upload-context-image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        base64,
        quoteId: effectiveQuoteId,
        subheadingId: contextImageUploadSubheading.id,
        filename: file.name,
      }),
    });

    const result = await response.json();
    if (result.success && result.imageUrl) {
      // Update the subheading row with the context image URL
      setQuoteData((prev) => ({
        ...prev,
        rows: prev.rows.map((row) =>
          row.type === 'subheading' && row.id === contextImageUploadSubheading.id
            ? { ...row, contextImageUrl: result.imageUrl }
            : row
        ),
      }));
      setHasUnsavedChanges(true);
    } else {
      throw new Error(result.error || 'Failed to upload image');
    }
  };

  // Handle purchasing currency change - auto-fetch exchange rate to selling currency
  const handleCurrencyChange = async (id: string, purchasingCurrency: PurchasingCurrency) => {
    // Set the currency immediately
    updateRow(id, 'purchasingCurrency', purchasingCurrency);

    // Fetch and update exchange rate (from purchasing to selling currency)
    if (purchasingCurrency === quoteData.sellingCurrency) {
      updateRow(id, 'exchangeRate', 1);
    } else {
      setLoadingExchangeRates(prev => new Set(prev).add(id));
      const rate = await fetchExchangeRate(purchasingCurrency, quoteData.sellingCurrency);
      updateRow(id, 'exchangeRate', rate);
      setLoadingExchangeRates(prev => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  // Refresh exchange rate for a specific line item (from purchasing to selling currency)
  const refreshExchangeRate = async (id: string, purchasingCurrency: PurchasingCurrency) => {
    if (purchasingCurrency === quoteData.sellingCurrency) return;

    setLoadingExchangeRates(prev => new Set(prev).add(id));
    const rate = await fetchExchangeRate(purchasingCurrency, quoteData.sellingCurrency);
    updateRow(id, 'exchangeRate', rate);
    setLoadingExchangeRates(prev => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  };

  const addHeading = () => {
    const newHeading = emptyHeading();
    setQuoteData((prev) => ({
      ...prev,
      rows: [...prev.rows, newHeading],
    }));
    // When in a project context, sync heading to create/update job
    if (projectId) {
      syncHeadingToJob(projectId, newHeading);
    }
    // Trigger auto-save when we have a quote identifier
    if (quoteId || activeQuoteId || jobId || projectId) {
      setHasUnsavedChanges(true);
    }
  };

  const addSubheading = () => {
    setQuoteData((prev) => ({
      ...prev,
      rows: [...prev.rows, emptySubheading()],
    }));
    if (quoteId || activeQuoteId || jobId || projectId) {
      setHasUnsavedChanges(true);
    }
  };

  const addLineItem = () => {
    setQuoteData((prev) => {
      const newItem = emptyLineItem();
      const newRows = [...prev.rows, newItem];
      return { ...prev, rows: propagateJobNumbers(newRows) };
    });
    if (quoteId || activeQuoteId || jobId || projectId) {
      setHasUnsavedChanges(true);
    }
  };

  // Add products from AI screenshot capture
  const handleAddCapturedProducts = (products: CapturedProduct[]) => {
    const newItems: LineItemRow[] = products.map((product) => ({
      id: generateId(),
      type: 'lineItem' as const,
      jobNumber: '',
      jobNumberInherited: true,
      productCode: product.product_code || '',
      productName: product.description || '',
      vendor: product.matchedVendor ? getVendorDisplayName(product.matchedVendor) : (product.vendor_name || ''),
      category: product.category || 'Seating',
      quantity: product.quantity || 1,
      unitPrice: 0,
      listPrice: product.list_price || 0,
      discount: product.discount_percent || 0,
      margin: 40, // Default margin
      gpa: 0,
      opsAdminPercent: 4,
      purchasingCurrency: (product.currency as PurchasingCurrency) || 'GBP',
      exchangeRate: 1,
      supplierDeliveryCost: 0,
    }));

    setQuoteData((prev) => {
      const newRows = [...prev.rows, ...newItems];
      return { ...prev, rows: propagateJobNumbers(newRows) };
    });
    if (quoteId || activeQuoteId || jobId || projectId) {
      setHasUnsavedChanges(true);
    }
  };

  // Add items from supplier quote import
  const handleImportSupplierQuote = (items: ImportedLineItem[], quoteInfo: QuoteInfo) => {
    const newItems: LineItemRow[] = items.map((item) => ({
      id: generateId(),
      type: 'lineItem' as const,
      jobNumber: '',
      jobNumberInherited: true,
      productCode: item.product_code || '',
      productName: item.description || '',
      vendor: item.matchedVendor ? getVendorDisplayName(item.matchedVendor) : (quoteInfo.vendor_name || ''),
      category: item.category || 'Seating',
      quantity: item.quantity || 1,
      unitPrice: 0,
      listPrice: item.list_price || 0,
      discount: item.discount_percent || 0,
      margin: 40, // Default margin
      gpa: 0,
      opsAdminPercent: 4,
      purchasingCurrency: (quoteInfo.currency as PurchasingCurrency) || 'GBP',
      exchangeRate: 1,
      supplierDeliveryCost: 0,
    }));

    setQuoteData((prev) => {
      const newRows = [...prev.rows, ...newItems];
      return { ...prev, rows: propagateJobNumbers(newRows) };
    });
    if (quoteId || activeQuoteId || jobId || projectId) {
      setHasUnsavedChanges(true);
    }
  };

  // Insert a heading below a specific index
  const insertHeadingBelow = (index: number) => {
    const newHeading = emptyHeading();
    setQuoteData((prev) => {
      const newRows = [...prev.rows];
      newRows.splice(index + 1, 0, newHeading);
      return { ...prev, rows: propagateJobNumbers(newRows) };
    });
    setFocusRowId(newHeading.id);
    setInsertMenuOpenFor(null);
    // When in a project context, sync heading to create/update job
    if (projectId) {
      syncHeadingToJob(projectId, newHeading);
    }
    if (quoteId || activeQuoteId || jobId || projectId) {
      setHasUnsavedChanges(true);
    }
  };

  // Insert a subheading below a specific index
  const insertSubheadingBelow = (index: number) => {
    const newSubheading = emptySubheading();
    setQuoteData((prev) => {
      const newRows = [...prev.rows];
      newRows.splice(index + 1, 0, newSubheading);
      return { ...prev, rows: newRows };
    });
    setFocusRowId(newSubheading.id);
    setInsertMenuOpenFor(null);
    if (quoteId || activeQuoteId || jobId || projectId) {
      setHasUnsavedChanges(true);
    }
  };

  // Insert a line item below a specific index
  const insertLineItemBelow = (index: number) => {
    const newItem = emptyLineItem();
    setQuoteData((prev) => {
      const newRows = [...prev.rows];
      newRows.splice(index + 1, 0, newItem);
      return { ...prev, rows: propagateJobNumbers(newRows) };
    });
    setFocusRowId(newItem.id);
    setInsertMenuOpenFor(null);
    if (quoteId || activeQuoteId || jobId || projectId) {
      setHasUnsavedChanges(true);
    }
  };

  const removeRow = (id: string) => {
    // Don't allow removing the last row
    if (quoteData.rows.length === 1) return;
    setQuoteData((prev) => ({
      ...prev,
      rows: propagateJobNumbers(prev.rows.filter((row) => row.id !== id)),
    }));
    if (quoteId || activeQuoteId || jobId || projectId) {
      setHasUnsavedChanges(true);
    }
  };

  const duplicateRow = (index: number) => {
    setQuoteData((prev) => {
      const rowToDuplicate = prev.rows[index];
      if (rowToDuplicate.type !== 'lineItem') return prev; // Only duplicate line items

      // Create a copy with a new ID
      const duplicatedRow: LineItemRow = {
        ...rowToDuplicate,
        id: generateId(),
      };

      // Insert the duplicate immediately after the original
      const newRows = [...prev.rows];
      newRows.splice(index + 1, 0, duplicatedRow);

      return { ...prev, rows: propagateJobNumbers(newRows) };
    });
    if (quoteId || activeQuoteId || jobId || projectId) {
      setHasUnsavedChanges(true);
    }
  };

  const moveRow = (index: number, direction: 'up' | 'down') => {
    const newIndex = direction === 'up' ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= quoteData.rows.length) return;

    setQuoteData((prev) => {
      const rows = [...prev.rows];
      [rows[index], rows[newIndex]] = [rows[newIndex], rows[index]];
      return { ...prev, rows: propagateJobNumbers(rows) };
    });
    if (quoteId || activeQuoteId || jobId || projectId) {
      setHasUnsavedChanges(true);
    }
  };

  // Handle drag and drop reorder
  const handleDragReorder = (oldIndex: number, newIndex: number) => {
    setQuoteData((prev) => {
      const newRows = arrayMove(prev.rows, oldIndex, newIndex);
      return { ...prev, rows: propagateJobNumbers(newRows) };
    });
    if (quoteId || activeQuoteId || jobId || projectId) {
      setHasUnsavedChanges(true);
    }
  };

  // Toggle collapse state for a heading
  const toggleHeadingCollapse = (headingId: string) => {
    setCollapsedHeadings(prev => {
      const next = new Set(prev);
      if (next.has(headingId)) {
        next.delete(headingId);
      } else {
        next.add(headingId);
      }
      return next;
    });
  };

  // Expand all headings
  const expandAllHeadings = () => {
    setCollapsedHeadings(new Set());
  };

  // Collapse all headings
  const collapseAllHeadings = () => {
    const headingIds = quoteData.rows
      .filter((row): row is HeadingRow => row.type === 'heading')
      .map(row => row.id);
    setCollapsedHeadings(new Set(headingIds));
  };

  // PO Selection functions
  const togglePOSelection = (itemId: string) => {
    setSelectedForPO(prev => {
      const next = new Set(prev);
      if (next.has(itemId)) {
        next.delete(itemId);
      } else {
        next.add(itemId);
      }
      return next;
    });
  };

  // Get visible line items (not under collapsed headings and not already PO'd)
  const getVisibleLineItems = (): LineItemRow[] => {
    return quoteData.rows.filter((row, index): row is LineItemRow => {
      if (row.type !== 'lineItem') return false;
      if (isRowHidden(index)) return false;
      if (hasLineItemPO(row.id)) return false;
      return true;
    });
  };

  // Select all visible line items for PO
  const selectAllForPO = () => {
    const visibleItems = getVisibleLineItems();
    setSelectedForPO(new Set(visibleItems.map(item => item.id)));
  };

  // Deselect all
  const deselectAllForPO = () => {
    setSelectedForPO(new Set());
  };

  // Check if all visible items are selected
  const areAllVisibleSelected = (): boolean => {
    const visibleItems = getVisibleLineItems();
    if (visibleItems.length === 0) return false;
    return visibleItems.every(item => selectedForPO.has(item.id));
  };

  // Get selected line items
  const getSelectedLineItems = (): LineItemRow[] => {
    return quoteData.rows.filter((row): row is LineItemRow =>
      row.type === 'lineItem' && selectedForPO.has(row.id)
    );
  };

  // Count items (subheadings + line items) in a section under a heading
  const countSectionItems = (headingIndex: number): number => {
    let count = 0;
    for (let i = headingIndex + 1; i < quoteData.rows.length; i++) {
      if (quoteData.rows[i].type === 'heading') break;
      count++;
    }
    return count;
  };

  // Check if a row should be hidden (is under a collapsed heading)
  const isRowHidden = (index: number): boolean => {
    // Find the most recent heading before this row
    for (let i = index - 1; i >= 0; i--) {
      const row = quoteData.rows[i];
      if (row.type === 'heading') {
        return collapsedHeadings.has(row.id);
      }
    }
    return false;
  };

  const calculateSubtotal = () => {
    return quoteData.rows
      .filter((row): row is LineItemRow => row.type === 'lineItem')
      .reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  };

  // Get unique filter options from current line items
  const filterOptions = useMemo(() => {
    const lineItems = quoteData.rows.filter((r): r is LineItemRow => r.type === 'lineItem');
    return {
      vendors: [...new Set(lineItems.map(r => r.vendor).filter(Boolean))].sort(),
      categories: [...new Set(lineItems.map(r => r.category).filter(Boolean))].sort(),
      jobNumbers: [...new Set(lineItems.map(r => r.jobNumber).filter(Boolean))].sort(),
    };
  }, [quoteData.rows]);

  // Check if any filters are active
  const hasActiveFilters = useMemo(() => {
    return (
      filters.vendor !== null ||
      filters.category !== null ||
      filters.jobNumber !== null ||
      filters.currencies.length > 0 ||
      filters.opsAdminType !== null
    );
  }, [filters]);

  // Get all line items (unfiltered)
  const allLineItems = useMemo(() => {
    return quoteData.rows.filter((row): row is LineItemRow => row.type === 'lineItem');
  }, [quoteData.rows]);

  // Apply filters to get filtered line items
  const filteredLineItems = useMemo(() => {
    if (!hasActiveFilters) return allLineItems;

    return allLineItems.filter(row => {
      if (filters.vendor && row.vendor !== filters.vendor) return false;
      if (filters.category && row.category !== filters.category) return false;
      if (filters.jobNumber && row.jobNumber !== filters.jobNumber) return false;
      if (filters.currencies.length > 0 && !filters.currencies.includes(row.purchasingCurrency)) return false;
      if (filters.opsAdminType !== null && row.opsAdminPercent !== filters.opsAdminType) return false;
      return true;
    });
  }, [allLineItems, filters, hasActiveFilters]);

  // Get IDs of filtered line items for visibility checks
  const filteredLineItemIds = useMemo(() => {
    return new Set(filteredLineItems.map(item => item.id));
  }, [filteredLineItems]);

  // Sort filtered rows
  const sortedFilteredLineItems = useMemo(() => {
    if (!sortConfig.field) return filteredLineItems;

    return [...filteredLineItems].sort((a, b) => {
      const field = sortConfig.field as keyof LineItemRow;
      let aVal: string | number | boolean | undefined = a[field];
      let bVal: string | number | boolean | undefined = b[field];

      // Special handling for vendor field - use display name for sorting
      if (field === 'vendor') {
        aVal = getVendorDisplayName(String(aVal || ''));
        bVal = getVendorDisplayName(String(bVal || ''));
      }

      // Handle null/undefined/empty
      if (!aVal && !bVal) return 0;
      if (!aVal) return 1;
      if (!bVal) return -1;

      let compare: number;
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        compare = aVal - bVal;
      } else {
        compare = String(aVal).localeCompare(String(bVal));
      }

      return sortConfig.direction === 'asc' ? compare : -compare;
    });
  }, [filteredLineItems, sortConfig]);

  // Handle column header click for sorting
  const handleSort = (field: string) => {
    setSortConfig(prev => ({
      field,
      direction: prev.field === field && prev.direction === 'asc' ? 'desc' : 'asc',
    }));
  };

  // Clear all filters
  const clearFilters = () => {
    setFilters({
      vendor: null,
      category: null,
      jobNumber: null,
      currencies: [],
      opsAdminType: null,
    });
    setSortConfig({ field: null, direction: 'asc' });
  };

  // Calculate summary financials for a given set of line items
  const calculateSummaryForItems = (lineItems: LineItemRow[]) => {
    // Total Revenue (client-facing price in selling currency)
    const totalRevenue = lineItems.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);

    // Total Cost (net cost + delivery costs in selling currency)
    const totalCost = lineItems.reduce((sum, item) => {
      const unitNetCostSelling = calculateNetCostSelling(item.listPrice, item.discount, item.exchangeRate);
      const totalItemCostSelling = unitNetCostSelling * item.quantity;
      const deliverySelling = calculateDeliveryCostSelling(item.supplierDeliveryCost, item.exchangeRate);
      return sum + totalItemCostSelling + deliverySelling;
    }, 0);

    // Total Margin (before GPA) in selling currency
    const totalMargin = totalRevenue - totalCost;

    // Overall Margin % (before GPA)
    const overallMarginPercent = totalRevenue > 0 ? (totalMargin / totalRevenue) * 100 : 0;

    // Total GPA (rebate on net cost) in selling currency
    const totalGPA = lineItems.reduce((sum, item) => {
      const netPrice = calculateNetPrice(item.listPrice, item.discount);
      const itemNetCostSelling = netPrice * item.quantity * item.exchangeRate;
      return sum + (itemNetCostSelling * (item.gpa / 100));
    }, 0);

    // Total Ops Admin Cost: Unit Price × Quantity × (Ops % / 100)
    const totalOpsAdmin = lineItems.reduce((sum, item) => {
      return sum + (item.unitPrice * item.quantity * (item.opsAdminPercent / 100));
    }, 0);

    // Total True Profit (margin + GPA) in selling currency
    const totalTrueProfit = totalMargin + totalGPA;

    // True Margin % (including GPA)
    const trueMarginPercent = totalRevenue > 0 ? (totalTrueProfit / totalRevenue) * 100 : 0;

    return { totalRevenue, totalCost, totalMargin, overallMarginPercent, totalGPA, totalOpsAdmin, totalTrueProfit, trueMarginPercent };
  };

  // Filtered summary (only when filters are active)
  const filteredSummary = useMemo(() => {
    if (!hasActiveFilters) return null;
    return calculateSummaryForItems(filteredLineItems);
  }, [filteredLineItems, hasActiveFilters]);

  // Calculate summary financials for internal view (all in selling currency)
  const calculateSummaryFinancials = () => {
    const lineItems = quoteData.rows.filter((row): row is LineItemRow => row.type === 'lineItem');

    // Total Revenue (client-facing price in selling currency)
    const totalRevenue = lineItems.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);

    // Total Cost (net cost + delivery costs in selling currency)
    const totalCost = lineItems.reduce((sum, item) => {
      const unitNetCostSelling = calculateNetCostSelling(item.listPrice, item.discount, item.exchangeRate);
      const totalItemCostSelling = unitNetCostSelling * item.quantity;
      const deliverySelling = calculateDeliveryCostSelling(item.supplierDeliveryCost, item.exchangeRate);
      return sum + totalItemCostSelling + deliverySelling;
    }, 0);

    // Total Margin (before GPA) in selling currency
    const totalMargin = totalRevenue - totalCost;

    // Overall Margin % (before GPA)
    const overallMarginPercent = totalRevenue > 0 ? (totalMargin / totalRevenue) * 100 : 0;

    // Total GPA (rebate on net cost) in selling currency
    const totalGPA = lineItems.reduce((sum, item) => {
      const netPrice = calculateNetPrice(item.listPrice, item.discount);
      const itemNetCostSelling = netPrice * item.quantity * item.exchangeRate;
      return sum + (itemNetCostSelling * (item.gpa / 100));
    }, 0);

    // Total Ops Admin Cost: Unit Price × Quantity × (Ops % / 100)
    const totalOpsAdmin = lineItems.reduce((sum, item) => {
      return sum + (item.unitPrice * item.quantity * (item.opsAdminPercent / 100));
    }, 0);

    // Total True Profit (margin + GPA) in selling currency
    const totalTrueProfit = totalMargin + totalGPA;

    // True Margin % (including GPA)
    const trueMarginPercent = totalRevenue > 0 ? (totalTrueProfit / totalRevenue) * 100 : 0;

    return { totalRevenue, totalCost, totalMargin, overallMarginPercent, totalGPA, totalOpsAdmin, totalTrueProfit, trueMarginPercent };
  };

  const generatePDF = async () => {
    setIsGenerating(true);
    try {
      const blob = await pdf(<QuotePDF data={quoteData} />).toBlob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${quoteData.referenceNumber}-${quoteData.clientName || 'quote'}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error generating PDF:', error);
      alert('Error generating PDF. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  // Export to NetSuite Excel format
  const exportToNetSuite = () => {
    // Build supplier lookup map from suppliers data
    const supplierLookup = new Map<string, { name: string; netsuiteId: string | null }>();
    if (suppliers) {
      suppliers.forEach((s) => {
        supplierLookup.set(s.name, { name: s.name, netsuiteId: s.netsuiteId });
      });
    }

    // Get the current heading's job number as default
    const firstHeading = quoteData.rows.find((r): r is HeadingRow => r.type === 'heading');
    const defaultJobNumber = firstHeading?.jobNumber || jobData?.jobNumber || '';

    // Build export context
    const context: ExportContext = {
      clientName: clientName || quoteData.clientName || '',
      projectName: projectName || quoteData.projectName || '',
      fcName: quoteData.tfpContact.name || '',
      jobNumber: defaultJobNumber,
      jobName: jobData?.jobName || firstHeading?.title || '',
      clientDeliveryDate: jobData?.deliveryDate || null,
      subsidiaryName: quoteData.subsidiary,
      supplierLookup,
    };

    try {
      downloadNetSuiteExcel(quoteData, context);
    } catch (error) {
      console.error('Error exporting to NetSuite:', error);
      alert('Error exporting to NetSuite format. Please try again.');
    }
  };

  // Export to Schedule (UK format) Excel
  const exportToSchedule = () => {
    // Get the current heading's job number as default
    const firstHeading = quoteData.rows.find((r): r is HeadingRow => r.type === 'heading');

    // Build schedule export context
    const context: ScheduleExportContext = {
      projectName: projectName || quoteData.projectName || '',
      clientName: clientName || quoteData.clientName || '',
      clientAddress: [
        quoteData.invoiceAddress.addressLine1,
        quoteData.invoiceAddress.addressLine2,
        quoteData.invoiceAddress.city,
        quoteData.invoiceAddress.postcode,
        quoteData.invoiceAddress.country,
      ].filter(Boolean).join(', '),
      projectAddress: [
        quoteData.deliveryAddress.addressLine1,
        quoteData.deliveryAddress.addressLine2,
        quoteData.deliveryAddress.city,
        quoteData.deliveryAddress.postcode,
        quoteData.deliveryAddress.country,
      ].filter(Boolean).join(', '),
      tfpContactName: quoteData.tfpContact.name || '',
      tfpContactTel: quoteData.tfpContact.tel || quoteData.tfpContact.mobile || '',
      tfpContactEmail: quoteData.tfpContact.email || '',
      clientContactName: quoteData.invoiceAddress.contactName || '',
      projectContactName: quoteData.deliveryAddress.contactName || '',
      currency: quoteData.sellingCurrency,
      currencySymbol: sellCurrencySymbol,
      jobs: [{
        jobNumber: firstHeading?.jobNumber || jobData?.jobNumber || '',
        quoteReference: quoteData.referenceNumber,
        jobDescription: jobData?.jobName || firstHeading?.title || '',
        installCommenceDate: '',
        installCompletedDate: '',
        productTotal: productSubtotal,
        deliveryInstallation: 0,
        total: totalExVat,
        invoiceNo: ''
      }]
    };

    try {
      downloadScheduleExcel(quoteData, context);
    } catch (error) {
      console.error('Error exporting schedule:', error);
      alert('Error exporting schedule. Please try again.');
    }
  };

  // Export to Schedule PDF (UK format) using Puppeteer
  const exportToSchedulePDF = async () => {
    // Get the current heading's job number as default
    const firstHeading = quoteData.rows.find((r): r is HeadingRow => r.type === 'heading');

    // Build schedule export context (same as Excel export)
    const context: ScheduleExportContext = {
      projectName: projectName || quoteData.projectName || '',
      clientName: clientName || quoteData.clientName || '',
      clientAddress: [
        quoteData.invoiceAddress.addressLine1,
        quoteData.invoiceAddress.addressLine2,
        quoteData.invoiceAddress.city,
        quoteData.invoiceAddress.postcode,
        quoteData.invoiceAddress.country,
      ].filter(Boolean).join(', '),
      projectAddress: [
        quoteData.deliveryAddress.addressLine1,
        quoteData.deliveryAddress.addressLine2,
        quoteData.deliveryAddress.city,
        quoteData.deliveryAddress.postcode,
        quoteData.deliveryAddress.country,
      ].filter(Boolean).join(', '),
      tfpContactName: quoteData.tfpContact.name || '',
      tfpContactTel: quoteData.tfpContact.tel || quoteData.tfpContact.mobile || '',
      tfpContactEmail: quoteData.tfpContact.email || '',
      clientContactName: quoteData.invoiceAddress.contactName || '',
      projectContactName: quoteData.deliveryAddress.contactName || '',
      currency: quoteData.sellingCurrency,
      currencySymbol: sellCurrencySymbol,
      jobs: [{
        jobNumber: firstHeading?.jobNumber || jobData?.jobNumber || '',
        quoteReference: quoteData.referenceNumber,
        jobDescription: jobData?.jobName || firstHeading?.title || '',
        installCommenceDate: '',
        installCompletedDate: '',
        productTotal: productSubtotal,
        deliveryInstallation: 0,
        total: totalExVat,
        invoiceNo: ''
      }]
    };

    try {
      await downloadSchedulePDFPuppeteer(quoteData, context);
    } catch (error) {
      console.error('Error generating schedule PDF:', error);
      alert('Error generating schedule PDF. Please try again.');
    }
  };

  const productSubtotal = calculateSubtotal();
  const totalExVat = productSubtotal + quoteData.adminFixedCost;
  const vat = totalExVat * 0.2;
  const total = totalExVat + vat;
  const summaryFinancials = calculateSummaryFinancials();
  const sellCurrencySymbol = getSellingCurrencySymbol(quoteData.sellingCurrency);

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 mx-auto" style={{ maxWidth: '95vw' }}>
      {/* Header */}
      <div className="mb-8">
        {/* Breadcrumb Navigation */}
        <div className="flex items-center gap-2 mb-3">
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
          {jobId && jobData?.project ? (
            <>
              <Link
                href={`/project/${jobData.project.id}`}
                className="text-sm font-medium transition-colors hover:opacity-80"
                style={{ color: '#285742' }}
              >
                {jobData.project.name}
              </Link>
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-gray-300" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
              </svg>
              <Link
                href={`/job/${jobId}`}
                className="text-sm font-medium transition-colors hover:opacity-80"
                style={{ color: '#285742' }}
              >
                {jobData.jobNumber}
              </Link>
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-gray-300" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
              </svg>
              <span className="text-sm text-gray-500">Quote</span>
            </>
          ) : jobId ? (
            <>
              <Link
                href={`/job/${jobId}`}
                className="text-sm font-medium transition-colors hover:opacity-80"
                style={{ color: '#285742' }}
              >
                {jobData?.jobNumber || 'Job'}
              </Link>
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-gray-300" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
              </svg>
              <span className="text-sm text-gray-500">Quote</span>
            </>
          ) : (
            <span className="text-sm text-gray-500">Quote Generator</span>
          )}
        </div>
        <div className="flex items-center gap-3">
          <h1 className="text-3xl font-bold" style={{ color: '#100c08' }}>
            Quote Generator
          </h1>
          {/* Save status indicator for Supabase mode */}
          {jobId && (
            <span className={`text-sm px-2 py-1 rounded ${
              saveStatus === 'saving' ? 'bg-yellow-100 text-yellow-700' :
              saveStatus === 'saved' ? 'bg-green-100 text-green-700' :
              saveStatus === 'error' ? 'bg-red-100 text-red-700' :
              'bg-gray-100 text-gray-500'
            }`}>
              {saveStatus === 'saving' ? 'Saving...' :
               saveStatus === 'saved' ? 'Saved' :
               saveStatus === 'error' ? 'Error saving' :
               ''}
            </span>
          )}
        </div>
        <p className="mt-1" style={{ color: '#285742' }}>
          The Furniture Practice
        </p>
      </div>

      {/* Quote Details Card */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
        <div className="flex justify-between items-start mb-4">
          <h2 className="text-lg font-semibold" style={{ color: '#100c08' }}>
            Quote Details
          </h2>
          <div className="text-right px-4 py-2 rounded" style={{ backgroundColor: '#e4e4ce' }}>
            <span className="text-xs uppercase tracking-wide" style={{ color: '#263c56' }}>
              Reference
            </span>
            <p className="text-lg font-mono font-semibold" style={{ color: '#285742' }}>
              {quoteData.referenceNumber || '...'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-4">
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: '#263c56' }}>
              Subsidiary
            </label>
            <select
              value={quoteData.subsidiary}
              onChange={(e) => handleSubsidiaryChange(e.target.value as TFPSubsidiary)}
              className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded-md transition-colors"
              style={{ cursor: 'pointer' }}
            >
              {SUBSIDIARY_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: '#263c56' }}>
              Selling Currency
            </label>
            <select
              value={quoteData.sellingCurrency}
              onChange={(e) => updateField('sellingCurrency', e.target.value)}
              className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded-md transition-colors"
              style={{ cursor: 'pointer' }}
            >
              {SELLING_CURRENCY_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
          <FormInput
            label="Client Name"
            value={quoteData.clientName}
            onChange={(v) => updateField('clientName', v)}
            placeholder="Enter client name"
          />
          <FormInput
            label="Project Name"
            value={quoteData.projectName}
            onChange={(v) => updateField('projectName', v)}
            placeholder="Enter project name"
          />
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: '#263c56' }}>
              Quote Date
            </label>
            <input
              type="date"
              value={quoteData.quoteDate}
              onChange={(e) => updateField('quoteDate', e.target.value)}
              className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded-md transition-colors"
              onFocus={(e) => {
                e.target.style.borderColor = '#285742';
                e.target.style.boxShadow = '0 0 0 2px rgba(40, 87, 66, 0.1)';
              }}
              onBlur={(e) => {
                e.target.style.borderColor = '#d1d5db';
                e.target.style.boxShadow = 'none';
              }}
            />
          </div>
        </div>

        {/* Second row: Quote Contact and Admin Fixed Cost */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: '#263c56' }}>
              Quote Contact
            </label>
            <input
              type="text"
              value={quoteData.quoteContact}
              onChange={(e) => updateField('quoteContact', e.target.value)}
              className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded-md transition-colors"
              placeholder="Client contact name"
              onFocus={(e) => {
                e.target.style.borderColor = '#285742';
                e.target.style.boxShadow = '0 0 0 2px rgba(40, 87, 66, 0.1)';
              }}
              onBlur={(e) => {
                e.target.style.borderColor = '#d1d5db';
                e.target.style.boxShadow = 'none';
              }}
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: '#263c56' }}>
              Admin Fixed Cost
            </label>
            <div className="flex items-center">
              <span className="text-sm text-gray-500 mr-1">{sellCurrencySymbol}</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={quoteData.adminFixedCost || ''}
                onChange={(e) => updateField('adminFixedCost', parseFloat(e.target.value) || 0)}
                className="flex-1 px-2 py-1.5 text-sm border border-gray-300 rounded-md text-right transition-colors"
                placeholder="0.00"
                onFocus={(e) => {
                  e.target.style.borderColor = '#285742';
                  e.target.style.boxShadow = '0 0 0 2px rgba(40, 87, 66, 0.1)';
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = '#d1d5db';
                  e.target.style.boxShadow = 'none';
                }}
              />
            </div>
          </div>
          <div className="md:col-span-2">
            <button
              type="button"
              onClick={() => setShowWarehouseFields(!showWarehouseFields)}
              className={`text-xs font-medium px-2 py-1 rounded transition-colors ${
                showWarehouseFields
                  ? 'bg-amber-100 text-amber-700'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {showWarehouseFields ? '▼ Hide Warehouse Fields' : '▶ Show Warehouse Fields'}
            </button>
            {showWarehouseFields && (
              <div className="grid grid-cols-2 gap-2 mt-2">
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: '#263c56' }}>
                    NL Warehouse
                  </label>
                  <input
                    type="text"
                    value={quoteData.nlWarehouse}
                    onChange={(e) => updateField('nlWarehouse', e.target.value)}
                    className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded-md transition-colors"
                    placeholder="NL warehouse"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: '#263c56' }}>
                    UK Warehouse
                  </label>
                  <input
                    type="text"
                    value={quoteData.ukWarehouse}
                    onChange={(e) => updateField('ukWarehouse', e.target.value)}
                    className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded-md transition-colors"
                    placeholder="UK warehouse"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* TFP Contact Card */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
        <h2 className="text-lg font-semibold mb-4" style={{ color: '#100c08' }}>
          TFP Contact
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <FormInput
            label="Contact Name"
            value={quoteData.tfpContact.name}
            onChange={(v) => updateTFPContact('name', v)}
            placeholder="Your name"
          />
          <FormInput
            label="Tel"
            value={quoteData.tfpContact.tel}
            onChange={(v) => updateTFPContact('tel', v)}
            placeholder="Telephone"
            type="tel"
          />
          <FormInput
            label="Mobile"
            value={quoteData.tfpContact.mobile}
            onChange={(v) => updateTFPContact('mobile', v)}
            placeholder="Mobile"
            type="tel"
          />
          <FormInput
            label="Email"
            value={quoteData.tfpContact.email}
            onChange={(v) => updateTFPContact('email', v)}
            placeholder="Email"
            type="email"
          />
        </div>
      </div>

      {/* Addresses - Collapsible */}
      <CollapsibleSection title="Addresses" defaultOpen={false}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <AddressForm
            title="Invoice Address"
            address={quoteData.invoiceAddress}
            onChange={updateInvoiceAddress}
          />
          <div>
            <div className="flex items-center gap-2 mb-3">
              <input
                type="checkbox"
                id="copyAddress"
                checked={copyToDelivery}
                onChange={(e) => setCopyToDelivery(e.target.checked)}
                className="rounded border-gray-300"
                style={{ accentColor: '#285742' }}
              />
              <label htmlFor="copyAddress" className="text-xs" style={{ color: '#6b7280' }}>
                Same as invoice address
              </label>
            </div>
            <AddressForm
              title="Delivery Address"
              address={quoteData.deliveryAddress}
              onChange={updateDeliveryAddress}
            />
          </div>
        </div>
      </CollapsibleSection>

      {/* Summary Financials Bar */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-6">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="text-xs uppercase tracking-wide font-medium" style={{ color: '#6b7280' }}>Revenue</span>
            <span className="text-lg font-semibold" style={{ color: '#285742' }}>{sellCurrencySymbol}{summaryFinancials.totalRevenue.toFixed(2)}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs uppercase tracking-wide font-medium" style={{ color: '#6b7280' }}>Cost</span>
            <span className="text-lg font-semibold" style={{ color: '#92400e' }}>{sellCurrencySymbol}{summaryFinancials.totalCost.toFixed(2)}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs uppercase tracking-wide font-medium" style={{ color: '#6b7280' }}>Margin</span>
            <span className="text-lg font-semibold" style={{ color: summaryFinancials.totalMargin >= 0 ? '#285742' : '#dc2626' }}>
              {sellCurrencySymbol}{summaryFinancials.totalMargin.toFixed(2)}
            </span>
          </div>
          <div className="flex items-center gap-2 px-2 py-1 rounded" style={{ backgroundColor: summaryFinancials.overallMarginPercent >= 20 ? '#dcfce7' : summaryFinancials.overallMarginPercent >= 10 ? '#fef3c7' : '#fee2e2' }}>
            <span className="text-xs uppercase tracking-wide font-medium" style={{ color: '#6b7280' }}>Margin %</span>
            <span className="text-lg font-bold" style={{ color: summaryFinancials.overallMarginPercent >= 20 ? '#166534' : summaryFinancials.overallMarginPercent >= 10 ? '#92400e' : '#dc2626' }}>
              {summaryFinancials.overallMarginPercent.toFixed(1)}%
            </span>
          </div>
          <div className="border-l border-gray-300 h-8 mx-2"></div>
          <div className="flex items-center gap-2">
            <span className="text-xs uppercase tracking-wide font-medium" style={{ color: '#6b7280' }}>GPA</span>
            <span className="text-lg font-semibold" style={{ color: '#7c3aed' }}>{sellCurrencySymbol}{summaryFinancials.totalGPA.toFixed(2)}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs uppercase tracking-wide font-medium" style={{ color: '#6b7280' }}>Ops Admin</span>
            <span className="text-lg font-semibold" style={{ color: '#ea580c' }}>{sellCurrencySymbol}{summaryFinancials.totalOpsAdmin.toFixed(2)}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs uppercase tracking-wide font-medium" style={{ color: '#6b7280' }}>True Profit</span>
            <span className="text-lg font-semibold" style={{ color: summaryFinancials.totalTrueProfit >= 0 ? '#166534' : '#dc2626' }}>
              {sellCurrencySymbol}{summaryFinancials.totalTrueProfit.toFixed(2)}
            </span>
          </div>
          <div className="flex items-center gap-2 px-2 py-1 rounded" style={{ backgroundColor: summaryFinancials.trueMarginPercent >= 20 ? '#dcfce7' : summaryFinancials.trueMarginPercent >= 10 ? '#fef3c7' : '#fee2e2' }}>
            <span className="text-xs uppercase tracking-wide font-medium" style={{ color: '#6b7280' }}>True %</span>
            <span className="text-lg font-bold" style={{ color: summaryFinancials.trueMarginPercent >= 20 ? '#166534' : summaryFinancials.trueMarginPercent >= 10 ? '#92400e' : '#dc2626' }}>
              {summaryFinancials.trueMarginPercent.toFixed(1)}%
            </span>
          </div>
        </div>
      </div>

      {/* Filtered Summary Bar - Only shown when filters are active */}
      {hasActiveFilters && filteredSummary && (
        <div className="bg-blue-50 rounded-lg shadow-sm border border-blue-200 p-4 mb-6">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2 pr-4 border-r border-blue-300">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-blue-600" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M3 3a1 1 0 011-1h12a1 1 0 011 1v3a1 1 0 01-.293.707L12 11.414V15a1 1 0 01-.293.707l-2 2A1 1 0 018 17v-5.586L3.293 6.707A1 1 0 013 6V3z" clipRule="evenodd" />
              </svg>
              <span className="text-sm font-semibold text-blue-700">
                Filtered: {filteredLineItems.length} of {allLineItems.length} items
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs uppercase tracking-wide font-medium" style={{ color: '#6b7280' }}>Revenue</span>
              <span className="text-lg font-semibold" style={{ color: '#285742' }}>{sellCurrencySymbol}{filteredSummary.totalRevenue.toFixed(2)}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs uppercase tracking-wide font-medium" style={{ color: '#6b7280' }}>Cost</span>
              <span className="text-lg font-semibold" style={{ color: '#92400e' }}>{sellCurrencySymbol}{filteredSummary.totalCost.toFixed(2)}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs uppercase tracking-wide font-medium" style={{ color: '#6b7280' }}>Margin</span>
              <span className="text-lg font-semibold" style={{ color: filteredSummary.totalMargin >= 0 ? '#285742' : '#dc2626' }}>
                {sellCurrencySymbol}{filteredSummary.totalMargin.toFixed(2)}
              </span>
            </div>
            <div className="flex items-center gap-2 px-2 py-1 rounded" style={{ backgroundColor: filteredSummary.overallMarginPercent >= 20 ? '#dcfce7' : filteredSummary.overallMarginPercent >= 10 ? '#fef3c7' : '#fee2e2' }}>
              <span className="text-xs uppercase tracking-wide font-medium" style={{ color: '#6b7280' }}>Margin %</span>
              <span className="text-lg font-bold" style={{ color: filteredSummary.overallMarginPercent >= 20 ? '#166534' : filteredSummary.overallMarginPercent >= 10 ? '#92400e' : '#dc2626' }}>
                {filteredSummary.overallMarginPercent.toFixed(1)}%
              </span>
            </div>
            <div className="border-l border-blue-300 h-8 mx-2"></div>
            <div className="flex items-center gap-2">
              <span className="text-xs uppercase tracking-wide font-medium" style={{ color: '#6b7280' }}>GPA</span>
              <span className="text-lg font-semibold" style={{ color: '#7c3aed' }}>{sellCurrencySymbol}{filteredSummary.totalGPA.toFixed(2)}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs uppercase tracking-wide font-medium" style={{ color: '#6b7280' }}>True Profit</span>
              <span className="text-lg font-semibold" style={{ color: filteredSummary.totalTrueProfit >= 0 ? '#166534' : '#dc2626' }}>
                {sellCurrencySymbol}{filteredSummary.totalTrueProfit.toFixed(2)}
              </span>
            </div>
            <div className="flex items-center gap-2 px-2 py-1 rounded" style={{ backgroundColor: filteredSummary.trueMarginPercent >= 20 ? '#dcfce7' : filteredSummary.trueMarginPercent >= 10 ? '#fef3c7' : '#fee2e2' }}>
              <span className="text-xs uppercase tracking-wide font-medium" style={{ color: '#6b7280' }}>True %</span>
              <span className="text-lg font-bold" style={{ color: filteredSummary.trueMarginPercent >= 20 ? '#166534' : filteredSummary.trueMarginPercent >= 10 ? '#92400e' : '#dc2626' }}>
                {filteredSummary.trueMarginPercent.toFixed(1)}%
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Quote Items Card */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center gap-4">
            <h2 className="text-lg font-semibold" style={{ color: '#100c08' }}>
              Quote Items
            </h2>
            {/* Expand/Collapse All buttons - only show if there are headings */}
            {quoteData.rows.some(row => row.type === 'heading') && (
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={expandAllHeadings}
                  className="px-2 py-1 text-xs font-medium rounded transition-colors"
                  style={{ color: '#6b7280', backgroundColor: 'transparent' }}
                  onMouseOver={(e) => {
                    e.currentTarget.style.backgroundColor = '#f3f4f6';
                  }}
                  onMouseOut={(e) => {
                    e.currentTarget.style.backgroundColor = 'transparent';
                  }}
                  title="Expand all sections"
                >
                  Expand All
                </button>
                <button
                  type="button"
                  onClick={collapseAllHeadings}
                  className="px-2 py-1 text-xs font-medium rounded transition-colors"
                  style={{ color: '#6b7280', backgroundColor: 'transparent' }}
                  onMouseOver={(e) => {
                    e.currentTarget.style.backgroundColor = '#f3f4f6';
                  }}
                  onMouseOut={(e) => {
                    e.currentTarget.style.backgroundColor = 'transparent';
                  }}
                  title="Collapse all sections"
                >
                  Collapse All
                </button>
              </div>
            )}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={addHeading}
              className="px-3 py-1.5 text-sm font-medium rounded-md transition-colors"
              style={{ color: '#285742', backgroundColor: 'rgba(40, 87, 66, 0.1)' }}
              onMouseOver={(e) => {
                e.currentTarget.style.backgroundColor = 'rgba(40, 87, 66, 0.2)';
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.backgroundColor = 'rgba(40, 87, 66, 0.1)';
              }}
            >
              + Heading
            </button>
            <button
              type="button"
              onClick={addSubheading}
              className="px-3 py-1.5 text-sm font-medium rounded-md transition-colors"
              style={{ color: '#92400e', backgroundColor: 'rgba(228, 228, 206, 0.5)' }}
              onMouseOver={(e) => {
                e.currentTarget.style.backgroundColor = 'rgba(228, 228, 206, 0.8)';
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.backgroundColor = 'rgba(228, 228, 206, 0.5)';
              }}
            >
              + Subheading
            </button>
            <button
              type="button"
              onClick={addLineItem}
              className="px-3 py-1.5 text-sm font-medium rounded-md transition-colors"
              style={{ color: '#285742', backgroundColor: 'transparent', border: '1px solid #285742' }}
              onMouseOver={(e) => {
                e.currentTarget.style.backgroundColor = 'rgba(40, 87, 66, 0.1)';
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.backgroundColor = 'transparent';
              }}
            >
              + Item
            </button>
            {/* AI Capture buttons */}
            <div className="w-px h-6 bg-gray-300 mx-1"></div>
            <button
              type="button"
              onClick={() => setShowScreenshotCaptureModal(true)}
              className="px-3 py-1.5 text-sm font-medium rounded-md transition-colors flex items-center gap-1.5"
              style={{ color: '#7c3aed', backgroundColor: 'rgba(124, 58, 237, 0.1)' }}
              onMouseOver={(e) => {
                e.currentTarget.style.backgroundColor = 'rgba(124, 58, 237, 0.2)';
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.backgroundColor = 'rgba(124, 58, 237, 0.1)';
              }}
              title="Capture product from screenshot using AI"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              Capture
            </button>
            <button
              type="button"
              onClick={() => setShowSupplierQuoteModal(true)}
              className="px-3 py-1.5 text-sm font-medium rounded-md transition-colors flex items-center gap-1.5"
              style={{ color: '#059669', backgroundColor: 'rgba(5, 150, 105, 0.1)' }}
              onMouseOver={(e) => {
                e.currentTarget.style.backgroundColor = 'rgba(5, 150, 105, 0.2)';
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.backgroundColor = 'rgba(5, 150, 105, 0.1)';
              }}
              title="Import items from supplier quote PDF/image"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Import Quote
            </button>
            {/* Intercompany toggle */}
            <div className="w-px h-6 bg-gray-300 mx-1"></div>
            <button
              type="button"
              onClick={() => {
                const newValue = !showIntercompanyColumns;
                setShowIntercompanyColumns(newValue);
                if (typeof window !== 'undefined') {
                  localStorage.setItem('smash_show_intercompany', String(newValue));
                }
              }}
              className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors flex items-center gap-1.5 ${
                showIntercompanyColumns
                  ? 'bg-blue-100 text-blue-700 border border-blue-300'
                  : 'bg-gray-100 text-gray-600 border border-gray-300'
              }`}
              title={showIntercompanyColumns ? 'Hide intercompany columns' : 'Show intercompany columns'}
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
              </svg>
              IC {showIntercompanyColumns ? 'On' : 'Off'}
            </button>
            {/* Intrastat/Customs toggle */}
            <button
              type="button"
              onClick={() => {
                const newValue = !showIntrastatColumns;
                setShowIntrastatColumns(newValue);
                if (typeof window !== 'undefined') {
                  localStorage.setItem('smash_show_intrastat', String(newValue));
                }
              }}
              className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors flex items-center gap-1.5 ${
                showIntrastatColumns
                  ? 'bg-amber-100 text-amber-700 border border-amber-300'
                  : 'bg-gray-100 text-gray-600 border border-gray-300'
              }`}
              title={showIntrastatColumns ? 'Hide Intrastat/Customs columns' : 'Show Intrastat/Customs columns'}
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
              </svg>
              Intrastat {showIntrastatColumns ? 'On' : 'Off'}
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center gap-3 py-3 px-1 mb-4 border-b border-gray-200">
          <div className="flex items-center gap-1.5 text-gray-500">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M3 3a1 1 0 011-1h12a1 1 0 011 1v3a1 1 0 01-.293.707L12 11.414V15a1 1 0 01-.293.707l-2 2A1 1 0 018 17v-5.586L3.293 6.707A1 1 0 013 6V3z" clipRule="evenodd" />
            </svg>
            <span className="text-xs font-medium">Filter:</span>
          </div>

          {/* Vendor filter */}
          <select
            value={filters.vendor || ''}
            onChange={(e) => setFilters(prev => ({ ...prev, vendor: e.target.value || null }))}
            className="px-2 py-1 text-sm border border-gray-300 rounded-md bg-white min-w-[140px]"
          >
            <option value="">All Vendors</option>
            {filterOptions.vendors.map(v => (
              <option key={v} value={v}>{getVendorDisplayName(v)}</option>
            ))}
          </select>

          {/* Category filter */}
          <select
            value={filters.category || ''}
            onChange={(e) => setFilters(prev => ({ ...prev, category: e.target.value || null }))}
            className="px-2 py-1 text-sm border border-gray-300 rounded-md bg-white min-w-[160px]"
          >
            <option value="">All Categories</option>
            {filterOptions.categories.map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          {/* Job Number filter */}
          <select
            value={filters.jobNumber || ''}
            onChange={(e) => setFilters(prev => ({ ...prev, jobNumber: e.target.value || null }))}
            className="px-2 py-1 text-sm border border-gray-300 rounded-md bg-white min-w-[120px]"
          >
            <option value="">All Jobs</option>
            {filterOptions.jobNumbers.map(j => (
              <option key={j} value={j}>{j}</option>
            ))}
          </select>

          {/* Currency chips */}
          <div className="flex items-center gap-1">
            {(['GBP', 'USD', 'EUR', 'INR'] as const).map(currency => (
              <button
                key={currency}
                type="button"
                onClick={() => {
                  setFilters(prev => ({
                    ...prev,
                    currencies: prev.currencies.includes(currency)
                      ? prev.currencies.filter(c => c !== currency)
                      : [...prev.currencies, currency]
                  }));
                }}
                className={`px-2 py-0.5 text-xs font-medium rounded transition-colors ${
                  filters.currencies.includes(currency)
                    ? 'bg-blue-100 text-blue-700 border border-blue-300'
                    : 'bg-gray-100 text-gray-600 border border-gray-200 hover:bg-gray-200'
                }`}
              >
                {currency}
              </button>
            ))}
          </div>

          {/* Ops Admin filter */}
          <select
            value={filters.opsAdminType === null ? '' : filters.opsAdminType}
            onChange={(e) => setFilters(prev => ({ ...prev, opsAdminType: e.target.value === '' ? null : Number(e.target.value) }))}
            className="px-2 py-1 text-sm border border-gray-300 rounded-md bg-white min-w-[130px]"
          >
            <option value="">All Ops Admin</option>
            <option value="4">4% (Warehouse)</option>
            <option value="2">2% (Direct)</option>
            <option value="0">0% (Non-product)</option>
          </select>

          {/* Clear filters button */}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="px-2 py-1 text-xs font-medium text-red-600 bg-red-50 border border-red-200 rounded-md hover:bg-red-100 transition-colors flex items-center gap-1"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
              Clear
            </button>
          )}

          {/* Sort indicator */}
          {sortConfig.field && (
            <div className="flex items-center gap-1 ml-2 px-2 py-1 bg-gray-100 rounded-md text-xs text-gray-600">
              <span>Sorted by: {sortConfig.field}</span>
              <span className="font-medium">{sortConfig.direction === 'asc' ? '↑' : '↓'}</span>
            </div>
          )}
        </div>

        <div className="overflow-x-auto -mx-4 sm:-mx-6 px-4 sm:px-6" style={{ scrollBehavior: 'smooth' }}>
          <SortableList
            items={quoteData.rows}
            onReorder={handleDragReorder}
          >
          <table className="w-full text-sm" style={{ minWidth: `${2600 + (showIntercompanyColumns ? 1200 : 0) + (showIntrastatColumns ? 700 : 0)}px`, borderSpacing: '0 4px', borderCollapse: 'separate' }}>
            <thead>
              {/* Column group headers */}
              <tr>
                <th colSpan={9} className="py-1 px-2 text-left text-xs font-normal" style={{ color: '#6b7280' }}></th>
                <th colSpan={16} className="py-1 px-2 text-center text-xs font-medium rounded-t" style={{ backgroundColor: '#fef3c7', color: '#92400e' }}>
                  Internal Pricing (not shown on PDF)
                </th>
                {showIntercompanyColumns && (
                  <th colSpan={13} className="py-1 px-2 text-center text-xs font-medium rounded-t" style={{ backgroundColor: '#dbeafe', color: '#1e40af' }}>
                    Intercompany
                  </th>
                )}
                {showIntrastatColumns && (
                  <th colSpan={7} className="py-1 px-2 text-center text-xs font-medium rounded-t" style={{ backgroundColor: '#fef3c7', color: '#b45309' }}>
                    Intrastat / Customs
                  </th>
                )}
                <th colSpan={4} className="py-1 px-2 text-center text-xs font-normal" style={{ color: '#6b7280' }}></th>
              </tr>
              <tr style={{ borderBottom: '2px solid #285742' }}>
                <th style={{ width: '36px', minWidth: '36px' }}></th>
                {/* PO checkbox column */}
                <th className="text-center py-2 px-1 font-medium" style={{ color: '#7c3aed', width: '40px', minWidth: '40px' }}>
                  <div className="flex flex-col items-center gap-1">
                    <span className="text-xs">PO</span>
                    <input
                      type="checkbox"
                      checked={areAllVisibleSelected()}
                      onChange={(e) => e.target.checked ? selectAllForPO() : deselectAllForPO()}
                      className="rounded border-purple-300 text-purple-600 focus:ring-purple-500"
                      style={{ accentColor: '#7c3aed' }}
                      title="Select all visible items for PO"
                    />
                  </div>
                </th>
                <th className="text-left py-2 px-2 font-medium" style={{ color: '#263c56', width: '95px', minWidth: '95px' }}>
                  Job #
                </th>
                <th
                  className="text-left py-2 px-2 font-medium cursor-pointer hover:bg-gray-50 select-none"
                  style={{ color: '#263c56', width: '100px', minWidth: '100px' }}
                  onClick={() => handleSort('productCode')}
                  title="Click to sort by Product Code"
                >
                  <span className="flex items-center gap-1">
                    Product Code
                    {sortConfig.field === 'productCode' && (
                      <span className="text-blue-600">{sortConfig.direction === 'asc' ? '↑' : '↓'}</span>
                    )}
                  </span>
                </th>
                <th className="text-left py-2 px-2 font-medium" style={{ color: '#263c56', width: '136px', minWidth: '136px' }}>
                  Image
                </th>
                <th className="text-left py-2 px-2 font-medium" style={{ color: '#263c56', width: '136px', minWidth: '136px' }}>
                  Fabric
                </th>
                <th
                  className="text-left py-2 px-2 font-medium cursor-pointer hover:bg-gray-50 select-none"
                  style={{ color: '#263c56', width: '380px', minWidth: '300px', maxWidth: '400px' }}
                  onClick={() => handleSort('productName')}
                  title="Click to sort by Description"
                >
                  <span className="flex items-center gap-1">
                    Description
                    {sortConfig.field === 'productName' && (
                      <span className="text-blue-600">{sortConfig.direction === 'asc' ? '↑' : '↓'}</span>
                    )}
                  </span>
                </th>
                <th
                  className="text-left py-2 px-2 font-medium cursor-pointer hover:bg-gray-50 select-none"
                  style={{ color: '#263c56', width: '160px', minWidth: '140px' }}
                  onClick={() => handleSort('vendor')}
                  title="Click to sort by Vendor"
                >
                  <span className="flex items-center gap-1">
                    Vendor
                    {sortConfig.field === 'vendor' && (
                      <span className="text-blue-600">{sortConfig.direction === 'asc' ? '↑' : '↓'}</span>
                    )}
                  </span>
                </th>
                <th
                  className="text-left py-2 px-2 font-medium cursor-pointer hover:bg-gray-50 select-none"
                  style={{ color: '#263c56', width: '180px', minWidth: '160px' }}
                  onClick={() => handleSort('category')}
                  title="Click to sort by Category"
                >
                  <span className="flex items-center gap-1">
                    Category
                    {sortConfig.field === 'category' && (
                      <span className="text-blue-600">{sortConfig.direction === 'asc' ? '↑' : '↓'}</span>
                    )}
                  </span>
                </th>
                {/* Internal pricing columns */}
                <th className="text-center py-2 px-2 font-medium" style={{ color: '#92400e', backgroundColor: '#fef3c7', width: '95px', minWidth: '95px' }}>
                  Purchase Currency
                </th>
                <th className="text-right py-2 px-2 font-medium" style={{ color: '#92400e', backgroundColor: '#fef3c7', width: '100px', minWidth: '100px' }}>
                  List Price
                </th>
                <th className="text-right py-2 px-2 font-medium" style={{ color: '#92400e', backgroundColor: '#fef3c7', width: '70px', minWidth: '70px' }}>
                  Disc %
                </th>
                <th className="text-right py-2 px-2 font-medium" style={{ color: '#92400e', backgroundColor: '#fef3c7', width: '90px', minWidth: '90px' }}>
                  Net Price
                </th>
                <th className="text-right py-2 px-2 font-medium" style={{ color: '#92400e', backgroundColor: '#fef3c7', width: '100px', minWidth: '100px' }}>
                  Exch Rate
                </th>
                <th
                  className="text-right py-2 px-2 font-medium cursor-pointer hover:bg-amber-100 select-none"
                  style={{ color: '#92400e', backgroundColor: '#fef3c7', width: '70px', minWidth: '70px' }}
                  onClick={() => handleSort('margin')}
                  title="Click to sort by Margin %"
                >
                  <span className="flex items-center justify-end gap-1">
                    Margin %
                    {sortConfig.field === 'margin' && (
                      <span className="text-blue-600">{sortConfig.direction === 'asc' ? '↑' : '↓'}</span>
                    )}
                  </span>
                </th>
                <th className="text-right py-2 px-2 font-medium" style={{ color: '#92400e', backgroundColor: '#fef3c7', width: '85px', minWidth: '85px' }}>
                  Margin {sellCurrencySymbol}
                </th>
                <th className="text-right py-2 px-2 font-medium" style={{ color: '#92400e', backgroundColor: '#fef3c7', width: '70px', minWidth: '70px' }}>
                  GPA %
                </th>
                <th className="text-right py-2 px-2 font-medium" style={{ color: '#92400e', backgroundColor: '#fef3c7', width: '85px', minWidth: '85px' }}>
                  GPA {sellCurrencySymbol}
                </th>
                <th className="text-center py-2 px-2 font-medium" style={{ color: '#92400e', backgroundColor: '#fef3c7', width: '80px', minWidth: '80px' }} title="4% = Via warehouse, 2% = Direct to site, 0% = Non-product">
                  Ops %
                </th>
                <th className="text-right py-2 px-2 font-medium" style={{ color: '#92400e', backgroundColor: '#fef3c7', width: '90px', minWidth: '90px' }}>
                  Ops {sellCurrencySymbol}
                </th>
                <th className="text-right py-2 px-2 font-medium" style={{ color: '#92400e', backgroundColor: '#fef3c7', width: '90px', minWidth: '90px' }}>
                  Profit {sellCurrencySymbol}
                </th>
                <th className="text-right py-2 px-2 font-medium" style={{ color: '#92400e', backgroundColor: '#fef3c7', width: '75px', minWidth: '75px' }}>
                  True %
                </th>
                <th className="text-right py-2 px-2 font-medium" style={{ color: '#92400e', backgroundColor: '#fef3c7', width: '100px', minWidth: '100px' }}>
                  Net Cost {sellCurrencySymbol}
                </th>
                <th className="text-right py-2 px-2 font-medium" style={{ color: '#92400e', backgroundColor: '#fef3c7', width: '90px', minWidth: '90px' }}>
                  Delivery
                </th>
                <th className="text-right py-2 px-2 font-medium" style={{ color: '#92400e', backgroundColor: '#fef3c7', width: '90px', minWidth: '90px' }}>
                  Delivery {sellCurrencySymbol}
                </th>
                {/* Intercompany columns */}
                {showIntercompanyColumns && (
                  <>
                    <th className="text-center py-2 px-2 font-medium" style={{ color: '#1e40af', backgroundColor: '#dbeafe', width: '40px', minWidth: '40px' }}>
                      IC?
                    </th>
                    <th className="text-left py-2 px-2 font-medium" style={{ color: '#1e40af', backgroundColor: '#dbeafe', width: '100px', minWidth: '100px' }}>
                      IC Sub
                    </th>
                    <th className="text-left py-2 px-2 font-medium" style={{ color: '#1e40af', backgroundColor: '#dbeafe', width: '80px', minWidth: '80px' }}>
                      IC Job #
                    </th>
                    <th className="text-right py-2 px-2 font-medium" style={{ color: '#1e40af', backgroundColor: '#dbeafe', width: '70px', minWidth: '70px' }}>
                      IC %
                    </th>
                    <th className="text-right py-2 px-2 font-medium" style={{ color: '#1e40af', backgroundColor: '#dbeafe', width: '90px', minWidth: '90px' }}>
                      IC Rate
                    </th>
                    <th className="text-right py-2 px-2 font-medium" style={{ color: '#1e40af', backgroundColor: '#dbeafe', width: '100px', minWidth: '100px' }}>
                      IC Total+Del
                    </th>
                    <th className="text-right py-2 px-2 font-medium" style={{ color: '#1e40af', backgroundColor: '#dbeafe', width: '90px', minWidth: '90px' }}>
                      IC Net+Del
                    </th>
                    <th className="text-right py-2 px-2 font-medium" style={{ color: '#1e40af', backgroundColor: '#dbeafe', width: '70px', minWidth: '70px' }}>
                      IC Marg%
                    </th>
                    <th className="text-right py-2 px-2 font-medium" style={{ color: '#1e40af', backgroundColor: '#dbeafe', width: '90px', minWidth: '90px' }}>
                      IC Profit
                    </th>
                    <th className="text-right py-2 px-2 font-medium" style={{ color: '#1e40af', backgroundColor: '#dbeafe', width: '80px', minWidth: '80px' }}>
                      Rev Marg%
                    </th>
                    <th className="text-right py-2 px-2 font-medium" style={{ color: '#1e40af', backgroundColor: '#dbeafe', width: '90px', minWidth: '90px' }}>
                      Rev Profit
                    </th>
                    <th className="text-right py-2 px-2 font-medium" style={{ color: '#1e40af', backgroundColor: '#dbeafe', width: '80px', minWidth: '80px' }}>
                      Rev+GPA%
                    </th>
                    <th className="text-right py-2 px-2 font-medium" style={{ color: '#1e40af', backgroundColor: '#dbeafe', width: '90px', minWidth: '90px' }}>
                      Rev+GPA
                    </th>
                  </>
                )}
                {/* Intrastat/Customs columns */}
                {showIntrastatColumns && (
                  <>
                    <th className="text-left py-2 px-2 font-medium" style={{ color: '#b45309', backgroundColor: '#fef3c7', width: '100px', minWidth: '100px' }}>
                      Origin
                    </th>
                    <th className="text-left py-2 px-2 font-medium" style={{ color: '#b45309', backgroundColor: '#fef3c7', width: '100px', minWidth: '100px' }}>
                      Commodity
                    </th>
                    <th className="text-right py-2 px-2 font-medium" style={{ color: '#b45309', backgroundColor: '#fef3c7', width: '80px', minWidth: '80px' }}>
                      Net kg
                    </th>
                    <th className="text-right py-2 px-2 font-medium" style={{ color: '#b45309', backgroundColor: '#fef3c7', width: '80px', minWidth: '80px' }}>
                      Gross kg
                    </th>
                    <th className="text-right py-2 px-2 font-medium" style={{ color: '#b45309', backgroundColor: '#fef3c7', width: '70px', minWidth: '70px' }}>
                      Pkgs
                    </th>
                    <th className="text-left py-2 px-2 font-medium" style={{ color: '#b45309', backgroundColor: '#fef3c7', width: '100px', minWidth: '100px' }}>
                      FSC Mix
                    </th>
                    <th className="text-left py-2 px-2 font-medium" style={{ color: '#b45309', backgroundColor: '#fef3c7', width: '100px', minWidth: '100px' }}>
                      FSC Type
                    </th>
                  </>
                )}
                {/* Client-facing columns */}
                <th
                  className="text-right py-2 px-2 font-medium cursor-pointer hover:bg-green-50 select-none"
                  style={{ color: '#285742', width: '90px', minWidth: '90px' }}
                  onClick={() => handleSort('unitPrice')}
                  title="Click to sort by Unit Price"
                >
                  <span className="flex items-center justify-end gap-1">
                    Unit Price
                    {sortConfig.field === 'unitPrice' && (
                      <span className="text-blue-600">{sortConfig.direction === 'asc' ? '↑' : '↓'}</span>
                    )}
                  </span>
                </th>
                <th
                  className="text-right py-2 px-2 font-medium cursor-pointer hover:bg-gray-50 select-none"
                  style={{ color: '#263c56', width: '60px', minWidth: '60px' }}
                  onClick={() => handleSort('quantity')}
                  title="Click to sort by Quantity"
                >
                  <span className="flex items-center justify-end gap-1">
                    Qty
                    {sortConfig.field === 'quantity' && (
                      <span className="text-blue-600">{sortConfig.direction === 'asc' ? '↑' : '↓'}</span>
                    )}
                  </span>
                </th>
                <th className="text-right py-2 px-2 font-medium" style={{ color: '#263c56', width: '95px', minWidth: '95px' }}>
                  Total
                </th>
                <th style={{ width: '40px', minWidth: '40px' }}></th>
              </tr>
            </thead>
            <tbody>
              {/* Determine which rows to render based on filter/sort state */}
              {(() => {
                // When filtering or sorting is active, render sorted line items only
                const isFilteredOrSorted = hasActiveFilters || sortConfig.field;
                const rowsToRender: QuoteRow[] = isFilteredOrSorted
                  ? sortedFilteredLineItems
                  : quoteData.rows;

                return rowsToRender.map((row, index) => {
                const isFirst = index === 0;
                const isLast = index === rowsToRender.length - 1;

                // Skip headings/subheadings when filtering or sorting
                if (isFilteredOrSorted && row.type !== 'lineItem') {
                  return null;
                }

                // Render HEADING row
                if (row.type === 'heading') {
                  const isCollapsed = collapsedHeadings.has(row.id);
                  // Need original index for countSectionItems
                  const originalIndex = quoteData.rows.findIndex(r => r.id === row.id);
                  const sectionItemCount = countSectionItems(originalIndex);
                  const shouldFocus = focusRowId === row.id;
                  return (
                    <SortableRow key={row.id} id={row.id} className="group">
                      <DragHandleCell
                        className="py-2 px-1 align-middle"
                        style={{ backgroundColor: '#285742' }}
                        variant="dark"
                      >
                        {/* Collapse/Expand toggle - always visible */}
                        <button
                          type="button"
                          onClick={() => toggleHeadingCollapse(row.id)}
                          className="p-0.5 text-white/80 hover:text-white transition-colors"
                          title={isCollapsed ? 'Expand section' : 'Collapse section'}
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            className={`h-4 w-4 transition-transform duration-200 ${isCollapsed ? '-rotate-90' : ''}`}
                            viewBox="0 0 20 20"
                            fill="currentColor"
                          >
                            <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
                          </svg>
                        </button>
                        {/* Insert menu */}
                        <InsertMenu
                          rowId={row.id}
                          index={originalIndex}
                          isOpen={insertMenuOpenFor === row.id}
                          onToggle={setInsertMenuOpenFor}
                          onInsertHeading={insertHeadingBelow}
                          onInsertSubheading={insertSubheadingBelow}
                          onInsertLineItem={insertLineItemBelow}
                          variant="dark"
                        />
                        {/* Move controls - show on hover */}
                        <div className="flex flex-col gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button type="button" onClick={() => moveRow(originalIndex, 'up')} disabled={isFirst} className="p-0.5 text-white/60 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed" title="Move up">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M14.707 12.707a1 1 0 01-1.414 0L10 9.414l-3.293 3.293a1 1 0 01-1.414-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 010 1.414z" clipRule="evenodd" /></svg>
                          </button>
                          <button type="button" onClick={() => moveRow(originalIndex, 'down')} disabled={isLast} className="p-0.5 text-white/60 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed" title="Move down">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                          </button>
                        </div>
                      </DragHandleCell>
                      {/* Empty cell for PO column alignment */}
                      <td className="py-2 px-1" style={{ backgroundColor: '#285742', width: '40px', minWidth: '40px' }}></td>
                      {/* Job number input - aligned with Job # column */}
                      <td className="py-2 px-2" style={{ backgroundColor: '#285742', width: '95px', minWidth: '95px' }}>
                        <input
                          type="text"
                          value={row.jobNumber}
                          onChange={(e) => updateRow(row.id, 'jobNumber', e.target.value)}
                          className="w-full px-2 py-1.5 text-sm rounded bg-white/20 text-white placeholder-white/60 border-0 focus:bg-white/30 focus:outline-none"
                          placeholder="Job #"
                        />
                      </td>
                      <td colSpan={25 + (showIntercompanyColumns ? 13 : 0) + (showIntrastatColumns ? 7 : 0)} className="py-2 px-2" style={{ backgroundColor: '#285742' }}>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={row.title}
                            onChange={(e) => updateRow(row.id, 'title', e.target.value)}
                            className="flex-1 px-2 py-1.5 text-sm font-bold rounded bg-white/20 text-white placeholder-white/60 border-0 focus:bg-white/30 focus:outline-none"
                            placeholder="Section heading..."
                            ref={shouldFocus ? (el) => { if (el) { el.focus(); setFocusRowId(null); } } : undefined}
                          />
                          {isCollapsed && sectionItemCount > 0 && (
                            <span className="text-xs text-white/60 whitespace-nowrap">
                              ({sectionItemCount} item{sectionItemCount !== 1 ? 's' : ''})
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2 px-2 align-middle" style={{ backgroundColor: '#285742' }}>
                        <button type="button" onClick={() => removeRow(row.id)} disabled={quoteData.rows.length === 1} className="p-1.5 text-white/60 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed opacity-0 group-hover:opacity-100" title="Remove">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
                        </button>
                      </td>
                    </SortableRow>
                  );
                }

                // Render SUBHEADING row
                if (row.type === 'subheading') {
                  // Skip if under a collapsed heading
                  if (isRowHidden(index)) return null;
                  const shouldFocus = focusRowId === row.id;
                  return (
                    <SortableRow key={row.id} id={row.id} className="group">
                      <DragHandleCell
                        className="py-2 px-1 align-middle"
                        style={{ backgroundColor: '#e4e4ce' }}
                        variant="cream"
                      >
                        {/* Insert menu */}
                        <InsertMenu
                          rowId={row.id}
                          index={index}
                          isOpen={insertMenuOpenFor === row.id}
                          onToggle={setInsertMenuOpenFor}
                          onInsertHeading={insertHeadingBelow}
                          onInsertSubheading={insertSubheadingBelow}
                          onInsertLineItem={insertLineItemBelow}
                          variant="cream"
                        />
                        {/* Move controls - show on hover */}
                        <div className="flex flex-col gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button type="button" onClick={() => moveRow(index, 'up')} disabled={isFirst} className="p-0.5 text-gray-500 hover:text-gray-700 disabled:opacity-30 disabled:cursor-not-allowed" title="Move up">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M14.707 12.707a1 1 0 01-1.414 0L10 9.414l-3.293 3.293a1 1 0 01-1.414-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 010 1.414z" clipRule="evenodd" /></svg>
                          </button>
                          <button type="button" onClick={() => moveRow(index, 'down')} disabled={isLast} className="p-0.5 text-gray-500 hover:text-gray-700 disabled:opacity-30 disabled:cursor-not-allowed" title="Move down">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                          </button>
                        </div>
                      </DragHandleCell>
                      <td colSpan={27 + (showIntercompanyColumns ? 13 : 0) + (showIntrastatColumns ? 7 : 0)} className="py-2 px-2" style={{ backgroundColor: '#e4e4ce' }}>
                        <div className="flex items-center gap-3">
                          <input
                            type="text"
                            value={row.title}
                            onChange={(e) => updateRow(row.id, 'title', e.target.value)}
                            className="flex-1 px-2 py-1.5 text-sm font-medium rounded bg-white/50 border-0 focus:bg-white focus:outline-none"
                            style={{ color: '#263c56' }}
                            placeholder="Subheading..."
                            ref={shouldFocus ? (el) => { if (el) { el.focus(); setFocusRowId(null); } } : undefined}
                          />
                          {/* Context image and scene generator */}
                          <div className="flex items-center gap-2 flex-shrink-0">
                            {/* Context image thumbnail/upload */}
                            {row.contextImageUrl ? (
                              <button
                                type="button"
                                onClick={() => setContextImageUploadSubheading(row)}
                                className="relative group/img"
                                title="Click to change context image"
                              >
                                <img
                                  src={row.contextImageUrl}
                                  alt="Context"
                                  className="w-8 h-8 object-cover rounded border border-gray-300 hover:border-blue-400"
                                />
                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/img:opacity-100 rounded flex items-center justify-center transition-opacity">
                                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-white" viewBox="0 0 20 20" fill="currentColor">
                                    <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                                  </svg>
                                </div>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setContextImageUploadSubheading(row)}
                                className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                                title="Upload floor plan context image"
                              >
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                </svg>
                              </button>
                            )}
                            {/* Generate scene button */}
                            <button
                              type="button"
                              onClick={() => setGenerateSceneSubheading(row)}
                              disabled={!row.contextImageUrl || getProductsUnderSubheading(quoteData.rows, row.id).length === 0}
                              className="px-2 py-1 text-xs font-medium text-white bg-[#285742] hover:bg-[#1e4332] rounded disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 transition-colors"
                              title={!row.contextImageUrl ? 'Upload context image first' : getProductsUnderSubheading(quoteData.rows, row.id).length === 0 ? 'Add products to this section first' : 'Generate AI room scene'}
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                                <path d="M5 2a1 1 0 011 1v1h1a1 1 0 010 2H6v1a1 1 0 01-2 0V6H3a1 1 0 010-2h1V3a1 1 0 011-1zm0 10a1 1 0 011 1v1h1a1 1 0 110 2H6v1a1 1 0 11-2 0v-1H3a1 1 0 110-2h1v-1a1 1 0 011-1zM12 2a1 1 0 01.967.744L14.146 7.2 17.5 9.134a1 1 0 010 1.732l-3.354 1.935-1.18 4.455a1 1 0 01-1.933 0L9.854 12.8 6.5 10.866a1 1 0 010-1.732l3.354-1.935 1.18-4.455A1 1 0 0112 2z" />
                              </svg>
                              Scene
                            </button>
                          </div>
                        </div>
                      </td>
                      <td className="py-2 px-2 align-middle" style={{ backgroundColor: '#e4e4ce' }}>
                        <button type="button" onClick={() => removeRow(row.id)} disabled={quoteData.rows.length === 1} className="p-1.5 text-gray-500 hover:text-red-500 disabled:opacity-30 disabled:cursor-not-allowed opacity-0 group-hover:opacity-100" title="Remove">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
                        </button>
                      </td>
                    </SortableRow>
                  );
                }

                // Render LINE ITEM row
                // Skip if under a collapsed heading
                if (isRowHidden(index)) return null;

                const item = row;
                const netPrice = calculateNetPrice(item.listPrice, item.discount); // In purchasing currency
                const netCostSelling = calculateNetCostSelling(item.listPrice, item.discount, item.exchangeRate); // Single unit in selling currency
                const marginAmount = calculateMarginAmount(netCostSelling, item.unitPrice); // Margin in selling currency
                const totalNetCostSelling = calculateTotalNetCostSelling(netPrice, item.quantity, item.exchangeRate);
                const deliveryCostSelling = calculateDeliveryCostSelling(item.supplierDeliveryCost, item.exchangeRate);
                const purchaseCurrencySymbol = getPurchasingCurrencySymbol(item.purchasingCurrency);
                const sellingCurrencySymbol = getSellingCurrencySymbol(quoteData.sellingCurrency);
                const isLoadingRate = loadingExchangeRates.has(item.id);
                // GPA calculations
                const gpaAmount = totalNetCostSelling * (item.gpa / 100); // GPA rebate on total net cost
                const totalMarginForQty = marginAmount * item.quantity; // Total margin for quantity
                const totalProfit = totalMarginForQty + gpaAmount; // Margin + GPA
                const lineRevenue = item.quantity * item.unitPrice;
                const trueMarginPercent = lineRevenue > 0 ? (totalProfit / lineRevenue) * 100 : 0;
                const shouldFocusItem = focusRowId === item.id;

                // Intercompany calculations
                const icCalcs = item.isIntercompany
                  ? calculateIntercompanyFields(
                      netCostSelling,
                      item.quantity,
                      item.unitPrice,
                      item.supplierDeliveryCost,
                      item.exchangeRate,
                      gpaAmount,
                      item.icMarkupPercent || 10
                    )
                  : null;

                return (
                  <SortableRow
                    key={item.id}
                    id={item.id}
                    className="group transition-colors rounded-lg"
                    style={{ backgroundColor: 'white' }}
                    onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f9fafb'}
                    onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'white'}
                  >
                    {/* Reorder controls and insert menu */}
                    <DragHandleCell
                      className="py-3 px-1 align-middle"
                      variant="light"
                    >
                      {/* Insert menu */}
                      <InsertMenu
                        rowId={item.id}
                        index={index}
                        isOpen={insertMenuOpenFor === item.id}
                        onToggle={setInsertMenuOpenFor}
                        onInsertHeading={insertHeadingBelow}
                        onInsertSubheading={insertSubheadingBelow}
                        onInsertLineItem={insertLineItemBelow}
                        variant="light"
                      />
                      {/* Move controls - show on hover */}
                      <div className="flex flex-col gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button type="button" onClick={() => moveRow(index, 'up')} disabled={isFirst} className="p-0.5 text-gray-400 hover:text-gray-600 disabled:opacity-30 disabled:cursor-not-allowed transition-colors" title="Move up">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M14.707 12.707a1 1 0 01-1.414 0L10 9.414l-3.293 3.293a1 1 0 01-1.414-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 010 1.414z" clipRule="evenodd" /></svg>
                        </button>
                        <button type="button" onClick={() => moveRow(index, 'down')} disabled={isLast} className="p-0.5 text-gray-400 hover:text-gray-600 disabled:opacity-30 disabled:cursor-not-allowed transition-colors" title="Move down">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                        </button>
                      </div>
                    </DragHandleCell>
                    {/* PO Checkbox */}
                    <td className="py-3 px-1 align-middle text-center">
                      {hasLineItemPO(item.id) ? (
                        <div className="flex flex-col items-center gap-0.5">
                          <span className="text-xs font-medium text-purple-600" title={`PO: ${getPOForLineItem(item.id)}`}>
                            PO'd
                          </span>
                          <span className="text-[10px] text-purple-400 truncate max-w-[40px]" title={getPOForLineItem(item.id) || ''}>
                            {getPOForLineItem(item.id)?.split('-').slice(0, 2).join('-')}
                          </span>
                        </div>
                      ) : (
                        <input
                          type="checkbox"
                          checked={selectedForPO.has(item.id)}
                          onChange={() => togglePOSelection(item.id)}
                          className="rounded border-purple-300 text-purple-600 focus:ring-purple-500"
                          style={{ accentColor: '#7c3aed' }}
                          title="Select for Purchase Order"
                        />
                      )}
                    </td>
                    {/* Job Number */}
                    <td className="py-3 px-2 align-middle">
                      <input
                        type="text"
                        value={item.jobNumber}
                        onChange={(e) => updateRow(item.id, 'jobNumber', e.target.value)}
                        className={`w-full px-2 py-1.5 text-sm rounded border transition-colors ${item.jobNumberInherited ? 'bg-gray-50 text-gray-500 border-gray-200' : 'bg-white border-gray-300'}`}
                        placeholder="—"
                        title={item.jobNumberInherited ? 'Inherited from heading (edit to override)' : 'Manually set'}
                      />
                    </td>
                    {/* Product Code */}
                    <td className="py-3 px-2 align-middle">
                      <input
                        type="text"
                        value={item.productCode}
                        onChange={(e) => updateRow(item.id, 'productCode', e.target.value)}
                        className="w-full px-2 py-1.5 text-sm rounded border border-gray-300 transition-colors"
                        onFocus={(e) => { e.target.style.borderColor = '#285742'; e.target.style.boxShadow = '0 0 0 2px rgba(40, 87, 66, 0.1)'; }}
                        onBlur={(e) => { e.target.style.borderColor = '#d1d5db'; e.target.style.boxShadow = 'none'; }}
                        placeholder="SKU"
                      />
                    </td>
                    {/* Image */}
                    <td className="py-3 px-2 align-middle">
                      <ImageUploadButton itemId={item.id} currentImage={item.image} onImageChange={updateLineItemImage} onViewImage={setLightboxImage} />
                    </td>
                    {/* Fabric Image */}
                    <td className="py-3 px-2 align-middle">
                      <ImageUploadButton itemId={item.id} currentImage={item.fabricImage} onImageChange={updateLineItemFabricImage} onViewImage={setLightboxImage} imageType="fabric" />
                    </td>
                    {/* Description */}
                    <td className="py-3 px-2 align-top" style={{ maxWidth: '280px', minWidth: '200px' }}>
                      <textarea
                        value={item.productName}
                        onChange={(e) => {
                          updateRow(item.id, 'productName', e.target.value);
                          e.target.style.height = 'auto';
                          const newHeight = Math.min(Math.max(e.target.scrollHeight, 120), 200);
                          e.target.style.height = `${newHeight}px`;
                        }}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md transition-colors text-sm overflow-y-auto"
                        style={{ minHeight: '120px', maxHeight: '200px', resize: 'none' }}
                        onFocus={(e) => { e.target.style.borderColor = '#285742'; e.target.style.boxShadow = '0 0 0 2px rgba(40, 87, 66, 0.1)'; }}
                        onBlur={(e) => { e.target.style.borderColor = '#d1d5db'; e.target.style.boxShadow = 'none'; }}
                        placeholder="Product description"
                        ref={shouldFocusItem ? (el) => { if (el) { el.focus(); setFocusRowId(null); } } : undefined}
                      />
                    </td>
                    {/* Vendor */}
                    <td className="py-3 px-2 align-middle">
                      <SupplierCombobox
                        value={item.vendor}
                        onChange={(value) => updateRow(item.id, 'vendor', value)}
                      />
                    </td>
                    {/* Category */}
                    <td className="py-3 px-2 align-middle">
                      <CategoryCombobox
                        value={item.category}
                        onChange={(value) => updateRow(item.id, 'category', value)}
                      />
                    </td>
                    {/* Purchase Currency */}
                    <td className="py-3 px-2 align-middle" style={{ backgroundColor: '#fefce8' }}>
                      <select
                        value={item.purchasingCurrency}
                        onChange={(e) => handleCurrencyChange(item.id, e.target.value as PurchasingCurrency)}
                        className="w-full px-1 py-2 border border-amber-200 rounded-md text-sm bg-white transition-colors"
                        style={{ cursor: 'pointer' }}
                      >
                        {CURRENCY_OPTIONS.map(opt => (
                          <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                      </select>
                    </td>
                    {/* List Price (in purchasing currency) */}
                    <td className="py-3 px-2 align-middle" style={{ backgroundColor: '#fefce8' }}>
                      <div className="flex items-center">
                        <span className="text-sm text-amber-700 mr-1">{purchaseCurrencySymbol}</span>
                        <input type="number" min="0" step="0.01" value={item.listPrice || ''} onChange={(e) => updateRow(item.id, 'listPrice', parseFloat(e.target.value) || 0)} className="w-full px-2 py-2 border border-amber-200 rounded-md text-right transition-colors text-sm bg-white" onFocus={(e) => { e.target.style.borderColor = '#d97706'; e.target.style.boxShadow = '0 0 0 2px rgba(217, 119, 6, 0.1)'; }} onBlur={(e) => { e.target.style.borderColor = '#fde68a'; e.target.style.boxShadow = 'none'; }} placeholder="0.00" />
                      </div>
                    </td>
                    {/* Discount % */}
                    <td className="py-3 px-2 align-middle" style={{ backgroundColor: '#fefce8', minWidth: '70px' }}>
                      <input type="number" min="0" max="100" step="0.1" value={item.discount || ''} onChange={(e) => updateRow(item.id, 'discount', parseFloat(e.target.value) || 0)} className="w-full px-2 py-2 border border-amber-200 rounded-md text-right transition-colors text-sm bg-white" onFocus={(e) => { e.target.style.borderColor = '#d97706'; e.target.style.boxShadow = '0 0 0 2px rgba(217, 119, 6, 0.1)'; }} onBlur={(e) => { e.target.style.borderColor = '#fde68a'; e.target.style.boxShadow = 'none'; }} placeholder="0" />
                    </td>
                    {/* Net Price (in purchasing currency) */}
                    <td className="py-3 px-2 text-right text-sm align-middle" style={{ backgroundColor: '#fefce8', color: '#92400e' }}>{purchaseCurrencySymbol}{netPrice.toFixed(2)}</td>
                    {/* Exchange Rate */}
                    <td className="py-3 px-2 align-middle" style={{ backgroundColor: '#fefce8', minWidth: '100px' }}>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min="0"
                          step="0.0001"
                          value={item.exchangeRate}
                          onChange={(e) => updateRow(item.id, 'exchangeRate', parseFloat(e.target.value) || 1)}
                          className="w-full px-1 py-2 border border-amber-200 rounded-md text-right transition-colors text-sm bg-white"
                          style={{ minWidth: '70px' }}
                          disabled={item.purchasingCurrency === quoteData.sellingCurrency}
                        />
                        {item.purchasingCurrency !== quoteData.sellingCurrency && (
                          <button
                            type="button"
                            onClick={() => refreshExchangeRate(item.id, item.purchasingCurrency)}
                            disabled={isLoadingRate}
                            className="p-1 text-amber-600 hover:text-amber-800 disabled:opacity-50 transition-colors"
                            title="Refresh exchange rate"
                          >
                            {isLoadingRate ? (
                              <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                              </svg>
                            ) : (
                              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z" clipRule="evenodd" />
                              </svg>
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                    {/* Margin % */}
                    <td className="py-3 px-2 align-middle" style={{ backgroundColor: '#fefce8', minWidth: '70px' }}>
                      <input type="number" min="0" max="99" step="0.1" value={item.margin || ''} onChange={(e) => updateRow(item.id, 'margin', parseFloat(e.target.value) || 0)} className="w-full px-2 py-2 border border-amber-200 rounded-md text-right transition-colors text-sm bg-white" onFocus={(e) => { e.target.style.borderColor = '#d97706'; e.target.style.boxShadow = '0 0 0 2px rgba(217, 119, 6, 0.1)'; }} onBlur={(e) => { e.target.style.borderColor = '#fde68a'; e.target.style.boxShadow = 'none'; }} placeholder="0" />
                    </td>
                    {/* Margin (in selling currency) */}
                    <td className="py-3 px-2 text-right text-sm align-middle" style={{ backgroundColor: '#fefce8', color: '#92400e' }}>{sellingCurrencySymbol}{marginAmount.toFixed(2)}</td>
                    {/* GPA % */}
                    <td className="py-3 px-2 align-middle" style={{ backgroundColor: '#fefce8', minWidth: '60px' }}>
                      <input type="number" min="0" max="100" step="0.1" value={item.gpa || ''} onChange={(e) => updateRow(item.id, 'gpa', parseFloat(e.target.value) || 0)} className="w-full px-2 py-2 border border-amber-200 rounded-md text-right transition-colors text-sm bg-white" onFocus={(e) => { e.target.style.borderColor = '#d97706'; e.target.style.boxShadow = '0 0 0 2px rgba(217, 119, 6, 0.1)'; }} onBlur={(e) => { e.target.style.borderColor = '#fde68a'; e.target.style.boxShadow = 'none'; }} placeholder="0" />
                    </td>
                    {/* GPA (in selling currency) */}
                    <td className="py-3 px-2 text-right text-sm align-middle" style={{ backgroundColor: '#fefce8', color: '#92400e' }}>{sellingCurrencySymbol}{gpaAmount.toFixed(2)}</td>
                    {/* Ops Admin % */}
                    <td className="py-3 px-2 align-middle" style={{ backgroundColor: '#fefce8' }}>
                      <select
                        value={item.opsAdminPercent}
                        onChange={(e) => updateRow(item.id, 'opsAdminPercent', parseInt(e.target.value) as OpsAdminPercent)}
                        className="w-full px-1 py-2 border border-amber-200 rounded-md text-sm bg-white transition-colors"
                        style={{ cursor: 'pointer' }}
                        title={OPS_ADMIN_OPTIONS.find(o => o.value === item.opsAdminPercent)?.description || ''}
                      >
                        {OPS_ADMIN_OPTIONS.map(opt => (
                          <option key={opt.value} value={opt.value} title={opt.description}>{opt.label}</option>
                        ))}
                      </select>
                    </td>
                    {/* Ops Admin Cost (in selling currency): Unit Price × Quantity × (Ops % / 100) */}
                    <td className="py-3 px-2 text-right text-sm align-middle" style={{ backgroundColor: '#fefce8', color: '#92400e' }}>{sellingCurrencySymbol}{(item.unitPrice * item.quantity * (item.opsAdminPercent / 100)).toFixed(2)}</td>
                    {/* Total Profit (in selling currency) */}
                    <td className="py-3 px-2 text-right text-sm font-medium align-middle" style={{ backgroundColor: '#fefce8', color: totalProfit >= 0 ? '#166534' : '#dc2626' }}>{sellingCurrencySymbol}{totalProfit.toFixed(2)}</td>
                    {/* True Margin % */}
                    <td className="py-3 px-2 text-right text-sm font-medium align-middle" style={{ backgroundColor: trueMarginPercent >= 20 ? '#dcfce7' : trueMarginPercent >= 10 ? '#fef3c7' : '#fee2e2', color: trueMarginPercent >= 20 ? '#166534' : trueMarginPercent >= 10 ? '#92400e' : '#dc2626' }}>{trueMarginPercent.toFixed(1)}%</td>
                    {/* Total Net Cost (in selling currency) */}
                    <td className="py-3 px-2 text-right text-sm align-middle" style={{ backgroundColor: '#fefce8', color: '#92400e' }}>{sellingCurrencySymbol}{totalNetCostSelling.toFixed(2)}</td>
                    {/* Supplier Delivery Cost (in purchasing currency) */}
                    <td className="py-3 px-2 align-middle" style={{ backgroundColor: '#fefce8' }}>
                      <div className="flex items-center">
                        <span className="text-sm text-amber-700 mr-1">{purchaseCurrencySymbol}</span>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.supplierDeliveryCost || ''}
                          onChange={(e) => updateRow(item.id, 'supplierDeliveryCost', parseFloat(e.target.value) || 0)}
                          className="w-full px-2 py-2 border border-amber-200 rounded-md text-right transition-colors text-sm bg-white"
                          onFocus={(e) => { e.target.style.borderColor = '#d97706'; e.target.style.boxShadow = '0 0 0 2px rgba(217, 119, 6, 0.1)'; }}
                          onBlur={(e) => { e.target.style.borderColor = '#fde68a'; e.target.style.boxShadow = 'none'; }}
                          placeholder="0.00"
                        />
                      </div>
                    </td>
                    {/* Supplier Delivery Cost (in selling currency) */}
                    <td className="py-3 px-2 text-right text-sm align-middle" style={{ backgroundColor: '#fefce8', color: '#92400e' }}>{sellingCurrencySymbol}{deliveryCostSelling.toFixed(2)}</td>
                    {/* Intercompany columns */}
                    {showIntercompanyColumns && (
                      <>
                        {/* IC? checkbox */}
                        <td className="py-3 px-2 text-center align-middle" style={{ backgroundColor: '#eff6ff' }}>
                          <input
                            type="checkbox"
                            checked={item.isIntercompany || false}
                            onChange={(e) => updateRow(item.id, 'isIntercompany', e.target.checked)}
                            className="rounded border-blue-300 text-blue-600 focus:ring-blue-500"
                          />
                        </td>
                        {/* IC Subsidiary */}
                        <td className="py-3 px-1 align-middle" style={{ backgroundColor: item.isIntercompany ? '#eff6ff' : '#f8fafc' }}>
                          <select
                            value={item.icSubsidiary || ''}
                            onChange={(e) => updateRow(item.id, 'icSubsidiary', e.target.value)}
                            disabled={!item.isIntercompany}
                            className="w-full px-1 py-1.5 text-xs border border-blue-200 rounded bg-white disabled:bg-gray-100 disabled:text-gray-400"
                          >
                            <option value="">Select...</option>
                            {SUBSIDIARY_OPTIONS.map(s => (
                              <option key={s.value} value={s.value}>{s.label}</option>
                            ))}
                          </select>
                        </td>
                        {/* IC Job # */}
                        <td className="py-3 px-1 align-middle" style={{ backgroundColor: item.isIntercompany ? '#eff6ff' : '#f8fafc' }}>
                          <input
                            type="text"
                            value={item.icJobNumber || ''}
                            onChange={(e) => updateRow(item.id, 'icJobNumber', e.target.value)}
                            disabled={!item.isIntercompany}
                            className="w-full px-1 py-1.5 text-xs border border-blue-200 rounded disabled:bg-gray-100 disabled:text-gray-400"
                            placeholder="Job #"
                          />
                        </td>
                        {/* IC Markup % */}
                        <td className="py-3 px-1 align-middle" style={{ backgroundColor: item.isIntercompany ? '#eff6ff' : '#f8fafc' }}>
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="0.5"
                            value={item.icMarkupPercent ?? 10}
                            onChange={(e) => updateRow(item.id, 'icMarkupPercent', parseFloat(e.target.value) || 10)}
                            disabled={!item.isIntercompany}
                            className="w-full px-1 py-1.5 text-xs border border-blue-200 rounded text-right disabled:bg-gray-100 disabled:text-gray-400"
                          />
                        </td>
                        {/* IC Sales Rate (calculated) */}
                        <td className="py-3 px-2 text-right text-xs align-middle" style={{ backgroundColor: item.isIntercompany ? '#eff6ff' : '#f8fafc', color: item.isIntercompany ? '#1e40af' : '#9ca3af' }}>
                          {item.isIntercompany && icCalcs ? `${sellingCurrencySymbol}${icCalcs.icSalesRate.toFixed(2)}` : '-'}
                        </td>
                        {/* IC Total + Delivery */}
                        <td className="py-3 px-2 text-right text-xs align-middle" style={{ backgroundColor: item.isIntercompany ? '#eff6ff' : '#f8fafc', color: item.isIntercompany ? '#1e40af' : '#9ca3af' }}>
                          {item.isIntercompany && icCalcs ? `${sellingCurrencySymbol}${icCalcs.icSalesRateTotalWithDelivery.toFixed(2)}` : '-'}
                        </td>
                        {/* IC Net + Delivery */}
                        <td className="py-3 px-2 text-right text-xs align-middle" style={{ backgroundColor: item.isIntercompany ? '#eff6ff' : '#f8fafc', color: item.isIntercompany ? '#1e40af' : '#9ca3af' }}>
                          {item.isIntercompany && icCalcs ? `${sellingCurrencySymbol}${icCalcs.icNetCostTotalWithDelivery.toFixed(2)}` : '-'}
                        </td>
                        {/* IC Margin % */}
                        <td className="py-3 px-2 text-right text-xs align-middle" style={{ backgroundColor: item.isIntercompany ? '#eff6ff' : '#f8fafc', color: item.isIntercompany ? '#1e40af' : '#9ca3af' }}>
                          {item.isIntercompany && icCalcs ? `${icCalcs.icMarginPercent.toFixed(1)}%` : '-'}
                        </td>
                        {/* IC Profit */}
                        <td className="py-3 px-2 text-right text-xs font-medium align-middle" style={{ backgroundColor: item.isIntercompany ? '#eff6ff' : '#f8fafc', color: item.isIntercompany && icCalcs && icCalcs.icProfit >= 0 ? '#166534' : item.isIntercompany ? '#dc2626' : '#9ca3af' }}>
                          {item.isIntercompany && icCalcs ? `${sellingCurrencySymbol}${icCalcs.icProfit.toFixed(2)}` : '-'}
                        </td>
                        {/* Revised Margin % */}
                        <td className="py-3 px-2 text-right text-xs align-middle" style={{ backgroundColor: item.isIntercompany ? '#dbeafe' : '#f8fafc', color: item.isIntercompany ? '#1e40af' : '#9ca3af' }}>
                          {item.isIntercompany && icCalcs ? `${icCalcs.revisedSalesMarginPercent.toFixed(1)}%` : '-'}
                        </td>
                        {/* Revised Profit */}
                        <td className="py-3 px-2 text-right text-xs font-medium align-middle" style={{ backgroundColor: item.isIntercompany ? '#dbeafe' : '#f8fafc', color: item.isIntercompany && icCalcs && icCalcs.revisedSalesProfit >= 0 ? '#166534' : item.isIntercompany ? '#dc2626' : '#9ca3af' }}>
                          {item.isIntercompany && icCalcs ? `${sellingCurrencySymbol}${icCalcs.revisedSalesProfit.toFixed(2)}` : '-'}
                        </td>
                        {/* Revised + GPA % */}
                        <td className="py-3 px-2 text-right text-xs align-middle" style={{ backgroundColor: item.isIntercompany ? '#dbeafe' : '#f8fafc', color: item.isIntercompany ? '#1e40af' : '#9ca3af' }}>
                          {item.isIntercompany && icCalcs ? `${icCalcs.revisedSalesMarginWithGpaPercent.toFixed(1)}%` : '-'}
                        </td>
                        {/* Revised + GPA Profit */}
                        <td className="py-3 px-2 text-right text-xs font-medium align-middle" style={{ backgroundColor: item.isIntercompany ? '#dbeafe' : '#f8fafc', color: item.isIntercompany && icCalcs && icCalcs.revisedSalesProfitWithGpa >= 0 ? '#166534' : item.isIntercompany ? '#dc2626' : '#9ca3af' }}>
                          {item.isIntercompany && icCalcs ? `${sellingCurrencySymbol}${icCalcs.revisedSalesProfitWithGpa.toFixed(2)}` : '-'}
                        </td>
                      </>
                    )}
                    {/* Intrastat/Customs columns */}
                    {showIntrastatColumns && (
                      <>
                        {/* Origin Country */}
                        <td className="py-3 px-1 align-middle" style={{ backgroundColor: '#fffbeb' }}>
                          <select
                            value={item.originCountry || ''}
                            onChange={(e) => updateRow(item.id, 'originCountry', e.target.value)}
                            className="w-full px-1 py-1.5 text-xs border border-amber-200 rounded bg-white"
                          >
                            <option value="">-</option>
                            {ORIGIN_COUNTRIES.map(c => (
                              <option key={c.code} value={c.code}>{c.code} - {c.name}</option>
                            ))}
                          </select>
                        </td>
                        {/* Commodity Code */}
                        <td className="py-3 px-1 align-middle" style={{ backgroundColor: '#fffbeb' }}>
                          <input
                            type="text"
                            value={item.commodityCode || ''}
                            onChange={(e) => updateRow(item.id, 'commodityCode', e.target.value)}
                            className="w-full px-1 py-1.5 text-xs border border-amber-200 rounded"
                            placeholder="-"
                          />
                        </td>
                        {/* Net Weight (kg) */}
                        <td className="py-3 px-1 align-middle" style={{ backgroundColor: '#fffbeb' }}>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={item.intrastatNetWeight ?? ''}
                            onChange={(e) => updateRow(item.id, 'intrastatNetWeight', parseFloat(e.target.value) || 0)}
                            className="w-full px-1 py-1.5 text-xs border border-amber-200 rounded text-right"
                            placeholder="-"
                          />
                        </td>
                        {/* Gross Weight (kg) */}
                        <td className="py-3 px-1 align-middle" style={{ backgroundColor: '#fffbeb' }}>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={item.intrastatGrossWeight ?? ''}
                            onChange={(e) => updateRow(item.id, 'intrastatGrossWeight', parseFloat(e.target.value) || 0)}
                            className="w-full px-1 py-1.5 text-xs border border-amber-200 rounded text-right"
                            placeholder="-"
                          />
                        </td>
                        {/* Package Count */}
                        <td className="py-3 px-1 align-middle" style={{ backgroundColor: '#fffbeb' }}>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={item.poPackageCount ?? ''}
                            onChange={(e) => updateRow(item.id, 'poPackageCount', parseInt(e.target.value) || 0)}
                            className="w-full px-1 py-1.5 text-xs border border-amber-200 rounded text-right"
                            placeholder="-"
                          />
                        </td>
                        {/* FSC Mix */}
                        <td className="py-3 px-1 align-middle" style={{ backgroundColor: '#fffbeb' }}>
                          <input
                            type="text"
                            value={item.fscMix || ''}
                            onChange={(e) => updateRow(item.id, 'fscMix', e.target.value)}
                            className="w-full px-1 py-1.5 text-xs border border-amber-200 rounded"
                            placeholder="-"
                          />
                        </td>
                        {/* FSC Product Type */}
                        <td className="py-3 px-1 align-middle" style={{ backgroundColor: '#fffbeb' }}>
                          <input
                            type="text"
                            value={item.fscProductType || ''}
                            onChange={(e) => updateRow(item.id, 'fscProductType', e.target.value)}
                            className="w-full px-1 py-1.5 text-xs border border-amber-200 rounded"
                            placeholder="-"
                          />
                        </td>
                      </>
                    )}
                    {/* Unit Price (in selling currency) */}
                    <td className="py-3 px-2 text-right font-semibold text-sm align-middle" style={{ color: '#285742' }}>{sellingCurrencySymbol}{item.unitPrice.toFixed(2)}</td>
                    {/* Quantity */}
                    <td className="py-3 px-2 align-middle">
                      <input type="number" min="1" value={item.quantity} onChange={(e) => updateRow(item.id, 'quantity', parseInt(e.target.value) || 0)} className="w-full px-2 py-2 border border-gray-300 rounded-md text-right transition-colors text-sm" onFocus={(e) => { e.target.style.borderColor = '#285742'; e.target.style.boxShadow = '0 0 0 2px rgba(40, 87, 66, 0.1)'; }} onBlur={(e) => { e.target.style.borderColor = '#d1d5db'; e.target.style.boxShadow = 'none'; }} />
                    </td>
                    {/* Total (in selling currency) */}
                    <td className="py-3 px-2 text-right font-semibold text-sm align-middle" style={{ color: '#100c08' }}>{sellingCurrencySymbol}{(item.quantity * item.unitPrice).toFixed(2)}</td>
                    {/* Actions: Duplicate & Delete */}
                    <td className="py-3 px-2 align-middle">
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button type="button" onClick={() => duplicateRow(index)} className="p-1.5 text-gray-400 hover:text-blue-500 transition-colors" title="Duplicate line">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path d="M7 9a2 2 0 012-2h6a2 2 0 012 2v6a2 2 0 01-2 2H9a2 2 0 01-2-2V9z" /><path d="M5 3a2 2 0 00-2 2v6a2 2 0 002 2V5h8a2 2 0 00-2-2H5z" /></svg>
                        </button>
                        <button type="button" onClick={() => removeRow(item.id)} disabled={quoteData.rows.length === 1} className="p-1.5 text-gray-400 hover:text-red-500 disabled:opacity-30 disabled:cursor-not-allowed transition-colors" title="Remove item">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
                        </button>
                      </div>
                    </td>
                  </SortableRow>
                );
              });
              })()}
            </tbody>
          </table>
          </SortableList>
        </div>

        {/* Totals */}
        <div className="flex justify-end mt-4 pt-4 border-t border-gray-200">
          <div className="w-72 space-y-2">
            <div className="flex justify-between text-sm">
              <span style={{ color: '#6b7280' }}>Subtotal (products):</span>
              <span className="font-medium" style={{ color: '#100c08' }}>{sellCurrencySymbol}{productSubtotal.toFixed(2)}</span>
            </div>
            {quoteData.adminFixedCost > 0 && (
              <div className="flex justify-between text-sm">
                <span style={{ color: '#6b7280' }}>Admin Fixed Cost:</span>
                <span className="font-medium" style={{ color: '#100c08' }}>{sellCurrencySymbol}{quoteData.adminFixedCost.toFixed(2)}</span>
              </div>
            )}
            <div className="border-t border-gray-300 pt-2">
              <div className="flex justify-between text-sm">
                <span style={{ color: '#6b7280' }}>Total Ex VAT:</span>
                <span className="font-medium" style={{ color: '#100c08' }}>{sellCurrencySymbol}{totalExVat.toFixed(2)}</span>
              </div>
            </div>
            <div className="flex justify-between text-sm">
              <span style={{ color: '#6b7280' }}>VAT (20%):</span>
              <span className="font-medium" style={{ color: '#100c08' }}>{sellCurrencySymbol}{vat.toFixed(2)}</span>
            </div>
            <div
              className="flex justify-between pt-2 mt-2 rounded px-2 py-2"
              style={{ backgroundColor: '#e4e4ce' }}
            >
              <span className="font-semibold" style={{ color: '#263c56' }}>Total Inc VAT:</span>
              <span className="text-xl font-bold" style={{ color: '#285742' }}>{sellCurrencySymbol}{total.toFixed(2)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex justify-end gap-3">
        {/* Export Dropdown */}
        <div className="relative group">
          <button
            type="button"
            className="px-4 py-3 font-medium rounded-lg transition-colors flex items-center gap-2"
            style={{ backgroundColor: '#1e40af', color: '#ffffff' }}
            onMouseOver={(e) => {
              e.currentTarget.style.backgroundColor = '#1e3a8a';
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.backgroundColor = '#1e40af';
            }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
            Export
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
          {/* Dropdown Menu */}
          <div className="absolute right-0 mt-1 w-48 bg-white rounded-lg shadow-lg border border-gray-200 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50">
            <button
              type="button"
              onClick={exportToNetSuite}
              className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700 rounded-t-lg flex items-center gap-2"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" clipRule="evenodd" />
              </svg>
              NetSuite Excel
            </button>
            <button
              type="button"
              onClick={exportToSchedule}
              className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700 flex items-center gap-2"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M6 2a2 2 0 00-2 2v12a2 2 0 002 2h8a2 2 0 002-2V7.414A2 2 0 0015.414 6L12 2.586A2 2 0 0010.586 2H6zm2 10a1 1 0 10-2 0v3a1 1 0 102 0v-3zm2-3a1 1 0 011 1v5a1 1 0 11-2 0v-5a1 1 0 011-1zm4-1a1 1 0 10-2 0v7a1 1 0 102 0V8z" clipRule="evenodd" />
              </svg>
              Schedule Excel (UK)
            </button>
            <button
              type="button"
              onClick={exportToSchedulePDF}
              className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700 flex items-center gap-2"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
              </svg>
              Schedule PDF (UK)
            </button>
            <button
              type="button"
              disabled
              className="w-full px-4 py-2 text-left text-sm text-gray-400 cursor-not-allowed rounded-b-lg flex items-center gap-2"
              title="Coming soon"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M6 2a2 2 0 00-2 2v12a2 2 0 002 2h8a2 2 0 002-2V7.414A2 2 0 0015.414 6L12 2.586A2 2 0 0010.586 2H6zm2 10a1 1 0 10-2 0v3a1 1 0 102 0v-3zm2-3a1 1 0 011 1v5a1 1 0 11-2 0v-5a1 1 0 011-1zm4-1a1 1 0 10-2 0v7a1 1 0 102 0V8z" clipRule="evenodd" />
              </svg>
              Schedule (US)
            </button>
          </div>
        </div>

        {/* Generate PDF Button */}
        <button
          type="button"
          onClick={generatePDF}
          disabled={isGenerating}
          className="px-6 py-3 font-medium rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          style={{ backgroundColor: '#285742', color: '#ffffff' }}
          onMouseOver={(e) => {
            if (!isGenerating) {
              e.currentTarget.style.backgroundColor = '#1e4433';
            }
          }}
          onMouseOut={(e) => {
            e.currentTarget.style.backgroundColor = '#285742';
          }}
        >
          {isGenerating ? (
            <span className="flex items-center gap-2">
              <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Generating...
            </span>
          ) : (
            'Generate PDF'
          )}
        </button>
      </div>

      {/* Image Lightbox */}
      {lightboxImage && (
        <ImageLightbox
          imageSrc={lightboxImage}
          alt="Full size image"
          onClose={() => setLightboxImage(null)}
        />
      )}

      {/* Floating PO Action Bar */}
      {selectedForPO.size > 0 && (
        <div
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-4 px-6 py-3 rounded-xl shadow-lg border"
          style={{
            backgroundColor: '#f5f3ff',
            borderColor: '#7c3aed',
            boxShadow: '0 10px 40px rgba(124, 58, 237, 0.2)',
          }}
        >
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium" style={{ color: '#7c3aed' }}>
              {selectedForPO.size} item{selectedForPO.size !== 1 ? 's' : ''} selected
            </span>
            <span className="text-xs text-purple-400">
              ({sellCurrencySymbol}
              {getSelectedLineItems()
                .reduce((sum, item) => sum + calculateNetPrice(item.listPrice, item.discount) * item.quantity, 0)
                .toFixed(2)} value)
            </span>
          </div>
          <div className="w-px h-6 bg-purple-200"></div>
          <button
            type="button"
            onClick={() => setShowPOPreviewModal(true)}
            className="px-4 py-2 text-sm font-medium rounded-lg transition-colors"
            style={{ backgroundColor: '#7c3aed', color: '#ffffff' }}
            onMouseOver={(e) => e.currentTarget.style.backgroundColor = '#6d28d9'}
            onMouseOut={(e) => e.currentTarget.style.backgroundColor = '#7c3aed'}
          >
            Generate PO
          </button>
          <button
            type="button"
            onClick={deselectAllForPO}
            className="px-3 py-2 text-sm font-medium rounded-lg transition-colors border"
            style={{ color: '#7c3aed', borderColor: '#c4b5fd', backgroundColor: 'transparent' }}
            onMouseOver={(e) => {
              e.currentTarget.style.backgroundColor = '#ede9fe';
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent';
            }}
          >
            Clear
          </button>
        </div>
      )}

      {/* PO Preview Modal */}
      {showPOPreviewModal && (
        <POPreviewModal
          selectedItems={getSelectedLineItems()}
          rows={quoteData.rows}
          projectId={projectId || ''}
          jobId={jobId}
          onClose={() => setShowPOPreviewModal(false)}
          onGenerated={(poRefs) => {
            // Clear selection after generating POs
            deselectAllForPO();
            setShowPOPreviewModal(false);
            alert(`Successfully generated ${poRefs.length} Purchase Order${poRefs.length !== 1 ? 's' : ''}:\n${poRefs.join('\n')}`);
          }}
        />
      )}

      {/* Screenshot Capture Modal */}
      <ScreenshotCaptureModal
        isOpen={showScreenshotCaptureModal}
        onClose={() => setShowScreenshotCaptureModal(false)}
        onAddProducts={handleAddCapturedProducts}
      />

      {/* Supplier Quote Import Modal */}
      <SupplierQuoteImportModal
        isOpen={showSupplierQuoteModal}
        onClose={() => setShowSupplierQuoteModal(false)}
        onImportItems={handleImportSupplierQuote}
      />

      {/* Context Image Upload Modal */}
      <ContextImageUploadModal
        isOpen={!!contextImageUploadSubheading}
        onClose={() => setContextImageUploadSubheading(null)}
        onUpload={handleContextImageUpload}
        existingImageUrl={contextImageUploadSubheading?.contextImageUrl}
        subheadingTitle={contextImageUploadSubheading?.title || 'Section'}
      />

      {/* Generate Scene Modal */}
      {generateSceneSubheading && (quoteId || activeQuoteId || supabaseQuote?.id) && (
        <GenerateSceneModal
          isOpen={!!generateSceneSubheading}
          onClose={() => setGenerateSceneSubheading(null)}
          subheadingTitle={generateSceneSubheading.title || 'Section'}
          contextImageUrl={generateSceneSubheading.contextImageUrl || ''}
          products={getProductsUnderSubheading(quoteData.rows, generateSceneSubheading.id)}
          quoteId={(quoteId || activeQuoteId || supabaseQuote?.id)!}
          subheadingId={generateSceneSubheading.id}
        />
      )}
    </div>
  );
}
