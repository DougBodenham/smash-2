'use client';

import { useState, useEffect } from 'react';
import { pdf } from '@react-pdf/renderer';
import { QuoteData, LineItem } from '@/types/quote';
import { QuotePDF } from './pdf/QuotePDF';

const generateId = () => Math.random().toString(36).substring(2, 9);

const emptyLineItem = (): LineItem => ({
  id: generateId(),
  productName: '',
  quantity: 1,
  unitPrice: 0,
});

const generateReferenceNumber = (): string => {
  // Get the current counter from localStorage, or start at 1
  const storedCounter = typeof window !== 'undefined'
    ? localStorage.getItem('tfp_quote_counter')
    : null;
  const counter = storedCounter ? parseInt(storedCounter, 10) + 1 : 1;

  // Save the new counter
  if (typeof window !== 'undefined') {
    localStorage.setItem('tfp_quote_counter', counter.toString());
  }

  // Format as TFP-QUOTE-001, TFP-QUOTE-002, etc.
  return `TFP-QUOTE-${counter.toString().padStart(3, '0')}`;
};

export function QuoteForm() {
  const [quoteData, setQuoteData] = useState<QuoteData>({
    referenceNumber: '',
    clientName: '',
    projectName: '',
    quoteDate: new Date().toISOString().split('T')[0],
    lineItems: [emptyLineItem()],
  });
  const [isGenerating, setIsGenerating] = useState(false);

  // Generate reference number on mount (client-side only)
  useEffect(() => {
    setQuoteData((prev) => ({
      ...prev,
      referenceNumber: generateReferenceNumber(),
    }));
  }, []);

  const updateField = (field: keyof QuoteData, value: string) => {
    setQuoteData((prev) => ({ ...prev, [field]: value }));
  };

  const updateLineItem = (id: string, field: keyof LineItem, value: string | number) => {
    setQuoteData((prev) => ({
      ...prev,
      lineItems: prev.lineItems.map((item) =>
        item.id === id ? { ...item, [field]: value } : item
      ),
    }));
  };

  const addLineItem = () => {
    setQuoteData((prev) => ({
      ...prev,
      lineItems: [...prev.lineItems, emptyLineItem()],
    }));
  };

  const removeLineItem = (id: string) => {
    if (quoteData.lineItems.length === 1) return;
    setQuoteData((prev) => ({
      ...prev,
      lineItems: prev.lineItems.filter((item) => item.id !== id),
    }));
  };

  const calculateSubtotal = () => {
    return quoteData.lineItems.reduce(
      (sum, item) => sum + item.quantity * item.unitPrice,
      0
    );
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

  const subtotal = calculateSubtotal();
  const vat = subtotal * 0.2;
  const total = subtotal + vat;

  return (
    <div className="max-w-4xl mx-auto p-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">TFP Quote Generator</h1>
        <p className="text-gray-600 mt-1">The Furniture Practice</p>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
        <div className="flex justify-between items-start mb-4">
          <h2 className="text-lg font-semibold text-gray-900">Quote Details</h2>
          <div className="text-right">
            <span className="text-xs text-gray-500 uppercase tracking-wide">Reference</span>
            <p className="text-lg font-mono font-semibold text-blue-600">{quoteData.referenceNumber || '...'}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="clientName" className="block text-sm font-medium text-gray-700 mb-1">
              Client Name
            </label>
            <input
              type="text"
              id="clientName"
              value={quoteData.clientName}
              onChange={(e) => updateField('clientName', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Enter client name"
            />
          </div>

          <div>
            <label htmlFor="projectName" className="block text-sm font-medium text-gray-700 mb-1">
              Project Name
            </label>
            <input
              type="text"
              id="projectName"
              value={quoteData.projectName}
              onChange={(e) => updateField('projectName', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Enter project name"
            />
          </div>

          <div>
            <label htmlFor="quoteDate" className="block text-sm font-medium text-gray-700 mb-1">
              Quote Date
            </label>
            <input
              type="date"
              id="quoteDate"
              value={quoteData.quoteDate}
              onChange={(e) => updateField('quoteDate', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-semibold text-gray-900">Line Items</h2>
          <button
            type="button"
            onClick={addLineItem}
            className="px-4 py-2 text-sm font-medium text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-md transition-colors"
          >
            + Add Item
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-3 px-2 text-sm font-medium text-gray-700">Product Name</th>
                <th className="text-right py-3 px-2 text-sm font-medium text-gray-700 w-24">Quantity</th>
                <th className="text-right py-3 px-2 text-sm font-medium text-gray-700 w-32">Unit Price (£)</th>
                <th className="text-right py-3 px-2 text-sm font-medium text-gray-700 w-32">Total</th>
                <th className="w-12"></th>
              </tr>
            </thead>
            <tbody>
              {quoteData.lineItems.map((item) => (
                <tr key={item.id} className="border-b border-gray-100">
                  <td className="py-2 px-2">
                    <input
                      type="text"
                      value={item.productName}
                      onChange={(e) => updateLineItem(item.id, 'productName', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="Product name"
                    />
                  </td>
                  <td className="py-2 px-2">
                    <input
                      type="number"
                      min="1"
                      value={item.quantity}
                      onChange={(e) => updateLineItem(item.id, 'quantity', parseInt(e.target.value) || 0)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md text-right focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </td>
                  <td className="py-2 px-2">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={item.unitPrice}
                      onChange={(e) => updateLineItem(item.id, 'unitPrice', parseFloat(e.target.value) || 0)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md text-right focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </td>
                  <td className="py-2 px-2 text-right font-medium text-gray-900">
                    £{(item.quantity * item.unitPrice).toFixed(2)}
                  </td>
                  <td className="py-2 px-2">
                    <button
                      type="button"
                      onClick={() => removeLineItem(item.id)}
                      disabled={quoteData.lineItems.length === 1}
                      className="p-2 text-gray-400 hover:text-red-500 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                      title="Remove item"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end mt-4 pt-4 border-t border-gray-200">
          <div className="w-64 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Subtotal:</span>
              <span className="font-medium">£{subtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">VAT (20%):</span>
              <span className="font-medium">£{vat.toFixed(2)}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-gray-200">
              <span className="text-gray-900 font-semibold">Total:</span>
              <span className="text-xl font-bold text-gray-900">£{total.toFixed(2)}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={generatePDF}
          disabled={isGenerating}
          className="px-6 py-3 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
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
    </div>
  );
}
