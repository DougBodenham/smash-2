'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

// Subsidiary options with default currencies
const SUBSIDIARIES = [
  { value: 'TFP Limited', currency: 'GBP' },
  { value: 'TFP BV', currency: 'EUR' },
  { value: 'TFP LLC', currency: 'USD' },
  { value: 'TFP India', currency: 'INR' },
];

// Mock client suggestions
const MOCK_CLIENTS = [
  'Goldman Sachs',
  'Deloitte',
  'HSBC',
  'Barclays',
  'PwC',
  'Morgan Stanley',
  'Credit Suisse',
  'Deutsche Bank',
  'UBS',
  'JP Morgan',
];

interface LineItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
}

export default function QuickOrderPage() {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Client & Project
  const [clientName, setClientName] = useState('');
  const [clientSuggestions, setClientSuggestions] = useState<string[]>([]);
  const [showClientSuggestions, setShowClientSuggestions] = useState(false);
  const [orderDescription, setOrderDescription] = useState('');
  const [subsidiary, setSubsidiary] = useState('TFP Limited');
  const [currency, setCurrency] = useState('GBP');

  // Job details
  const [deliveryDate, setDeliveryDate] = useState('');
  const [consultant, setConsultant] = useState('');

  // Line items
  const [lineItems, setLineItems] = useState<LineItem[]>([
    { id: '1', description: '', quantity: 1, unitPrice: 0 },
  ]);

  // Currency symbol helper
  const getCurrencySymbol = (curr: string) => {
    switch (curr) {
      case 'GBP': return '£';
      case 'EUR': return '€';
      case 'USD': return '$';
      case 'INR': return '₹';
      default: return '£';
    }
  };

  // Filter client suggestions
  const handleClientNameChange = (value: string) => {
    setClientName(value);
    if (value.length > 0) {
      const filtered = MOCK_CLIENTS.filter((c) =>
        c.toLowerCase().includes(value.toLowerCase())
      );
      setClientSuggestions(filtered);
    } else {
      setClientSuggestions([]);
    }
  };

  // Update currency when subsidiary changes
  const handleSubsidiaryChange = (value: string) => {
    setSubsidiary(value);
    const sub = SUBSIDIARIES.find((s) => s.value === value);
    if (sub) {
      setCurrency(sub.currency);
    }
  };

  // Line item handlers
  const addLineItem = () => {
    setLineItems([
      ...lineItems,
      { id: Date.now().toString(), description: '', quantity: 1, unitPrice: 0 },
    ]);
  };

  const removeLineItem = (id: string) => {
    if (lineItems.length > 1) {
      setLineItems(lineItems.filter((item) => item.id !== id));
    }
  };

  const updateLineItem = (id: string, field: keyof LineItem, value: string | number) => {
    setLineItems(
      lineItems.map((item) =>
        item.id === id ? { ...item, [field]: value } : item
      )
    );
  };

  // Calculate totals
  const subtotal = lineItems.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  const currencySymbol = getCurrencySymbol(currency);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim() || !orderDescription.trim()) return;

    setIsSubmitting(true);

    // Generate IDs
    const projectId = `proj-${Date.now()}`;
    const jobId = `job-${Date.now()}`;

    // TODO: Save to database - creates project + job + quote in one go
    console.log('Creating quick order:', {
      projectId,
      jobId,
      clientName,
      orderDescription,
      subsidiary,
      currency,
      deliveryDate,
      consultant,
      lineItems,
      total: subtotal,
    });

    // Simulate API delay
    await new Promise((resolve) => setTimeout(resolve, 500));

    setIsSubmitting(false);

    // Navigate to the new job hub
    router.push(`/job/${jobId}`);
  };

  return (
    <div className="min-h-screen py-8" style={{ backgroundColor: '#f8f8f6' }}>
      <div className="w-full px-4 sm:px-6 lg:px-8 mx-auto" style={{ maxWidth: '900px' }}>
        {/* Header */}
        <div className="mb-6">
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

          <h1 className="text-2xl font-bold" style={{ color: '#100c08' }}>
            Quick Order
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Create a simple single-job order quickly. Perfect for day-two services and single chair orders.
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit}>
          {/* Client & Project Section */}
          <div className="bg-white rounded-lg border border-gray-200 p-6 mb-4">
            <h2 className="text-lg font-semibold mb-4" style={{ color: '#100c08' }}>
              Client & Order Details
            </h2>

            <div className="grid grid-cols-2 gap-4">
              {/* Client Name */}
              <div className="relative">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Client Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={clientName}
                  onChange={(e) => handleClientNameChange(e.target.value)}
                  onFocus={() => setShowClientSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowClientSuggestions(false), 200)}
                  placeholder="Search or enter client name..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500"
                  required
                />
                {showClientSuggestions && clientSuggestions.length > 0 && (
                  <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                    {clientSuggestions.map((client) => (
                      <button
                        key={client}
                        type="button"
                        onClick={() => {
                          setClientName(client);
                          setShowClientSuggestions(false);
                        }}
                        className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50 transition-colors"
                      >
                        {client}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Subsidiary */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Subsidiary
                </label>
                <select
                  value={subsidiary}
                  onChange={(e) => handleSubsidiaryChange(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500 bg-white"
                >
                  {SUBSIDIARIES.map((sub) => (
                    <option key={sub.value} value={sub.value}>
                      {sub.value}
                    </option>
                  ))}
                </select>
              </div>

              {/* Order Description */}
              <div className="col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Order Description <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={orderDescription}
                  onChange={(e) => setOrderDescription(e.target.value)}
                  placeholder="e.g., Office Chair Replacement, Single Desk Order"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500"
                  required
                />
              </div>

              {/* Delivery Date */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Required Delivery Date
                </label>
                <input
                  type="date"
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500"
                />
              </div>

              {/* Consultant */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Handled By
                </label>
                <input
                  type="text"
                  value={consultant}
                  onChange={(e) => setConsultant(e.target.value)}
                  placeholder="Your name"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500"
                />
              </div>
            </div>
          </div>

          {/* Line Items Section */}
          <div className="bg-white rounded-lg border border-gray-200 p-6 mb-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold" style={{ color: '#100c08' }}>
                Items
              </h2>
              <button
                type="button"
                onClick={addLineItem}
                className="px-3 py-1.5 text-sm font-medium rounded-md transition-colors"
                style={{ color: '#285742', backgroundColor: 'rgba(40, 87, 66, 0.1)' }}
                onMouseOver={(e) => (e.currentTarget.style.backgroundColor = 'rgba(40, 87, 66, 0.2)')}
                onMouseOut={(e) => (e.currentTarget.style.backgroundColor = 'rgba(40, 87, 66, 0.1)')}
              >
                + Add Item
              </button>
            </div>

            {/* Line Items Table */}
            <div className="space-y-3">
              {/* Header */}
              <div className="grid grid-cols-12 gap-3 text-xs font-medium uppercase tracking-wide text-gray-500 pb-2 border-b border-gray-100">
                <div className="col-span-6">Description</div>
                <div className="col-span-2 text-right">Qty</div>
                <div className="col-span-3 text-right">Unit Price ({currencySymbol})</div>
                <div className="col-span-1"></div>
              </div>

              {/* Items */}
              {lineItems.map((item, index) => (
                <div key={item.id} className="grid grid-cols-12 gap-3 items-center">
                  <div className="col-span-6">
                    <input
                      type="text"
                      value={item.description}
                      onChange={(e) => updateLineItem(item.id, 'description', e.target.value)}
                      placeholder="Item description..."
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500 text-sm"
                    />
                  </div>
                  <div className="col-span-2">
                    <input
                      type="number"
                      min="1"
                      value={item.quantity}
                      onChange={(e) => updateLineItem(item.id, 'quantity', parseInt(e.target.value) || 1)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500 text-sm text-right"
                    />
                  </div>
                  <div className="col-span-3">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={item.unitPrice || ''}
                      onChange={(e) => updateLineItem(item.id, 'unitPrice', parseFloat(e.target.value) || 0)}
                      placeholder="0.00"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500 text-sm text-right"
                    />
                  </div>
                  <div className="col-span-1 text-center">
                    {lineItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeLineItem(item.id)}
                        className="p-1 text-gray-400 hover:text-red-500 transition-colors"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                        </svg>
                      </button>
                    )}
                  </div>
                </div>
              ))}

              {/* Subtotal */}
              <div className="grid grid-cols-12 gap-3 pt-3 border-t border-gray-200">
                <div className="col-span-8 text-right text-sm font-medium text-gray-700">
                  Subtotal:
                </div>
                <div className="col-span-3 text-right text-lg font-bold" style={{ color: '#285742' }}>
                  {currencySymbol}{subtotal.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div className="col-span-1"></div>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3">
            <Link
              href="/"
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={isSubmitting || !clientName.trim() || !orderDescription.trim()}
              className="px-6 py-2 text-sm font-medium text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ backgroundColor: '#285742' }}
              onMouseOver={(e) => !isSubmitting && (e.currentTarget.style.backgroundColor = '#1e4433')}
              onMouseOut={(e) => (e.currentTarget.style.backgroundColor = '#285742')}
            >
              {isSubmitting ? 'Creating...' : 'Create Order'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
