'use client';

import { useState, useEffect, useRef } from 'react';
import { pdf } from '@react-pdf/renderer';
import { QuoteData, LineItem } from '@/types/quote';
import { QuotePDF } from './pdf/QuotePDF';
import Image from 'next/image';

const generateId = () => Math.random().toString(36).substring(2, 9);

const emptyLineItem = (): LineItem => ({
  id: generateId(),
  productName: '',
  quantity: 1,
  unitPrice: 0,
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

// Image upload button component
function ImageUploadButton({
  itemId,
  currentImage,
  onImageChange
}: {
  itemId: string;
  currentImage?: string;
  onImageChange: (id: string, image: string | undefined) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      alert('Please select an image file (PNG or JPG)');
      return;
    }

    // Convert to base64
    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target?.result as string;
      onImageChange(itemId, base64);
    };
    reader.readAsDataURL(file);

    // Reset input so same file can be selected again
    e.target.value = '';
  };

  const handleRemoveImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    onImageChange(itemId, undefined);
  };

  return (
    <div className="flex items-center gap-2">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/jpg"
        onChange={handleFileChange}
        className="hidden"
      />

      {currentImage ? (
        <div className="relative group">
          <div
            className="w-10 h-10 rounded border border-gray-200 overflow-hidden cursor-pointer"
            onClick={() => fileInputRef.current?.click()}
          >
            <Image
              src={currentImage}
              alt="Product"
              width={40}
              height={40}
              className="w-full h-full object-cover"
            />
          </div>
          <button
            type="button"
            onClick={handleRemoveImage}
            className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white rounded-full text-xs opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
            title="Remove image"
          >
            ×
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="w-10 h-10 rounded border border-dashed border-gray-300 flex items-center justify-center text-gray-400 hover:border-gray-400 hover:text-gray-500 transition-colors"
          title="Add product image"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        </button>
      )}
    </div>
  );
}

