'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { pdf } from '@react-pdf/renderer';
import {
  PurchaseOrder,
  POStatus,
  PODeliveryAddress,
  POVendorAddress,
  DeliveryAddressType,
  DELIVERY_ADDRESS_PRESETS,
  PO_CURRENCY_SYMBOLS,
  formatPODate,
} from '@/types/purchaseOrder';
import { getPOById, updatePOStatus, savePO } from '@/data/poStore';
import { PurchaseOrderPDF } from './pdf/PurchaseOrderPDF';
import { mockProjects, standaloneJobs } from '@/data/mockProjects';

// Status colors
const statusColors: Record<POStatus, { bg: string; color: string }> = {
  draft: { bg: '#f3f4f6', color: '#6b7280' },
  sent: { bg: '#dbeafe', color: '#1d4ed8' },
  acknowledged: { bg: '#fef3c7', color: '#92400e' },
  received: { bg: '#dcfce7', color: '#166534' },
};

// Format currency
const formatCurrency = (value: number, currency: string): string => {
  const symbol = PO_CURRENCY_SYMBOLS[currency as keyof typeof PO_CURRENCY_SYMBOLS] || '£';
  return `${symbol}${value.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

// Convert date string to input format (YYYY-MM-DD)
const toInputFormat = (dateStr: string | undefined): string => {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return date.toISOString().split('T')[0];
};

// Find job for a given job number
function findJobForPO(jobNumber: string): { jobId: string; projectId?: string } | null {
  // Check standalone jobs
  const standaloneJob = standaloneJobs.find(j => j.jobNumber === jobNumber);
  if (standaloneJob) {
    return { jobId: standaloneJob.id };
  }

  // Check project jobs
  for (const project of mockProjects) {
    const job = project.jobs.find(j => j.jobNumber === jobNumber);
    if (job) {
      return { jobId: job.id, projectId: project.id };
    }
  }
  return null;
}

// Editable field component
function EditableField({
  label,
  value,
  onChange,
  placeholder = '',
  type = 'text',
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: 'text' | 'date' | 'email' | 'tel';
  disabled?: boolean;
}) {
  return (
    <div className="mb-3">
      <label className="block text-xs font-medium text-gray-500 mb-1">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        className={`w-full px-3 py-2 text-sm border border-gray-200 rounded-lg transition-colors ${
          disabled ? 'bg-gray-50 text-gray-500' : 'bg-white hover:border-gray-300 focus:border-purple-400 focus:ring-1 focus:ring-purple-400'
        }`}
      />
    </div>
  );
}

export function PODetail({ poId }: { poId: string }) {
  const [po, setPO] = useState<PurchaseOrder | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isDownloading, setIsDownloading] = useState(false);

  // Load PO data
  useEffect(() => {
    const loadedPO = getPOById(poId);
    setPO(loadedPO);
    setIsLoading(false);
  }, [poId]);

  // Find job link
  const jobLink = useMemo(() => {
    if (!po) return null;
    return findJobForPO(po.jobNumber);
  }, [po]);

  // Handle status change
  const handleStatusChange = (newStatus: POStatus) => {
    if (!po) return;
    const updatedPO = updatePOStatus(po.id, newStatus);
    if (updatedPO) {
      setPO({ ...updatedPO });
    }
  };

  // Handle vendor address update
  const updateVendorAddress = (field: keyof POVendorAddress, value: string) => {
    if (!po) return;
    const updatedPO = {
      ...po,
      vendorAddress: { ...po.vendorAddress, [field]: value },
    };
    savePO(updatedPO);
    setPO(updatedPO);
  };

  // Handle delivery address type change
  const updateDeliveryAddressType = (type: DeliveryAddressType) => {
    if (!po) return;
    const preset = DELIVERY_ADDRESS_PRESETS[type];
    const updatedPO = {
      ...po,
      deliveryAddress: { ...preset, type } as PODeliveryAddress,
    };
    savePO(updatedPO);
    setPO(updatedPO);
  };

  // Handle delivery address update
  const updateDeliveryAddress = (field: keyof PODeliveryAddress, value: string) => {
    if (!po) return;
    const updatedPO = {
      ...po,
      deliveryAddress: { ...po.deliveryAddress, [field]: value },
    };
    savePO(updatedPO);
    setPO(updatedPO);
  };

  // Handle date updates
  const updateDate = (field: 'orderDate' | 'requiredWeekEnding', value: string) => {
    if (!po) return;
    const updatedPO = { ...po, [field]: value };
    savePO(updatedPO);
    setPO(updatedPO);
  };

  // Download PDF
  const handleDownloadPDF = async () => {
    if (!po) return;
    setIsDownloading(true);
    try {
      const blob = await pdf(<PurchaseOrderPDF po={po} />).toBlob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${po.poReference}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error generating PDF:', error);
      alert('Error generating PDF. Please try again.');
    } finally {
      setIsDownloading(false);
    }
  };

  // Get next action based on status
  const getNextAction = (): { label: string; status: POStatus } | null => {
    if (!po) return null;
    switch (po.status) {
      case 'draft':
        return { label: 'Mark as Sent', status: 'sent' };
      case 'sent':
        return { label: 'Mark as Acknowledged', status: 'acknowledged' };
      case 'acknowledged':
        return { label: 'Mark as Received', status: 'received' };
      default:
        return null;
    }
  };

  if (isLoading) {
    return (
      <div className="w-full px-4 sm:px-6 lg:px-8 mx-auto" style={{ maxWidth: '1200px' }}>
        <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
          <div className="animate-spin h-8 w-8 border-4 border-purple-500 border-t-transparent rounded-full mx-auto mb-4"></div>
          <p className="text-gray-500">Loading Purchase Order...</p>
        </div>
      </div>
    );
  }

  if (!po) {
    return (
      <div className="w-full px-4 sm:px-6 lg:px-8 mx-auto" style={{ maxWidth: '1200px' }}>
        <div className="mb-8">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium transition-colors hover:opacity-80"
            style={{ color: '#7c3aed' }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M9.707 16.707a1 1 0 01-1.414 0l-6-6a1 1 0 010-1.414l6-6a1 1 0 011.414 1.414L5.414 9H17a1 1 0 110 2H5.414l4.293 4.293a1 1 0 010 1.414z" clipRule="evenodd" />
            </svg>
            Back to Dashboard
          </Link>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
          <h2 className="text-xl font-semibold text-gray-700 mb-2">Purchase Order Not Found</h2>
          <p className="text-gray-500">The requested purchase order could not be found.</p>
        </div>
      </div>
    );
  }

  const nextAction = getNextAction();
  const currencySymbol = PO_CURRENCY_SYMBOLS[po.currency] || '£';

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 mx-auto" style={{ maxWidth: '1200px' }}>
      {/* Header */}
      <div className="mb-6">
        {jobLink ? (
          <Link
            href={`/job/${jobLink.jobId}`}
            className="inline-flex items-center gap-1.5 text-sm font-medium mb-3 transition-colors hover:opacity-80"
            style={{ color: '#7c3aed' }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M9.707 16.707a1 1 0 01-1.414 0l-6-6a1 1 0 010-1.414l6-6a1 1 0 011.414 1.414L5.414 9H17a1 1 0 110 2H5.414l4.293 4.293a1 1 0 010 1.414z" clipRule="evenodd" />
            </svg>
            Back to Job
          </Link>
        ) : (
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium mb-3 transition-colors hover:opacity-80"
            style={{ color: '#7c3aed' }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M9.707 16.707a1 1 0 01-1.414 0l-6-6a1 1 0 010-1.414l6-6a1 1 0 011.414 1.414L5.414 9H17a1 1 0 110 2H5.414l4.293 4.293a1 1 0 010 1.414z" clipRule="evenodd" />
            </svg>
            Back to Dashboard
          </Link>
        )}

        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold font-mono" style={{ color: '#7c3aed' }}>
              {po.poReference}
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              {po.vendorName} • {po.jobNumber}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {/* Status dropdown */}
            <select
              value={po.status}
              onChange={(e) => handleStatusChange(e.target.value as POStatus)}
              className="px-3 py-2 text-sm font-medium rounded-lg border cursor-pointer"
              style={{
                backgroundColor: statusColors[po.status].bg,
                color: statusColors[po.status].color,
                borderColor: statusColors[po.status].color,
              }}
            >
              <option value="draft">Draft</option>
              <option value="sent">Sent</option>
              <option value="acknowledged">Acknowledged</option>
              <option value="received">Received</option>
            </select>

            {/* Download PDF button */}
            <button
              onClick={handleDownloadPDF}
              disabled={isDownloading}
              className="px-4 py-2 text-sm font-medium rounded-lg transition-colors border border-gray-300 hover:bg-gray-50 disabled:opacity-50"
            >
              {isDownloading ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Downloading...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" />
                  </svg>
                  Download PDF
                </span>
              )}
            </button>

            {/* Next action button */}
            {nextAction && (
              <button
                onClick={() => handleStatusChange(nextAction.status)}
                className="px-4 py-2 text-sm font-medium rounded-lg transition-colors text-white"
                style={{ backgroundColor: '#7c3aed' }}
                onMouseOver={(e) => (e.currentTarget.style.backgroundColor = '#6d28d9')}
                onMouseOut={(e) => (e.currentTarget.style.backgroundColor = '#7c3aed')}
              >
                {nextAction.label}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* PO Details - Two Columns */}
      <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
        <div className="grid grid-cols-2 gap-8">
          {/* Left Column - Order Info */}
          <div>
            <h3 className="text-sm font-semibold mb-4" style={{ color: '#7c3aed' }}>Order Information</h3>

            <div className="mb-4">
              <label className="block text-xs font-medium text-gray-500 mb-1">Job</label>
              {jobLink ? (
                <Link
                  href={`/job/${jobLink.jobId}`}
                  className="text-sm font-medium hover:underline"
                  style={{ color: '#7c3aed' }}
                >
                  {po.jobNumber}
                </Link>
              ) : (
                <span className="text-sm font-medium text-gray-700">{po.jobNumber}</span>
              )}
            </div>

            <div className="mb-4">
              <label className="block text-xs font-medium text-gray-500 mb-1">Job Description</label>
              <span className="text-sm text-gray-700">{po.jobDescription}</span>
            </div>

            <EditableField
              label="Order Date"
              value={toInputFormat(po.orderDate)}
              onChange={(value) => updateDate('orderDate', value)}
              type="date"
            />

            <div className="mt-6 pt-6 border-t border-gray-100">
              <h4 className="text-xs font-semibold text-gray-500 mb-3 uppercase tracking-wide">Vendor</h4>

              <div className="mb-3">
                <label className="block text-xs font-medium text-gray-500 mb-1">Vendor Name</label>
                <span className="text-sm font-medium text-gray-700">{po.vendorName}</span>
              </div>

              <EditableField
                label="Address Line 1"
                value={po.vendorAddress.addressLine1}
                onChange={(value) => updateVendorAddress('addressLine1', value)}
                placeholder="Street address"
              />
              <EditableField
                label="Address Line 2"
                value={po.vendorAddress.addressLine2}
                onChange={(value) => updateVendorAddress('addressLine2', value)}
                placeholder="Suite, floor, etc."
              />
              <div className="grid grid-cols-2 gap-3">
                <EditableField
                  label="City"
                  value={po.vendorAddress.city}
                  onChange={(value) => updateVendorAddress('city', value)}
                />
                <EditableField
                  label="Postcode"
                  value={po.vendorAddress.postcode}
                  onChange={(value) => updateVendorAddress('postcode', value)}
                />
              </div>
              <EditableField
                label="Country"
                value={po.vendorAddress.country}
                onChange={(value) => updateVendorAddress('country', value)}
              />
              <EditableField
                label="Contact Name"
                value={po.vendorAddress.contactName}
                onChange={(value) => updateVendorAddress('contactName', value)}
              />
              <div className="grid grid-cols-2 gap-3">
                <EditableField
                  label="Tel"
                  value={po.vendorAddress.tel}
                  onChange={(value) => updateVendorAddress('tel', value)}
                  type="tel"
                />
                <EditableField
                  label="Mobile"
                  value={po.vendorAddress.mobile}
                  onChange={(value) => updateVendorAddress('mobile', value)}
                  type="tel"
                />
              </div>
              <EditableField
                label="Email"
                value={po.vendorAddress.email}
                onChange={(value) => updateVendorAddress('email', value)}
                type="email"
              />
            </div>
          </div>

          {/* Right Column - Delivery Info */}
          <div>
            <h3 className="text-sm font-semibold mb-4" style={{ color: '#7c3aed' }}>Delivery Information</h3>

            <EditableField
              label="Required Week Ending"
              value={toInputFormat(po.requiredWeekEnding)}
              onChange={(value) => updateDate('requiredWeekEnding', value)}
              type="date"
            />

            <div className="mt-6 pt-6 border-t border-gray-100">
              <h4 className="text-xs font-semibold text-gray-500 mb-3 uppercase tracking-wide">Delivery Address</h4>

              <div className="mb-3">
                <label className="block text-xs font-medium text-gray-500 mb-1">Address Type</label>
                <select
                  value={po.deliveryAddress.type}
                  onChange={(e) => updateDeliveryAddressType(e.target.value as DeliveryAddressType)}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg transition-colors bg-white hover:border-gray-300 focus:border-purple-400 cursor-pointer"
                >
                  <option value="office-london">TFP Office - London</option>
                  <option value="warehouse">TFP Warehouse</option>
                  <option value="client-site">Client Site</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <EditableField
                label="Company"
                value={po.deliveryAddress.company}
                onChange={(value) => updateDeliveryAddress('company', value)}
              />
              <EditableField
                label="Address Line 1"
                value={po.deliveryAddress.addressLine1}
                onChange={(value) => updateDeliveryAddress('addressLine1', value)}
              />
              <EditableField
                label="Address Line 2"
                value={po.deliveryAddress.addressLine2}
                onChange={(value) => updateDeliveryAddress('addressLine2', value)}
              />
              <div className="grid grid-cols-2 gap-3">
                <EditableField
                  label="City"
                  value={po.deliveryAddress.city}
                  onChange={(value) => updateDeliveryAddress('city', value)}
                />
                <EditableField
                  label="Postcode"
                  value={po.deliveryAddress.postcode}
                  onChange={(value) => updateDeliveryAddress('postcode', value)}
                />
              </div>
              <EditableField
                label="Country"
                value={po.deliveryAddress.country}
                onChange={(value) => updateDeliveryAddress('country', value)}
              />
              <EditableField
                label="Attn Contact"
                value={po.deliveryAddress.attnContact}
                onChange={(value) => updateDeliveryAddress('attnContact', value)}
              />
            </div>

            <div className="mt-6 pt-6 border-t border-gray-100">
              <h4 className="text-xs font-semibold text-gray-500 mb-3 uppercase tracking-wide">TFP Contact</h4>
              <div className="space-y-2 text-sm text-gray-600">
                <p>Order Confirmations</p>
                <p>Tel: {po.tfpContactTel}</p>
                <p>Email: {po.tfpContactEmail}</p>
                <p>Finance: {po.financeEmail}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Line Items */}
      <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
        <h3 className="text-sm font-semibold mb-4" style={{ color: '#7c3aed' }}>
          Line Items ({po.lineItems.length})
        </h3>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b-2" style={{ borderColor: '#7c3aed' }}>
                <th className="text-left py-3 px-3 font-medium text-gray-600" style={{ width: '15%' }}>Product Code</th>
                <th className="text-left py-3 px-3 font-medium text-gray-600" style={{ width: '50%' }}>Description</th>
                <th className="text-right py-3 px-3 font-medium text-gray-600" style={{ width: '10%' }}>QTY</th>
                <th className="text-right py-3 px-3 font-medium text-gray-600" style={{ width: '12%' }}>Unit Price</th>
                <th className="text-right py-3 px-3 font-medium text-gray-600" style={{ width: '13%' }}>Total</th>
              </tr>
            </thead>
            <tbody>
              {po.lineItems.map((item, index) => (
                <tr
                  key={item.id}
                  className="border-b border-gray-100 hover:bg-gray-50"
                  style={{ backgroundColor: index % 2 === 1 ? '#faf5ff' : 'white' }}
                >
                  <td className="py-3 px-3 font-mono text-xs">{item.productCode || '—'}</td>
                  <td className="py-3 px-3">{item.description}</td>
                  <td className="py-3 px-3 text-right">{item.quantity}</td>
                  <td className="py-3 px-3 text-right">{currencySymbol}{item.unitPrice.toFixed(2)}</td>
                  <td className="py-3 px-3 text-right font-medium">{currencySymbol}{item.total.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Totals */}
      <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
        <div className="flex justify-between">
          {/* Activity/History */}
          <div className="flex-1">
            <h3 className="text-sm font-semibold mb-4" style={{ color: '#7c3aed' }}>Activity</h3>
            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-2 text-gray-600">
                <span className="w-2 h-2 rounded-full bg-gray-300"></span>
                <span>Created on {formatPODate(po.createdAt)}</span>
              </div>
              {po.sentAt && (
                <div className="flex items-center gap-2 text-blue-600">
                  <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                  <span>Sent on {formatPODate(po.sentAt)}</span>
                </div>
              )}
              {po.acknowledgedAt && (
                <div className="flex items-center gap-2 text-amber-600">
                  <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                  <span>Acknowledged on {formatPODate(po.acknowledgedAt)}</span>
                </div>
              )}
              {po.receivedAt && (
                <div className="flex items-center gap-2 text-green-600">
                  <span className="w-2 h-2 rounded-full bg-green-500"></span>
                  <span>Received on {formatPODate(po.receivedAt)}</span>
                </div>
              )}
            </div>
          </div>

          {/* Totals Box */}
          <div className="w-80">
            <h3 className="text-sm font-semibold mb-4 text-right" style={{ color: '#7c3aed' }}>Totals</h3>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Currency:</span>
                <span className="font-medium">{po.currency}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Total Ex VAT:</span>
                <span className="font-medium">{formatCurrency(po.totalExVat, po.currency)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">VAT ({po.vatRate}%):</span>
                <span className="font-medium">{formatCurrency(po.vatAmount, po.currency)}</span>
              </div>
              <div className="flex justify-between text-base pt-2 mt-2 border-t-2" style={{ borderColor: '#7c3aed' }}>
                <span className="font-semibold" style={{ color: '#7c3aed' }}>Total Inc VAT:</span>
                <span className="font-bold text-lg" style={{ color: '#7c3aed' }}>{formatCurrency(po.totalIncVat, po.currency)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer spacing */}
      <div className="h-8"></div>
    </div>
  );
}
