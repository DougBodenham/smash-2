'use client';

import { useState, useMemo, useRef, useEffect } from 'react';
import Link from 'next/link';
import { Project, Job, ProjectStatus, InstallationDurationUnit, InstallationType } from '@/types/project';
import { calculateInstallationStartDate } from '@/types/programme';
import { mockProjects, standaloneJobs } from '@/data/mockProjects';
import { getPOsForJob } from '@/data/poStore';
import { PurchaseOrder as StoredPO, PO_CURRENCY_SYMBOLS, formatPODate } from '@/types/purchaseOrder';

// Format currency
const formatCurrency = (value: number): string => {
  return `£${value.toLocaleString('en-GB', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
};

// Format date - compact format "15 Jan 26"
const formatDate = (dateStr: string | undefined): string => {
  if (!dateStr) return '—';
  const date = new Date(dateStr);
  const day = date.getDate();
  const month = date.toLocaleDateString('en-GB', { month: 'short' });
  const year = date.getFullYear().toString().slice(-2);
  return `${day} ${month} ${year}`;
};

// Convert date string to input format (YYYY-MM-DD)
const toInputFormat = (dateStr: string | undefined): string => {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return date.toISOString().split('T')[0];
};

// Get date status for colour coding
const getDateStatus = (dateStr: string | undefined): 'past' | 'soon' | 'normal' => {
  if (!dateStr) return 'normal';
  const date = new Date(dateStr);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((date.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return 'past';
  if (diffDays <= 7) return 'soon';
  return 'normal';
};

// Date colors for status
const dateColors = {
  past: { bg: '#fef2f2', color: '#dc2626' },
  soon: { bg: '#fffbeb', color: '#d97706' },
  normal: { bg: 'transparent', color: '#6b7280' },
};

// Status colors for project
const statusColors: Record<ProjectStatus, { color: string; bg: string }> = {
  pipeline: { color: '#7c3aed', bg: '#faf5ff' },
  appointed: { color: '#0891b2', bg: '#ecfeff' },
  won: { color: '#059669', bg: '#ecfdf5' },
  delivered: { color: '#6b7280', bg: '#f9fafb' },
};

// Tab type
type TabId = 'quotes' | 'purchase-orders' | 'delivery' | 'invoicing';

const TABS: { id: TabId; label: string }[] = [
  { id: 'quotes', label: 'Quotes' },
  { id: 'purchase-orders', label: 'Purchase Orders' },
  { id: 'delivery', label: 'Delivery' },
  { id: 'invoicing', label: 'Invoicing' },
];

// Quote version type
type QuoteStatus = 'draft' | 'issued' | 'accepted' | 'declined' | 'superseded';

interface QuoteVersion {
  id: string;
  version: number;
  reference: string;
  value: number;
  status: QuoteStatus;
  issuedDate?: string;
  createdDate: string;
}

// PO type
type POStatus = 'draft' | 'sent' | 'acknowledged' | 'shipped' | 'received';

interface PurchaseOrder {
  id: string;
  poNumber: string;
  vendor: string;
  value: number;
  currency: string;
  status: POStatus;
  orderDate?: string;
  expectedDate?: string;
}

// Delivery type
type DeliveryStatus = 'scheduled' | 'in-transit' | 'delivered' | 'issues';

interface Delivery {
  id: string;
  deliveryNumber: string;
  itemCount: number;
  expectedDate: string;
  actualDate?: string;
  status: DeliveryStatus;
}

// Invoice type
type InvoiceStatus = 'draft' | 'issued' | 'overdue' | 'paid' | 'part-paid';

interface Invoice {
  id: string;
  invoiceNumber: string;
  value: number;
  status: InvoiceStatus;
  issuedDate?: string;
  dueDate?: string;
  paidDate?: string;
}

// Generate mock quote versions
const generateMockQuotes = (job: Job): QuoteVersion[] => {
  const baseRef = job.jobNumber.replace('-', '/Q/');
  return [
    {
      id: `qv-${job.id}-3`,
      version: 3,
      reference: `${baseRef}/v3`,
      value: job.value,
      status: 'draft',
      createdDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: `qv-${job.id}-2`,
      version: 2,
      reference: `${baseRef}/v2`,
      value: job.value * 0.95,
      status: 'superseded',
      issuedDate: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
      createdDate: new Date(Date.now() - 21 * 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: `qv-${job.id}-1`,
      version: 1,
      reference: `${baseRef}/v1`,
      value: job.value * 0.9,
      status: 'declined',
      issuedDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
      createdDate: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString(),
    },
  ];
};

// Generate mock POs
const generateMockPOs = (job: Job): PurchaseOrder[] => {
  const vendors = ['Herman Miller', 'Steelcase', 'Vitra', 'Fritz Hansen'];
  return vendors.slice(0, 2).map((vendor, i) => ({
    id: `po-${job.id}-${i}`,
    poNumber: `PO-${job.jobNumber.split('-')[0]}-${(i + 1).toString().padStart(3, '0')}`,
    vendor,
    value: Math.round(job.value * 0.3 * (i === 0 ? 1 : 0.7)),
    currency: 'GBP',
    status: i === 0 ? 'acknowledged' : 'draft',
    orderDate: i === 0 ? new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString() : undefined,
    expectedDate: new Date(Date.now() + (14 + i * 7) * 24 * 60 * 60 * 1000).toISOString(),
  }));
};

// Generate mock deliveries
const generateMockDeliveries = (job: Job): Delivery[] => {
  return [
    {
      id: `del-${job.id}-1`,
      deliveryNumber: `DEL-${job.jobNumber.split('-')[0]}-001`,
      itemCount: 24,
      expectedDate: new Date(Date.now() + 21 * 24 * 60 * 60 * 1000).toISOString(),
      status: 'scheduled',
    },
    {
      id: `del-${job.id}-2`,
      deliveryNumber: `DEL-${job.jobNumber.split('-')[0]}-002`,
      itemCount: 12,
      expectedDate: new Date(Date.now() + 28 * 24 * 60 * 60 * 1000).toISOString(),
      status: 'scheduled',
    },
  ];
};

// Generate mock invoices
const generateMockInvoices = (job: Job): Invoice[] => {
  return [
    {
      id: `inv-${job.id}-1`,
      invoiceNumber: `INV-${job.jobNumber.split('-')[0]}-001`,
      value: job.value * 0.5,
      status: 'paid',
      issuedDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
      dueDate: new Date(Date.now() - 0 * 24 * 60 * 60 * 1000).toISOString(),
      paidDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: `inv-${job.id}-2`,
      invoiceNumber: `INV-${job.jobNumber.split('-')[0]}-002`,
      value: job.value * 0.5,
      status: 'draft',
      dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    },
  ];
};

// Status badge colors
const quoteStatusColors: Record<QuoteStatus, { bg: string; color: string }> = {
  draft: { bg: '#f3f4f6', color: '#6b7280' },
  issued: { bg: '#dbeafe', color: '#1d4ed8' },
  accepted: { bg: '#dcfce7', color: '#166534' },
  declined: { bg: '#fef2f2', color: '#dc2626' },
  superseded: { bg: '#fef3c7', color: '#92400e' },
};

const poStatusColors: Record<POStatus, { bg: string; color: string }> = {
  draft: { bg: '#f3f4f6', color: '#6b7280' },
  sent: { bg: '#dbeafe', color: '#1d4ed8' },
  acknowledged: { bg: '#fef3c7', color: '#92400e' },
  shipped: { bg: '#e0e7ff', color: '#4338ca' },
  received: { bg: '#dcfce7', color: '#166534' },
};

const deliveryStatusColors: Record<DeliveryStatus, { bg: string; color: string }> = {
  scheduled: { bg: '#f3f4f6', color: '#6b7280' },
  'in-transit': { bg: '#dbeafe', color: '#1d4ed8' },
  delivered: { bg: '#dcfce7', color: '#166534' },
  issues: { bg: '#fef2f2', color: '#dc2626' },
};

const invoiceStatusColors: Record<InvoiceStatus, { bg: string; color: string }> = {
  draft: { bg: '#f3f4f6', color: '#6b7280' },
  issued: { bg: '#dbeafe', color: '#1d4ed8' },
  overdue: { bg: '#fef2f2', color: '#dc2626' },
  paid: { bg: '#dcfce7', color: '#166534' },
  'part-paid': { bg: '#fef3c7', color: '#92400e' },
};

// Editable Date Component
function EditableDate({
  value,
  onChange,
  placeholder = '—',
  size = 'normal',
}: {
  value: string | undefined;
  onChange: (newDate: string) => void;
  placeholder?: string;
  size?: 'normal' | 'large';
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(toInputFormat(value));
  const inputRef = useRef<HTMLInputElement>(null);
  const dateStatus = getDateStatus(value);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isEditing]);

  useEffect(() => {
    setEditValue(toInputFormat(value));
  }, [value]);

  const handleSave = () => {
    setIsEditing(false);
    if (editValue) {
      onChange(editValue);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSave();
    } else if (e.key === 'Escape') {
      setIsEditing(false);
      setEditValue(toInputFormat(value));
    }
  };

  if (isEditing) {
    return (
      <input
        ref={inputRef}
        type="date"
        value={editValue}
        onChange={(e) => setEditValue(e.target.value)}
        onBlur={handleSave}
        onKeyDown={handleKeyDown}
        className={`${size === 'large' ? 'text-sm' : 'text-xs'} px-1 py-0.5 border border-gray-300 rounded w-32 focus:outline-none focus:ring-1 focus:ring-green-500 focus:border-green-500`}
        onClick={(e) => e.stopPropagation()}
      />
    );
  }

  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
        setIsEditing(true);
      }}
      className={`group relative ${size === 'large' ? 'text-base' : 'text-xs'} px-2 py-1 rounded transition-all hover:ring-1 hover:ring-gray-300 font-medium`}
      style={{
        backgroundColor: dateColors[dateStatus].bg || '#f3f4f6',
        color: dateColors[dateStatus].color,
      }}
    >
      {value ? formatDate(value) : placeholder}
      <svg
        xmlns="http://www.w3.org/2000/svg"
        className="h-3 w-3 absolute -right-0.5 -top-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
        style={{ color: '#6b7280' }}
        viewBox="0 0 20 20"
        fill="currentColor"
      >
        <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
      </svg>
    </button>
  );
}

// NetSuite placeholder
function NetSuitePlaceholder() {
  return (
    <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-4">
      <div className="flex items-center gap-2 text-amber-800">
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
          <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
        </svg>
        <span className="text-sm font-medium">Connect to NetSuite</span>
      </div>
      <p className="text-xs text-amber-700 mt-1 ml-7">
        This data will sync from NetSuite once connected. Showing placeholder data.
      </p>
    </div>
  );
}

// Quotes Tab
function QuotesTab({ job }: { job: Job }) {
  const quotes = useMemo(() => generateMockQuotes(job), [job]);

  return (
    <div className="space-y-4">
      {/* Actions */}
      <div className="flex items-center justify-between">
        <div className="text-sm text-gray-500">
          {quotes.length} quote version{quotes.length !== 1 ? 's' : ''}
        </div>
        <div className="flex gap-2">
          <Link
            href={`/quote/${job.id}`}
            className="px-4 py-2 text-sm font-medium rounded-lg transition-colors"
            style={{ backgroundColor: '#285742', color: '#ffffff' }}
            onMouseOver={(e) => (e.currentTarget.style.backgroundColor = '#1e4433')}
            onMouseOut={(e) => (e.currentTarget.style.backgroundColor = '#285742')}
          >
            Edit Current
          </Link>
          <button
            className="px-3 py-2 text-sm font-medium rounded-lg transition-colors"
            style={{ color: '#285742', backgroundColor: 'rgba(40, 87, 66, 0.1)' }}
            onMouseOver={(e) => (e.currentTarget.style.backgroundColor = 'rgba(40, 87, 66, 0.2)')}
            onMouseOut={(e) => (e.currentTarget.style.backgroundColor = 'rgba(40, 87, 66, 0.1)')}
          >
            + New Quote Version
          </button>
        </div>
      </div>

      {/* Quotes Table */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="grid grid-cols-12 gap-4 px-4 py-3 bg-gray-50 border-b border-gray-200 text-xs font-medium uppercase tracking-wide text-gray-500">
          <div className="col-span-1">Version</div>
          <div className="col-span-3">Reference</div>
          <div className="col-span-2 text-right">Value</div>
          <div className="col-span-2">Status</div>
          <div className="col-span-2">Issued Date</div>
          <div className="col-span-2 text-right">Actions</div>
        </div>

        {quotes.map((quote) => (
          <div
            key={quote.id}
            className="grid grid-cols-12 gap-4 px-4 py-3 border-b border-gray-100 last:border-b-0 items-center hover:bg-gray-50"
          >
            <div className="col-span-1">
              <span className="text-sm font-medium">v{quote.version}</span>
            </div>
            <div className="col-span-3">
              <span className="text-sm font-mono text-gray-700">{quote.reference}</span>
            </div>
            <div className="col-span-2 text-right">
              <span className="text-sm font-medium" style={{ color: '#100c08' }}>
                {formatCurrency(quote.value)}
              </span>
            </div>
            <div className="col-span-2">
              <span
                className="text-xs px-2 py-1 rounded-full font-medium capitalize"
                style={{
                  backgroundColor: quoteStatusColors[quote.status].bg,
                  color: quoteStatusColors[quote.status].color,
                }}
              >
                {quote.status}
              </span>
            </div>
            <div className="col-span-2 text-sm text-gray-500">
              {quote.issuedDate ? formatDate(quote.issuedDate) : '—'}
            </div>
            <div className="col-span-2 text-right flex justify-end gap-1">
              <button className="text-xs px-2 py-1 rounded text-gray-600 hover:bg-gray-100">View</button>
              {quote.status === 'draft' && (
                <>
                  <Link
                    href={`/quote/${quote.id}`}
                    className="text-xs px-2 py-1 rounded text-gray-600 hover:bg-gray-100"
                  >
                    Edit
                  </Link>
                  <button className="text-xs px-2 py-1 rounded text-blue-600 hover:bg-blue-50">Issue</button>
                </>
              )}
              <button className="text-xs px-2 py-1 rounded text-gray-600 hover:bg-gray-100">PDF</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Purchase Orders Tab
function PurchaseOrdersTab({ job }: { job: Job }) {
  // Get actual POs from the store
  const storedPOs = useMemo(() => getPOsForJob(job.jobNumber), [job.jobNumber]);
  // Fall back to mock data if no real POs exist
  const mockPOs = useMemo(() => generateMockPOs(job), [job]);
  const showMockData = storedPOs.length === 0;

  // Format currency with symbol
  const formatPOCurrency = (value: number, currency: string): string => {
    const symbol = PO_CURRENCY_SYMBOLS[currency as keyof typeof PO_CURRENCY_SYMBOLS] || '£';
    return `${symbol}${value.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  // PO status colors for stored POs
  const storedPOStatusColors: Record<string, { bg: string; color: string }> = {
    draft: { bg: '#f3f4f6', color: '#6b7280' },
    sent: { bg: '#dbeafe', color: '#1d4ed8' },
    acknowledged: { bg: '#fef3c7', color: '#92400e' },
    received: { bg: '#dcfce7', color: '#166534' },
  };

  return (
    <div className="space-y-4">
      {showMockData && <NetSuitePlaceholder />}

      {/* Actions */}
      <div className="flex items-center justify-between">
        <div className="text-sm text-gray-500">
          {showMockData ? (
            <>{mockPOs.length} purchase order{mockPOs.length !== 1 ? 's' : ''} (mock data)</>
          ) : (
            <>{storedPOs.length} purchase order{storedPOs.length !== 1 ? 's' : ''}</>
          )}
        </div>
        <div className="text-xs text-purple-600 bg-purple-50 px-3 py-1.5 rounded-lg">
          Generate POs from the Master Schedule
        </div>
      </div>

      {/* Stored POs Table */}
      {!showMockData && (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <div className="grid grid-cols-12 gap-4 px-4 py-3 bg-purple-50 border-b border-purple-100 text-xs font-medium uppercase tracking-wide" style={{ color: '#7c3aed' }}>
            <div className="col-span-2">PO Reference</div>
            <div className="col-span-2">Vendor</div>
            <div className="col-span-2 text-right">Ex VAT</div>
            <div className="col-span-2 text-right">Inc VAT</div>
            <div className="col-span-1">Status</div>
            <div className="col-span-1">Date</div>
            <div className="col-span-2 text-right">Actions</div>
          </div>

          {storedPOs.map((po) => (
            <Link
              key={po.id}
              href={`/po/${po.id}`}
              className="grid grid-cols-12 gap-4 px-4 py-3 border-b border-gray-100 last:border-b-0 items-center hover:bg-purple-50 transition-colors cursor-pointer"
            >
              <div className="col-span-2">
                <span className="text-sm font-mono font-medium" style={{ color: '#7c3aed' }}>{po.poReference}</span>
              </div>
              <div className="col-span-2 text-sm text-gray-700 truncate" title={po.vendorName}>{po.vendorName}</div>
              <div className="col-span-2 text-right text-sm font-medium" style={{ color: '#100c08' }}>
                {formatPOCurrency(po.totalExVat, po.currency)}
              </div>
              <div className="col-span-2 text-right text-sm font-medium" style={{ color: '#285742' }}>
                {formatPOCurrency(po.totalIncVat, po.currency)}
              </div>
              <div className="col-span-1">
                <span
                  className="text-xs px-2 py-1 rounded-full font-medium capitalize"
                  style={{
                    backgroundColor: storedPOStatusColors[po.status]?.bg || '#f3f4f6',
                    color: storedPOStatusColors[po.status]?.color || '#6b7280',
                  }}
                >
                  {po.status}
                </span>
              </div>
              <div className="col-span-1 text-xs text-gray-500">{formatPODate(po.orderDate)}</div>
              <div className="col-span-2 text-right flex justify-end gap-1">
                <span className="text-xs px-2 py-1 rounded text-purple-600 hover:bg-purple-100 bg-purple-50">View</span>
                {po.status === 'draft' && (
                  <span className="text-xs px-2 py-1 rounded bg-gray-100 text-gray-600">Draft</span>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Mock PO Table (when no real POs) */}
      {showMockData && (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <div className="grid grid-cols-12 gap-4 px-4 py-3 bg-gray-50 border-b border-gray-200 text-xs font-medium uppercase tracking-wide text-gray-500">
            <div className="col-span-2">PO #</div>
            <div className="col-span-2">Vendor</div>
            <div className="col-span-2 text-right">Value</div>
            <div className="col-span-1">Currency</div>
            <div className="col-span-2">Status</div>
            <div className="col-span-1">Order Date</div>
            <div className="col-span-2">Expected</div>
          </div>

          {mockPOs.map((po) => (
            <div
              key={po.id}
              className="grid grid-cols-12 gap-4 px-4 py-3 border-b border-gray-100 last:border-b-0 items-center hover:bg-gray-50"
            >
              <div className="col-span-2">
                <span className="text-sm font-mono" style={{ color: '#374151' }}>{po.poNumber}</span>
              </div>
              <div className="col-span-2 text-sm text-gray-700 truncate">{po.vendor}</div>
              <div className="col-span-2 text-right text-sm font-medium" style={{ color: '#100c08' }}>
                {formatCurrency(po.value)}
              </div>
              <div className="col-span-1 text-sm text-gray-500">{po.currency}</div>
              <div className="col-span-2">
                <span
                  className="text-xs px-2 py-1 rounded-full font-medium capitalize"
                  style={{
                    backgroundColor: poStatusColors[po.status].bg,
                    color: poStatusColors[po.status].color,
                  }}
                >
                  {po.status}
                </span>
              </div>
              <div className="col-span-1 text-sm text-gray-500">{formatDate(po.orderDate)}</div>
              <div className="col-span-2 text-sm text-gray-500">{formatDate(po.expectedDate)}</div>
            </div>
          ))}
        </div>
      )}

      {/* Line items summary */}
      {!showMockData && storedPOs.length > 0 && (
        <div className="bg-purple-50 rounded-lg border border-purple-100 p-4">
          <h4 className="text-sm font-medium text-purple-700 mb-3">PO Line Items Summary</h4>
          <div className="space-y-2">
            {storedPOs.map((po) => (
              <div key={po.id} className="text-xs">
                <span className="font-mono font-medium text-purple-600">{po.poReference}</span>
                <span className="text-gray-500 ml-2">— {po.lineItems.length} item{po.lineItems.length !== 1 ? 's' : ''}</span>
                <ul className="mt-1 ml-4 text-gray-600">
                  {po.lineItems.slice(0, 3).map((item) => (
                    <li key={item.id}>• {item.quantity}x {item.description.slice(0, 40)}{item.description.length > 40 ? '...' : ''}</li>
                  ))}
                  {po.lineItems.length > 3 && (
                    <li className="text-gray-400">+ {po.lineItems.length - 3} more items...</li>
                  )}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// Delivery Tab
function DeliveryTab({ job }: { job: Job }) {
  const deliveries = useMemo(() => generateMockDeliveries(job), [job]);

  return (
    <div className="space-y-4">
      <NetSuitePlaceholder />

      {/* Deliveries Table */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="grid grid-cols-12 gap-4 px-4 py-3 bg-gray-50 border-b border-gray-200 text-xs font-medium uppercase tracking-wide text-gray-500">
          <div className="col-span-2">Delivery #</div>
          <div className="col-span-2 text-right">Items</div>
          <div className="col-span-3">Expected Date</div>
          <div className="col-span-3">Actual Date</div>
          <div className="col-span-2">Status</div>
        </div>

        {deliveries.map((delivery) => {
          const expectedStatus = getDateStatus(delivery.expectedDate);
          return (
            <div
              key={delivery.id}
              className="grid grid-cols-12 gap-4 px-4 py-3 border-b border-gray-100 last:border-b-0 items-center hover:bg-gray-50"
            >
              <div className="col-span-2">
                <span className="text-sm font-mono" style={{ color: '#374151' }}>{delivery.deliveryNumber}</span>
              </div>
              <div className="col-span-2 text-right text-sm text-gray-700">{delivery.itemCount}</div>
              <div className="col-span-3">
                <span
                  className="text-sm px-2 py-1 rounded"
                  style={{
                    backgroundColor: dateColors[expectedStatus].bg || '#f3f4f6',
                    color: dateColors[expectedStatus].color,
                  }}
                >
                  {formatDate(delivery.expectedDate)}
                </span>
              </div>
              <div className="col-span-3 text-sm text-gray-500">
                {delivery.actualDate ? formatDate(delivery.actualDate) : '—'}
              </div>
              <div className="col-span-2">
                <span
                  className="text-xs px-2 py-1 rounded-full font-medium capitalize"
                  style={{
                    backgroundColor: deliveryStatusColors[delivery.status].bg,
                    color: deliveryStatusColors[delivery.status].color,
                  }}
                >
                  {delivery.status.replace('-', ' ')}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Ops Close-out placeholder */}
      <div className="bg-gray-50 rounded-lg border border-gray-200 p-6 text-center">
        <h4 className="text-sm font-medium text-gray-700 mb-2">Line-by-Line Receipt Tracking</h4>
        <p className="text-xs text-gray-500">Item receipt tracking for ops close-out will appear here</p>
      </div>
    </div>
  );
}

// Invoicing Tab
function InvoicingTab({ job }: { job: Job }) {
  const invoices = useMemo(() => generateMockInvoices(job), [job]);

  return (
    <div className="space-y-4">
      <NetSuitePlaceholder />

      {/* Invoices Table */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="grid grid-cols-12 gap-4 px-4 py-3 bg-gray-50 border-b border-gray-200 text-xs font-medium uppercase tracking-wide text-gray-500">
          <div className="col-span-2">Invoice #</div>
          <div className="col-span-2 text-right">Value</div>
          <div className="col-span-2">Status</div>
          <div className="col-span-2">Issued</div>
          <div className="col-span-2">Due</div>
          <div className="col-span-2">Paid</div>
        </div>

        {invoices.map((invoice) => {
          const dueStatus = invoice.status === 'overdue' ? 'past' : getDateStatus(invoice.dueDate);
          return (
            <div
              key={invoice.id}
              className="grid grid-cols-12 gap-4 px-4 py-3 border-b border-gray-100 last:border-b-0 items-center hover:bg-gray-50"
            >
              <div className="col-span-2">
                <span className="text-sm font-mono" style={{ color: '#374151' }}>{invoice.invoiceNumber}</span>
              </div>
              <div className="col-span-2 text-right text-sm font-medium" style={{ color: '#100c08' }}>
                {formatCurrency(invoice.value)}
              </div>
              <div className="col-span-2">
                <span
                  className="text-xs px-2 py-1 rounded-full font-medium capitalize"
                  style={{
                    backgroundColor: invoiceStatusColors[invoice.status].bg,
                    color: invoiceStatusColors[invoice.status].color,
                  }}
                >
                  {invoice.status.replace('-', ' ')}
                </span>
              </div>
              <div className="col-span-2 text-sm text-gray-500">{formatDate(invoice.issuedDate)}</div>
              <div className="col-span-2">
                <span
                  className="text-sm"
                  style={{ color: dueStatus === 'past' ? '#dc2626' : dueStatus === 'soon' ? '#d97706' : '#6b7280' }}
                >
                  {formatDate(invoice.dueDate)}
                </span>
              </div>
              <div className="col-span-2 text-sm text-gray-500">{formatDate(invoice.paidDate)}</div>
            </div>
          );
        })}
      </div>

      {/* Vendor Bills placeholder */}
      <div className="bg-gray-50 rounded-lg border border-gray-200 p-6 text-center">
        <h4 className="text-sm font-medium text-gray-700 mb-2">Vendor Bills</h4>
        <p className="text-xs text-gray-500">Links to related vendor bills from NetSuite will appear here</p>
      </div>
    </div>
  );
}

// Find job and parent project helper
function findJobAndProject(jobId: string): { job: Job; project: Project | null; isStandalone: boolean } | null {
  // First check standalone jobs
  const standaloneJob = standaloneJobs.find((j) => j.id === jobId);
  if (standaloneJob) {
    return { job: standaloneJob, project: null, isStandalone: true };
  }

  // Then check project jobs
  for (const project of mockProjects) {
    const job = project.jobs.find((j) => j.id === jobId);
    if (job) {
      return { job, project, isStandalone: false };
    }
  }
  return null;
}

// Main JobHub Component
export function JobHub({ jobId }: { jobId: string }) {
  const baseData = useMemo(() => findJobAndProject(jobId), [jobId]);
  const [activeTab, setActiveTab] = useState<TabId>('quotes');
  const [jobDates, setJobDates] = useState<{ deliveryDate?: string; orderCloseDate?: string }>({});
  const [installationFields, setInstallationFields] = useState<{
    installationDuration?: number;
    installationDurationUnit?: InstallationDurationUnit;
    installationType?: InstallationType;
  }>({});

  // Mock state for ops/finance closed
  const [opsClosed] = useState(false);
  const [financeClosed] = useState(false);

  // Handler for date changes
  const handleDateChange = (field: 'deliveryDate' | 'orderCloseDate', value: string) => {
    setJobDates((prev) => ({
      ...prev,
      [field]: value,
    }));
    // TODO: Save to database
    console.log(`Updated ${field} to ${value}`);
  };

  // Handler for installation field changes
  const handleInstallationChange = <K extends keyof typeof installationFields>(
    field: K,
    value: typeof installationFields[K]
  ) => {
    setInstallationFields((prev) => ({
      ...prev,
      [field]: value,
    }));
    // TODO: Save to database
    console.log(`Updated ${field} to ${value}`);
  };

  if (!baseData) {
    return (
      <div className="w-full px-4 sm:px-6 lg:px-8 mx-auto" style={{ maxWidth: '1200px' }}>
        <div className="mb-8">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium mb-3 transition-colors hover:opacity-80"
            style={{ color: '#285742' }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M9.707 16.707a1 1 0 01-1.414 0l-6-6a1 1 0 010-1.414l6-6a1 1 0 011.414 1.414L5.414 9H17a1 1 0 110 2H5.414l4.293 4.293a1 1 0 010 1.414z" clipRule="evenodd" />
            </svg>
            Back to Dashboard
          </Link>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
          <h2 className="text-xl font-semibold text-gray-700 mb-2">Job Not Found</h2>
          <p className="text-gray-500">The requested job could not be found.</p>
        </div>
      </div>
    );
  }

  const { project, isStandalone } = baseData;
  // Apply date and installation field overrides
  const job: Job = {
    ...baseData.job,
    deliveryDate: jobDates.deliveryDate ?? baseData.job.deliveryDate,
    orderCloseDate: jobDates.orderCloseDate ?? baseData.job.orderCloseDate,
    installationDuration: installationFields.installationDuration ?? baseData.job.installationDuration,
    installationDurationUnit: installationFields.installationDurationUnit ?? baseData.job.installationDurationUnit,
    installationType: installationFields.installationType ?? baseData.job.installationType,
  };

  // Calculate installation start date
  const installationStartDate = calculateInstallationStartDate(job);

  const marginAmount = job.value * (job.marginPercent / 100);

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 mx-auto" style={{ maxWidth: '1200px' }}>
      {/* Header */}
      <div className="mb-6">
        {isStandalone ? (
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium mb-3 transition-colors hover:opacity-80"
            style={{ color: '#285742' }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M9.707 16.707a1 1 0 01-1.414 0l-6-6a1 1 0 010-1.414l6-6a1 1 0 011.414 1.414L5.414 9H17a1 1 0 110 2H5.414l4.293 4.293a1 1 0 010 1.414z" clipRule="evenodd" />
            </svg>
            Back to Dashboard
          </Link>
        ) : (
          <Link
            href={`/project/${project!.id}`}
            className="inline-flex items-center gap-1.5 text-sm font-medium mb-3 transition-colors hover:opacity-80"
            style={{ color: '#285742' }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M9.707 16.707a1 1 0 01-1.414 0l-6-6a1 1 0 010-1.414l6-6a1 1 0 011.414 1.414L5.414 9H17a1 1 0 110 2H5.414l4.293 4.293a1 1 0 010 1.414z" clipRule="evenodd" />
            </svg>
            Back to Project
          </Link>
        )}

        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold" style={{ color: '#100c08' }}>
              <span className="font-mono mr-2" style={{ color: isStandalone ? '#f59e0b' : '#285742' }}>{job.jobNumber}</span>
              <span className="mx-2 text-gray-300">—</span>
              {job.jobName}
            </h1>
            {isStandalone ? (
              <p className="text-base mt-1 text-gray-600">
                <span style={{ color: '#f59e0b' }}>{job.clientName}</span>
                <span className="mx-2">•</span>
                <span className="text-xs px-2 py-0.5 rounded-full font-medium" style={{ backgroundColor: '#fef3c7', color: '#92400e' }}>
                  Quick Order
                </span>
              </p>
            ) : (
              <p className="text-base mt-1 text-gray-600">
                <Link href={`/project/${project!.id}`} className="hover:underline" style={{ color: '#285742' }}>
                  {project!.projectName}
                </Link>
                <span className="mx-2">•</span>
                {project!.clientName}
              </p>
            )}
          </div>

          {/* Status Badge */}
          {isStandalone ? (
            <div
              className="px-4 py-2 rounded-lg font-medium"
              style={{ backgroundColor: '#fef3c7', color: '#92400e' }}
            >
              Quick Order
            </div>
          ) : (
            <div
              className="px-4 py-2 rounded-lg font-medium capitalize"
              style={{
                backgroundColor: statusColors[project!.status].bg,
                color: statusColors[project!.status].color,
              }}
            >
              {project!.status}
            </div>
          )}
        </div>
      </div>

      {/* Key Details Row */}
      <div className="bg-white rounded-lg border border-gray-200 p-4 mb-6">
        <div className="grid grid-cols-6 gap-4">
          <div>
            <div className="text-xs uppercase tracking-wide text-gray-500 mb-1">Job Value</div>
            <div className="text-xl font-bold" style={{ color: '#285742' }}>
              {formatCurrency(job.value)}
            </div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wide text-gray-500 mb-1">Margin</div>
            <div
              className="text-xl font-bold"
              style={{
                color: job.marginPercent >= 30 ? '#166534' : job.marginPercent >= 25 ? '#92400e' : '#dc2626',
              }}
            >
              {job.marginPercent.toFixed(1)}%
              <span className="text-sm font-normal text-gray-500 ml-1">({formatCurrency(marginAmount)})</span>
            </div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wide text-gray-500 mb-1">Order Close</div>
            <EditableDate
              value={job.orderCloseDate}
              onChange={(newDate) => handleDateChange('orderCloseDate', newDate)}
              size="large"
            />
          </div>
          <div>
            <div className="text-xs uppercase tracking-wide text-gray-500 mb-1">Client Delivery</div>
            <EditableDate
              value={job.deliveryDate}
              onChange={(newDate) => handleDateChange('deliveryDate', newDate)}
              size="large"
            />
          </div>
          <div>
            <div className="text-xs uppercase tracking-wide text-gray-500 mb-1">Ops Closed</div>
            <div className="flex items-center gap-1.5">
              {opsClosed ? (
                <span className="text-green-600 font-medium flex items-center gap-1">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                  Yes
                </span>
              ) : (
                <span className="text-gray-400 font-medium flex items-center gap-1">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                  No
                </span>
              )}
            </div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wide text-gray-500 mb-1">Finance Closed</div>
            <div className="flex items-center gap-1.5">
              {financeClosed ? (
                <span className="text-green-600 font-medium flex items-center gap-1">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                  Yes
                </span>
              ) : (
                <span className="text-gray-400 font-medium flex items-center gap-1">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                  No
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Installation Section */}
      <div className="bg-white rounded-lg border border-gray-200 p-4 mb-6">
        <div className="flex items-center gap-2 mb-3">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-500" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clipRule="evenodd" />
          </svg>
          <h3 className="text-sm font-semibold text-gray-700">Installation</h3>
        </div>
        <div className="grid grid-cols-4 gap-4">
          {/* Installation Duration */}
          <div>
            <div className="text-xs uppercase tracking-wide text-gray-500 mb-1">Duration</div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min="1"
                value={job.installationDuration || ''}
                onChange={(e) => handleInstallationChange('installationDuration', parseInt(e.target.value) || undefined)}
                placeholder="—"
                className="w-16 px-2 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-green-500 focus:border-green-500"
              />
              <select
                value={job.installationDurationUnit || 'days'}
                onChange={(e) => handleInstallationChange('installationDurationUnit', e.target.value as InstallationDurationUnit)}
                className="px-2 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-green-500 focus:border-green-500 bg-white"
              >
                <option value="days">Days</option>
                <option value="weeks">Weeks</option>
              </select>
            </div>
          </div>

          {/* Installation Type */}
          <div>
            <div className="text-xs uppercase tracking-wide text-gray-500 mb-1">Type</div>
            <select
              value={job.installationType || ''}
              onChange={(e) => handleInstallationChange('installationType', e.target.value as InstallationType || undefined)}
              className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-green-500 focus:border-green-500 bg-white"
            >
              <option value="">Select type...</option>
              <option value="in_hours">In Hours</option>
              <option value="out_of_hours">Out of Hours</option>
            </select>
          </div>

          {/* Installation Start Date (calculated) */}
          <div>
            <div className="text-xs uppercase tracking-wide text-gray-500 mb-1">Install Start</div>
            <div className="text-base font-medium" style={{ color: installationStartDate ? '#285742' : '#9ca3af' }}>
              {installationStartDate ? formatDate(installationStartDate.toISOString()) : '—'}
            </div>
            {installationStartDate && (
              <div className="text-xs text-gray-400 mt-0.5">Calculated from delivery</div>
            )}
          </div>

          {/* Installation Type Badge */}
          <div>
            <div className="text-xs uppercase tracking-wide text-gray-500 mb-1">Schedule</div>
            {job.installationType ? (
              <span
                className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-medium"
                style={{
                  backgroundColor: job.installationType === 'out_of_hours' ? '#fef3c7' : '#dcfce7',
                  color: job.installationType === 'out_of_hours' ? '#92400e' : '#166534',
                }}
              >
                {job.installationType === 'out_of_hours' ? (
                  <>
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                      <path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" />
                    </svg>
                    Out of Hours
                  </>
                ) : (
                  <>
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
                    </svg>
                    In Hours
                  </>
                )}
              </span>
            ) : (
              <span className="text-sm text-gray-400">—</span>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200 mb-6">
        <nav className="flex gap-6">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`pb-3 text-sm font-medium border-b-2 transition-colors ${
                activeTab === tab.id
                  ? 'border-green-600'
                  : 'text-gray-500 border-transparent hover:text-gray-700 hover:border-gray-300'
              }`}
              style={activeTab === tab.id ? { color: '#285742', borderColor: '#285742' } : undefined}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab Content */}
      <div>
        {activeTab === 'quotes' && <QuotesTab job={job} />}
        {activeTab === 'purchase-orders' && <PurchaseOrdersTab job={job} />}
        {activeTab === 'delivery' && <DeliveryTab job={job} />}
        {activeTab === 'invoicing' && <InvoicingTab job={job} />}
      </div>

      {/* Footer spacing */}
      <div className="h-8"></div>
    </div>
  );
}
