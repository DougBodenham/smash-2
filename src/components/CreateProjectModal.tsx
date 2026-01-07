'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useClients, useSubsidiaries, useUsers, useCreateProject } from '@/hooks/useProjects';

interface CreateProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onProjectCreated?: (projectId: string) => void;
}

export function CreateProjectModal({ isOpen, onClose, onProjectCreated }: CreateProjectModalProps) {
  const router = useRouter();
  const modalRef = useRef<HTMLDivElement>(null);

  // Fetch reference data from Supabase
  const { clients, loading: clientsLoading } = useClients();
  const { subsidiaries, loading: subsidariesLoading } = useSubsidiaries();
  const { users, loading: usersLoading } = useUsers();
  const { createProject, loading: isSubmitting } = useCreateProject();

  // Form state
  const [clientId, setClientId] = useState('');
  const [clientSearch, setClientSearch] = useState('');
  const [showClientSuggestions, setShowClientSuggestions] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [subsidiaryId, setSubsidiaryId] = useState('');
  const [currency, setCurrency] = useState('GBP');
  const [consultantId, setConsultantId] = useState('');
  const [status, setStatus] = useState<'Pipeline' | 'Appointed' | 'Won'>('Pipeline');
  const [deliveryDate, setDeliveryDate] = useState('');

  // Set default subsidiary when loaded
  useEffect(() => {
    if (subsidiaries.length > 0 && !subsidiaryId) {
      const tfpLimited = subsidiaries.find(s => s.name === 'TFP Limited');
      if (tfpLimited) {
        setSubsidiaryId(tfpLimited.id);
        setCurrency(tfpLimited.currency);
      } else {
        setSubsidiaryId(subsidiaries[0].id);
        setCurrency(subsidiaries[0].currency);
      }
    }
  }, [subsidiaries, subsidiaryId]);

  // Update currency when subsidiary changes
  useEffect(() => {
    const sub = subsidiaries.find((s) => s.id === subsidiaryId);
    if (sub) {
      setCurrency(sub.currency);
    }
  }, [subsidiaryId, subsidiaries]);

  // Filter client suggestions based on search
  const clientSuggestions = useMemo(() => {
    if (clientSearch.length === 0) return [];
    return clients.filter((c) =>
      c.name.toLowerCase().includes(clientSearch.toLowerCase())
    ).slice(0, 10);
  }, [clientSearch, clients]);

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
    if (!clientId || !projectName.trim() || !subsidiaryId) return;

    const projectId = await createProject({
      clientId,
      name: projectName.trim(),
      subsidiaryId,
      sellingCurrency: currency,
      furnitureConsultantId: consultantId || undefined,
      status,
      clientDeliveryDate: deliveryDate || undefined,
    });

    if (projectId) {
      resetForm();
      onClose();

      if (onProjectCreated) {
        onProjectCreated(projectId);
      } else {
        // Navigate to the new project hub
        router.push(`/project/${projectId}`);
      }
    }
  };

  const resetForm = () => {
    setClientId('');
    setClientSearch('');
    setProjectName('');
    // Reset subsidiary to TFP Limited if available
    const tfpLimited = subsidiaries.find(s => s.name === 'TFP Limited');
    if (tfpLimited) {
      setSubsidiaryId(tfpLimited.id);
      setCurrency(tfpLimited.currency);
    }
    setConsultantId('');
    setStatus('Pipeline');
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
            <h2 className="text-xl font-semibold" style={{ color: '#100c08' }}>
              Create New Project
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
          <div className="px-6 py-5 space-y-4 max-h-[calc(100vh-200px)] overflow-y-auto">
            {/* Client Name */}
            <div className="relative">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Client <span className="text-red-500">*</span>
              </label>
              {clientsLoading ? (
                <div className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50 text-gray-500 text-sm">
                  Loading clients...
                </div>
              ) : (
                <>
                  <input
                    type="text"
                    value={clientSearch}
                    onChange={(e) => {
                      setClientSearch(e.target.value);
                      setClientId(''); // Clear selection when typing
                    }}
                    onFocus={() => setShowClientSuggestions(true)}
                    onBlur={() => setTimeout(() => setShowClientSuggestions(false), 200)}
                    placeholder="Search clients..."
                    className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500 ${
                      clientId ? 'border-green-500 bg-green-50' : 'border-gray-300'
                    }`}
                    required
                  />
                  {/* Suggestions dropdown */}
                  {showClientSuggestions && clientSuggestions.length > 0 && (
                    <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                      {clientSuggestions.map((client) => (
                        <button
                          key={client.id}
                          type="button"
                          onClick={() => {
                            setClientId(client.id);
                            setClientSearch(client.name);
                            setShowClientSuggestions(false);
                          }}
                          className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50 transition-colors"
                        >
                          {client.name}
                          {client.netsuite_id && (
                            <span className="ml-2 text-xs text-gray-400">{client.netsuite_id}</span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                  {clientSearch && !clientId && clientSuggestions.length === 0 && (
                    <p className="mt-1 text-xs text-amber-600">No matching clients found. Please select from existing clients.</p>
                  )}
                </>
              )}
            </div>

            {/* Project Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Project Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="e.g., London HQ Refresh"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500"
                required
              />
            </div>

            {/* Subsidiary and Currency Row */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Subsidiary <span className="text-red-500">*</span>
                </label>
                {subsidariesLoading ? (
                  <div className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50 text-gray-500 text-sm">
                    Loading...
                  </div>
                ) : (
                  <select
                    value={subsidiaryId}
                    onChange={(e) => setSubsidiaryId(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500 bg-white"
                    required
                  >
                    {subsidiaries.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {sub.name}
                      </option>
                    ))}
                  </select>
                )}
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

            {/* Furniture Consultant */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Furniture Consultant
              </label>
              {usersLoading ? (
                <div className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50 text-gray-500 text-sm">
                  Loading users...
                </div>
              ) : (
                <select
                  value={consultantId}
                  onChange={(e) => setConsultantId(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500 bg-white"
                >
                  <option value="">Select consultant...</option>
                  {users
                    .filter(u => u.role === 'FC' || !u.role) // Show FCs first, then others
                    .map((user) => (
                      <option key={user.id} value={user.id}>
                        {user.name} {user.initials && `(${user.initials})`} {user.role && `- ${user.role}`}
                      </option>
                    ))}
                </select>
              )}
            </div>

            {/* Status and Delivery Date Row */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'Pipeline' | 'Appointed' | 'Won')}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500 bg-white"
                >
                  <option value="Pipeline">Pipeline</option>
                  <option value="Appointed">Appointed</option>
                  <option value="Won">Won</option>
                </select>
              </div>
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
              disabled={isSubmitting || !clientId || !projectName.trim() || !subsidiaryId}
              className="px-4 py-2 text-sm font-medium text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ backgroundColor: '#285742' }}
              onMouseOver={(e) => !isSubmitting && (e.currentTarget.style.backgroundColor = '#1e4433')}
              onMouseOut={(e) => (e.currentTarget.style.backgroundColor = '#285742')}
            >
              {isSubmitting ? 'Creating...' : 'Create Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
