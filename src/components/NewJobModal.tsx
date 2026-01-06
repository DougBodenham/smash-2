'use client';

import { useState, useEffect, useRef } from 'react';
import { Job } from '@/types/project';

interface NewJobModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
  existingJobs: Job[];
  onJobCreated?: (job: Job) => void;
}

// Generate next job number suggestion based on existing jobs
const suggestNextJobNumber = (existingJobs: Job[]): string => {
  if (existingJobs.length === 0) {
    return '1001-';
  }

  // Find the highest job number prefix
  const prefixes = existingJobs.map((j) => {
    const match = j.jobNumber.match(/^(\d+)/);
    return match ? parseInt(match[1], 10) : 0;
  });
  const maxPrefix = Math.max(...prefixes);

  // Get suffix from first job if it exists
  const firstJob = existingJobs[0];
  const suffixMatch = firstJob?.jobNumber.match(/-([A-Z0-9]+)$/);
  const suffix = suffixMatch ? suffixMatch[1] : '';

  return `${maxPrefix + 1}-${suffix}`;
};

export function NewJobModal({ isOpen, onClose, projectId, existingJobs, onJobCreated }: NewJobModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form state
  const [jobNumber, setJobNumber] = useState('');
  const [jobName, setJobName] = useState('');
  const [orderCloseDate, setOrderCloseDate] = useState('');
  const [deliveryDate, setDeliveryDate] = useState('');

  // Set suggested job number when modal opens
  useEffect(() => {
    if (isOpen) {
      setJobNumber(suggestNextJobNumber(existingJobs));
    }
  }, [isOpen, existingJobs]);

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
    if (!jobNumber.trim() || !jobName.trim()) return;

    setIsSubmitting(true);

    // Create new job object
    const newJob: Job = {
      id: `job-${Date.now()}`,
      jobNumber: jobNumber.trim(),
      jobName: jobName.trim(),
      value: 0,
      marginPercent: 30, // Default margin
      projectId,
      orderCloseDate: orderCloseDate || undefined,
      deliveryDate: deliveryDate || undefined,
    };

    // TODO: Save to database
    console.log('Creating job:', newJob);

    // Simulate API delay
    await new Promise((resolve) => setTimeout(resolve, 300));

    setIsSubmitting(false);

    if (onJobCreated) {
      onJobCreated(newJob);
    }

    resetForm();
    onClose();
  };

  const resetForm = () => {
    setJobNumber('');
    setJobName('');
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
        className="relative bg-white rounded-xl shadow-2xl w-full max-w-md mx-4 overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold" style={{ color: '#100c08' }}>
              Add New Job
            </h2>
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
          <div className="px-6 py-5 space-y-4">
            {/* Job Number */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Job Number <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={jobNumber}
                onChange={(e) => setJobNumber(e.target.value)}
                placeholder="e.g., 1001-GS1"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500 font-mono"
                required
              />
              <p className="mt-1 text-xs text-gray-500">
                Suggested based on existing jobs in this project
              </p>
            </div>

            {/* Job Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Job Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={jobName}
                onChange={(e) => setJobName(e.target.value)}
                placeholder="e.g., Executive Floor Furniture"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500"
                required
              />
            </div>

            {/* Order Close Date */}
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

            {/* Client Delivery Date */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Client Delivery Date
              </label>
              <input
                type="date"
                value={deliveryDate}
                onChange={(e) => setDeliveryDate(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500"
              />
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
              disabled={isSubmitting || !jobNumber.trim() || !jobName.trim()}
              className="px-4 py-2 text-sm font-medium text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ backgroundColor: '#285742' }}
              onMouseOver={(e) => !isSubmitting && (e.currentTarget.style.backgroundColor = '#1e4433')}
              onMouseOut={(e) => (e.currentTarget.style.backgroundColor = '#285742')}
            >
              {isSubmitting ? 'Adding...' : 'Add Job'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
