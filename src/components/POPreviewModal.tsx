'use client';

import { useState, useEffect } from 'react';
import { pdf } from '@react-pdf/renderer';
import { LineItemRow, QuoteRow } from '@/types/quote';
import {
  PODeliveryAddress,
  DeliveryAddressType,
  DELIVERY_ADDRESS_PRESETS,
  POCurrency,
} from '@/types/purchaseOrder';
import {
  groupLineItemsForPO,
  POGrouping,
  generatePOs,
  getDefaultDeliveryAddress,
} from '@/data/poStore';
import { PurchaseOrderPDF } from './pdf/PurchaseOrderPDF';

interface POPreviewModalProps {
  selectedItems: LineItemRow[];
  rows: QuoteRow[];
  projectId: string;
  onClose: () => void;
  onGenerated: (poReferences: string[]) => void;
}

export function POPreviewModal({
  selectedItems,
  rows,
  projectId,
  onClose,
  onGenerated,
}: POPreviewModalProps) {
  const [userInitials, setUserInitials] = useState('');
  const [deliveryAddressType, setDeliveryAddressType] = useState<DeliveryAddressType>('office-london');
  const [customAddress, setCustomAddress] = useState<PODeliveryAddress>(getDefaultDeliveryAddress());
  const [isGenerating, setIsGenerating] = useState(false);
  const [groupings, setGroupings] = useState<POGrouping[]>([]);

  // Calculate groupings when selectedItems change
  useEffect(() => {
    const groups = groupLineItemsForPO(selectedItems, rows);
    setGroupings(groups);
  }, [selectedItems, rows]);

  // Get delivery address based on type
  const getDeliveryAddress = (): PODeliveryAddress => {
    if (deliveryAddressType === 'other' || deliveryAddressType === 'client-site') {
      return customAddress;
    }
    return {
      ...DELIVERY_ADDRESS_PRESETS[deliveryAddressType],
      type: deliveryAddressType,
    } as PODeliveryAddress;
  };

  // Handle generation
  const handleGenerate = async () => {
    if (!userInitials.trim()) {
      alert('Please enter your initials');
      return;
    }

    setIsGenerating(true);
    try {
      const deliveryAddress = getDeliveryAddress();
      const pos = generatePOs(
        selectedItems,
        rows,
        projectId,
        deliveryAddress,
        userInitials.toUpperCase()
      );

      // Generate PDFs for each PO
      for (const po of pos) {
        const blob = await pdf(<PurchaseOrderPDF po={po} />).toBlob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${po.poReference}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      }

      onGenerated(pos.map(po => po.poReference));
    } catch (error) {
      console.error('Error generating POs:', error);
      alert('Error generating Purchase Orders. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  // Currency symbol helper
  const getCurrencySymbol = (currency: POCurrency): string => {
    const symbols: Record<POCurrency, string> = {
      GBP: '£',
      USD: '$',
      EUR: '€',
      INR: '₹',
    };
    return symbols[currency] || '£';
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center"
      onClick={onClose}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50" />

      {/* Modal */}
      <div
        className="relative z-10 bg-white rounded-xl shadow-2xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between" style={{ backgroundColor: '#f5f3ff' }}>
          <div>
            <h2 className="text-lg font-semibold" style={{ color: '#7c3aed' }}>
              Generate Purchase Orders
            </h2>
            <p className="text-sm text-purple-400">
              {groupings.length} PO{groupings.length !== 1 ? 's' : ''} will be created from {selectedItems.length} line item{selectedItems.length !== 1 ? 's' : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="px-6 py-4 overflow-y-auto" style={{ maxHeight: 'calc(90vh - 180px)' }}>
          {/* PO Summary */}
          <div className="mb-6">
            <h3 className="text-sm font-semibold mb-3 text-gray-700">PO Summary</h3>
            <div className="space-y-3">
              {groupings.map((group, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-lg border border-purple-100"
                  style={{ backgroundColor: '#faf5ff' }}
                >
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <span className="text-sm font-medium" style={{ color: '#7c3aed' }}>
                        {group.jobNumber}
                      </span>
                      <span className="text-xs text-gray-500 ml-2">{group.jobDescription}</span>
                    </div>
                    <span className="text-sm font-semibold" style={{ color: '#7c3aed' }}>
                      {getCurrencySymbol(group.currency)}{group.totalValue.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-gray-500">
                    <span className="px-2 py-0.5 bg-white rounded border border-purple-200">
                      {group.vendorName}
                    </span>
                    <span>{group.lineItems.length} item{group.lineItems.length !== 1 ? 's' : ''}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* User Initials */}
          <div className="mb-6">
            <label className="block text-sm font-semibold mb-2 text-gray-700">
              Your Initials <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={userInitials}
              onChange={(e) => setUserInitials(e.target.value.toUpperCase().slice(0, 3))}
              className="w-24 px-3 py-2 text-sm border border-gray-300 rounded-lg transition-colors uppercase"
              placeholder="XX"
              maxLength={3}
              style={{ letterSpacing: '0.1em' }}
              onFocus={(e) => {
                e.target.style.borderColor = '#7c3aed';
                e.target.style.boxShadow = '0 0 0 2px rgba(124, 58, 237, 0.1)';
              }}
              onBlur={(e) => {
                e.target.style.borderColor = '#d1d5db';
                e.target.style.boxShadow = 'none';
              }}
            />
            <p className="text-xs text-gray-500 mt-1">Used in PO reference (e.g., POR1-5018-XX)</p>
          </div>

          {/* Delivery Address */}
          <div className="mb-6">
            <label className="block text-sm font-semibold mb-2 text-gray-700">
              Delivery Address
            </label>
            <select
              value={deliveryAddressType}
              onChange={(e) => setDeliveryAddressType(e.target.value as DeliveryAddressType)}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg transition-colors"
              style={{ cursor: 'pointer' }}
            >
              <option value="office-london">TFP Office - London (31 Pear Tree Street)</option>
              <option value="warehouse">TFP Warehouse</option>
              <option value="client-site">Client Site (enter details)</option>
              <option value="other">Other (enter details)</option>
            </select>

            {/* Custom address fields */}
            {(deliveryAddressType === 'client-site' || deliveryAddressType === 'other') && (
              <div className="mt-3 p-4 bg-gray-50 rounded-lg space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium mb-1 text-gray-600">Company</label>
                    <input
                      type="text"
                      value={customAddress.company}
                      onChange={(e) => setCustomAddress(prev => ({ ...prev, company: e.target.value }))}
                      className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1 text-gray-600">Attn Contact</label>
                    <input
                      type="text"
                      value={customAddress.attnContact}
                      onChange={(e) => setCustomAddress(prev => ({ ...prev, attnContact: e.target.value }))}
                      className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1 text-gray-600">Address Line 1</label>
                  <input
                    type="text"
                    value={customAddress.addressLine1}
                    onChange={(e) => setCustomAddress(prev => ({ ...prev, addressLine1: e.target.value }))}
                    className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1 text-gray-600">Address Line 2</label>
                  <input
                    type="text"
                    value={customAddress.addressLine2}
                    onChange={(e) => setCustomAddress(prev => ({ ...prev, addressLine2: e.target.value }))}
                    className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded"
                  />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium mb-1 text-gray-600">City</label>
                    <input
                      type="text"
                      value={customAddress.city}
                      onChange={(e) => setCustomAddress(prev => ({ ...prev, city: e.target.value }))}
                      className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1 text-gray-600">Postcode</label>
                    <input
                      type="text"
                      value={customAddress.postcode}
                      onChange={(e) => setCustomAddress(prev => ({ ...prev, postcode: e.target.value }))}
                      className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1 text-gray-600">Country</label>
                    <input
                      type="text"
                      value={customAddress.country}
                      onChange={(e) => setCustomAddress(prev => ({ ...prev, country: e.target.value }))}
                      className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-200 flex justify-end gap-3 bg-gray-50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-800 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleGenerate}
            disabled={isGenerating || !userInitials.trim()}
            className="px-6 py-2 text-sm font-medium rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ backgroundColor: '#7c3aed', color: '#ffffff' }}
            onMouseOver={(e) => {
              if (!isGenerating && userInitials.trim()) {
                e.currentTarget.style.backgroundColor = '#6d28d9';
              }
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.backgroundColor = '#7c3aed';
            }}
          >
            {isGenerating ? (
              <span className="flex items-center gap-2">
                <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Generating...
              </span>
            ) : (
              `Generate ${groupings.length} PO${groupings.length !== 1 ? 's' : ''}`
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
