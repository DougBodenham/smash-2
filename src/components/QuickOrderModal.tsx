'use client';

import { useState, useEffect, useRef } from 'react';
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

interface QuickOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function QuickOrderModal({ isOpen, onClose }: QuickOrderModalProps) {
  const router = useRouter();
  const modalRef = useRef<HTMLDivElement>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form state
  const [clientName, setClientName] = useState('');
  const [clientSuggestions, setClientSuggestions] = useState<string[]>([]);
  const [showClientSuggestions, setShowClientSuggestions] = useState(false);
  const [jobNumber, setJobNumber] = useState('');
  const [jobName, setJobName] = useState('');
  const [subsidiary, setSubsidiary] = useState('TFP Limited');
  const [currency, setCurrency] = useState('GBP');
  const [orderCloseDate, setOrderCloseDate] = useState('');
  const [deliveryDate, setDeliveryDate] = useState('');

  // Update currency when subsidiary changes
  useEffect(() => {
    const sub = SUBSIDIARIES.find((s) => s.value === subsidiary);
    if (sub) {
      setCurrency(sub.currency);
    }
  }, [subsidiary]);

  // Filter client suggestions
  useEffect(() => {
    if (clientName.length > 0) {
      const filtered = MOCK_CLIENTS.filter((c) =>
        c.toLowerCase().includes(clientName.toLowerCase())
      );
      setClientSuggestions(filtered);
    } else {
      setClientSuggestions([]);
    }
  }, [clientName]);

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

  // Close on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isOpen, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim() || !jobNumber.trim() || !jobName.trim()) return;

    setIsSubmitting(true);

    // Generate a standalone job ID
    const jobId = `job-${Date.now()}`;

    // TODO: Save standalone job to database
    console.log('Creating standalone job:', {
      id: jobId,
      jobNumber: jobNumber.trim(),
      jobName: jobName.trim(),
      isStandalone: true,
      clientName: clientName.trim(),
      subsidiary,
      currency,
      orderCloseDate: orderCloseDate || undefined,
      deliveryDate: deliveryDate || undefined,
      value: 0,
      marginPercent: 30,
    });

    // Simulate API delay
    await new Promise((resolve) => setTimeout(resolve, 300));

    setIsSubmitting(false);
    resetForm();
    onClose();

    // Navigate to the quote generator for this standalone job (use /quote/job/ route for job-based quotes)
    router.push(`/quote/job/${jobId}?standalone=true&client=${encodeURIComponent(clientName.trim())}&subsidiary=${encodeURIComponent(subsidiary)}&currency=${currency}`);
  };

  const resetForm = () => {
    setClientName('');
    setJobNumber('');
    setJobName('');
    setSubsidiary('TFP Limited');
    setCurrency('GBP');
    setOrderCloseDate('');
    setDeliveryDate('');
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50" />

      {/* Modal */}
      <div
        ref={modalRef}
        className="relative bg-white rounded-xl shadow-2xl w-full max-w-lg mx-4 overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold" style={{ color: '#100c08' }}>
                Quick Order
              </h2>
              <p className="text-sm text-gray-500 mt-0.5">
                Create a standalone job for simple orders
              </p>
            </div>
            <button
              onClick={handleClose}
              className="p-1 rounded-md hover:bg-gray-100 transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-500" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit}>
          <div className="px-6 py-5 space-y-4 max-h-[calc(100vh-200px)] overflow-y-auto">
            {/* Client Name */}
            <div className="relative">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Client Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                onFocus={() => setShowClientSuggestions(true)}
                onBlur={() => setTimeout(() => setShowClientSuggestions(false), 200)}
                placeholder="Search or enter client name..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500"
                required
              />
              {/* Suggestions dropdown */}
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

            {/* Job Number and Job Name Row */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Job Number <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={jobNumber}
                  onChange={(e) => setJobNumber(e.target.value)}
                  placeholder="e.g., QO-001"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500 font-mono"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Job Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={jobName}
                  onChange={(e) => setJobName(e.target.value)}
                  placeholder="e.g., Chair Order"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500"
                  required
                />
              </div>
            </div>

            {/* Subsidiary and Currency Row */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Subsidiary
                </label>
                <select
                  value={subsidiary}
                  onChange={(e) => setSubsidiary(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500 bg-white"
                >
                  {SUBSIDIARIES.map((sub) => (
                    <option key={sub.value} value={sub.value}>
                      {sub.value}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Selling Currency
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500 bg-white"
                >
                  <option value="GBP">GBP (£)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="USD">USD ($)</option>
                  <option value="INR">INR (₹)</option>
                </select>
              </div>
            </div>

            {/* Dates Row */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Order Close Date
                </label>
                <input
                  type="date"
                  value={orderCloseDate}
                  onChange={(e) => setOrderCloseDate(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Delivery Date
                </label>
                <input
                  type="date"
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500"
                />
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-gray-200 bg-gray-50 flex justify-end gap-3">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !clientName.trim() || !jobNumber.trim() || !jobName.trim()}
              className="px-4 py-2 text-sm font-medium text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ backgroundColor: '#285742' }}
              onMouseOver={(e) => !isSubmitting && (e.currentTarget.style.backgroundColor = '#1e4433')}
              onMouseOut={(e) => (e.currentTarget.style.backgroundColor = '#285742')}
            >
              {isSubmitting ? 'Creating...' : 'Create & Build Quote'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