export function QuoteForm() {
  const [quoteData, setQuoteData] = useState<QuoteData>({
    referenceNumber: '',
    clientName: '',
    projectName: '',
    quoteDate: new Date().toISOString().split('T')[0],
    lineItems: [emptyLineItem()],
  });
  const [isGenerating, setIsGenerating] = useState(false);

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

  const updateLineItemImage = (id: string, image: string | undefined) => {
    setQuoteData((prev) => ({
      ...prev,
      lineItems: prev.lineItems.map((item) =>
        item.id === id ? { ...item, image } : item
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
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold" style={{ color: '#100c08' }}>
          Quote Generator
        </h1>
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

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="clientName" className="block text-sm font-medium mb-1" style={{ color: '#263c56' }}>
              Client Name
            </label>
            <input
              type="text"
              id="clientName"
              value={quoteData.clientName}
              onChange={(e) => updateField('clientName', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md transition-colors"
              style={{ outline: 'none' }}
              onFocus={(e) => {
                e.target.style.borderColor = '#285742';
                e.target.style.boxShadow = '0 0 0 2px rgba(40, 87, 66, 0.1)';
              }}
              onBlur={(e) => {
                e.target.style.borderColor = '#d1d5db';
                e.target.style.boxShadow = 'none';
              }}
              placeholder="Enter client name"
            />
          </div>

          <div>
            <label htmlFor="projectName" className="block text-sm font-medium mb-1" style={{ color: '#263c56' }}>
              Project Name
            </label>
            <input
              type="text"
              id="projectName"
              value={quoteData.projectName}
              onChange={(e) => updateField('projectName', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md transition-colors"
              onFocus={(e) => {
                e.target.style.borderColor = '#285742';
                e.target.style.boxShadow = '0 0 0 2px rgba(40, 87, 66, 0.1)';
              }}
              onBlur={(e) => {
                e.target.style.borderColor = '#d1d5db';
                e.target.style.boxShadow = 'none';
              }}
              placeholder="Enter project name"
            />
          </div>

          <div>
            <label htmlFor="quoteDate" className="block text-sm font-medium mb-1" style={{ color: '#263c56' }}>
              Quote Date
            </label>
            <input
              type="date"
              id="quoteDate"
              value={quoteData.quoteDate}
              onChange={(e) => updateField('quoteDate', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md transition-colors"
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
      </div>

      {/* Line Items Card */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-semibold" style={{ color: '#100c08' }}>
            Line Items
          </h2>
          <button
            type="button"
            onClick={addLineItem}
            className="px-4 py-2 text-sm font-medium rounded-md transition-colors"
            style={{ color: '#285742', backgroundColor: 'transparent' }}
            onMouseOver={(e) => {
              e.currentTarget.style.backgroundColor = 'rgba(40, 87, 66, 0.1)';
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent';
            }}
          >
            + Add Item
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr style={{ borderBottom: '2px solid #285742' }}>
                <th className="text-left py-3 px-2 text-sm font-medium w-14" style={{ color: '#263c56' }}>
                  Image
                </th>
                <th className="text-left py-3 px-2 text-sm font-medium" style={{ color: '#263c56' }}>
                  Product Name
                </th>
                <th className="text-right py-3 px-2 text-sm font-medium w-24" style={{ color: '#263c56' }}>
                  Qty
                </th>
                <th className="text-right py-3 px-2 text-sm font-medium w-28" style={{ color: '#263c56' }}>
                  Unit Price
                </th>
                <th className="text-right py-3 px-2 text-sm font-medium w-28" style={{ color: '#263c56' }}>
                  Total
                </th>
                <th className="w-10"></th>
              </tr>
            </thead>
            <tbody>
              {quoteData.lineItems.map((item) => (
                <tr key={item.id} className="border-b border-gray-100">
                  <td className="py-2 px-2">
                    <ImageUploadButton
                      itemId={item.id}
                      currentImage={item.image}
                      onImageChange={updateLineItemImage}
                    />
                  </td>
                  <td className="py-2 px-2">
                    <input
                      type="text"
                      value={item.productName}
                      onChange={(e) => updateLineItem(item.id, 'productName', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md transition-colors"
                      onFocus={(e) => {
                        e.target.style.borderColor = '#285742';
                        e.target.style.boxShadow = '0 0 0 2px rgba(40, 87, 66, 0.1)';
                      }}
                      onBlur={(e) => {
                        e.target.style.borderColor = '#d1d5db';
                        e.target.style.boxShadow = 'none';
                      }}
                      placeholder="Product name"
                    />
                  </td>
                  <td className="py-2 px-2">
                    <input
                      type="number"
                      min="1"
                      value={item.quantity}
                      onChange={(e) => updateLineItem(item.id, 'quantity', parseInt(e.target.value) || 0)}
                      className="w-full px-2 py-2 border border-gray-300 rounded-md text-right transition-colors"
                      onFocus={(e) => {
                        e.target.style.borderColor = '#285742';
                        e.target.style.boxShadow = '0 0 0 2px rgba(40, 87, 66, 0.1)';
                      }}
                      onBlur={(e) => {
                        e.target.style.borderColor = '#d1d5db';
                        e.target.style.boxShadow = 'none';
                      }}
                    />
                  </td>
                  <td className="py-2 px-2">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={item.unitPrice}
                      onChange={(e) => updateLineItem(item.id, 'unitPrice', parseFloat(e.target.value) || 0)}
                      className="w-full px-2 py-2 border border-gray-300 rounded-md text-right transition-colors"
                      onFocus={(e) => {
                        e.target.style.borderColor = '#285742';
                        e.target.style.boxShadow = '0 0 0 2px rgba(40, 87, 66, 0.1)';
                      }}
                      onBlur={(e) => {
                        e.target.style.borderColor = '#d1d5db';
                        e.target.style.boxShadow = 'none';
                      }}
                    />
                  </td>
                  <td className="py-2 px-2 text-right font-medium" style={{ color: '#100c08' }}>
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

        {/* Totals */}
        <div className="flex justify-end mt-4 pt-4 border-t border-gray-200">
          <div className="w-64 space-y-2">
            <div className="flex justify-between text-sm">
              <span style={{ color: '#6b7280' }}>Subtotal:</span>
              <span className="font-medium" style={{ color: '#100c08' }}>£{subtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span style={{ color: '#6b7280' }}>VAT (20%):</span>
              <span className="font-medium" style={{ color: '#100c08' }}>£{vat.toFixed(2)}</span>
            </div>
            <div
              className="flex justify-between pt-2 mt-2 rounded px-2 py-2"
              style={{ backgroundColor: '#e4e4ce' }}
            >
              <span className="font-semibold" style={{ color: '#263c56' }}>Total:</span>
              <span className="text-xl font-bold" style={{ color: '#285742' }}>£{total.toFixed(2)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Generate Button */}
      <div className="flex justify-end">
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
    </div>
  );
}
