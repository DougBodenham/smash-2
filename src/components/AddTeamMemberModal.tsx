'use client';

import { useState } from 'react';
import type { TeamMember, RoleDayRate } from '@/types/database';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (memberId: string) => void;
  onCreate: (name: string, role: string, dayRate: number) => Promise<TeamMember | null>;
  availableMembers: TeamMember[];
  roles: RoleDayRate[];
}

export function AddTeamMemberModal({
  isOpen,
  onClose,
  onAdd,
  onCreate,
  availableMembers,
  roles,
}: Props) {
  const [selectedId, setSelectedId] = useState('');
  const [showCreateNew, setShowCreateNew] = useState(false);
  const [newMember, setNewMember] = useState({ name: '', role: '', day_rate: 0 });
  const [creating, setCreating] = useState(false);

  const handleClose = () => {
    setSelectedId('');
    setShowCreateNew(false);
    setNewMember({ name: '', role: '', day_rate: 0 });
    onClose();
  };

  const handleAdd = () => {
    if (selectedId) {
      onAdd(selectedId);
      handleClose();
    }
  };

  const handleCreate = async () => {
    if (!newMember.name || !newMember.role) return;

    setCreating(true);
    const result = await onCreate(newMember.name, newMember.role, newMember.day_rate);
    setCreating(false);

    if (result) {
      handleClose();
    }
  };

  const handleRoleChange = (roleName: string) => {
    const role = roles.find(r => r.role_name === roleName);
    setNewMember({
      ...newMember,
      role: roleName,
      day_rate: role?.day_rate || 0,
    });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md mx-4">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h2 className="text-lg font-semibold text-gray-900">
            {showCreateNew ? 'Create New Team Member' : 'Add Team Member'}
          </h2>
          <button
            onClick={handleClose}
            className="p-1 text-gray-400 hover:text-gray-600 rounded"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-4">
          {!showCreateNew ? (
            <>
              {/* Select existing member */}
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select Team Member
                </label>
                {availableMembers.length > 0 ? (
                  <select
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    value={selectedId}
                    onChange={(e) => setSelectedId(e.target.value)}
                  >
                    <option value="">Choose a team member...</option>
                    {availableMembers.map(member => (
                      <option key={member.id} value={member.id}>
                        {member.name} ({member.role}) - £{member.default_day_rate}/day
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="text-sm text-gray-500 italic">
                    All team members are already added to this schedule.
                  </p>
                )}
              </div>

              <div className="relative my-6">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-gray-300"></div>
                </div>
                <div className="relative flex justify-center text-sm">
                  <span className="px-2 bg-white text-gray-500">or</span>
                </div>
              </div>

              <button
                onClick={() => setShowCreateNew(true)}
                className="w-full px-4 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 flex items-center justify-center gap-2"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
                </svg>
                Create New Team Member
              </button>
            </>
          ) : (
            <>
              {/* Create new member form */}
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Name
                  </label>
                  <input
                    type="text"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    value={newMember.name}
                    onChange={(e) => setNewMember({ ...newMember, name: e.target.value })}
                    placeholder="e.g., Sarah Mitchell"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Role
                  </label>
                  <select
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    value={newMember.role}
                    onChange={(e) => handleRoleChange(e.target.value)}
                  >
                    <option value="">Select role...</option>
                    {roles.map(role => (
                      <option key={role.id} value={role.role_name}>
                        {role.role_name} (£{role.day_rate}/day)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Day Rate (£)
                  </label>
                  <input
                    type="number"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    value={newMember.day_rate}
                    onChange={(e) => setNewMember({ ...newMember, day_rate: parseFloat(e.target.value) || 0 })}
                    min={0}
                    step={50}
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Override the standard rate for this team member if needed
                  </p>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 px-6 py-4 border-t bg-gray-50 rounded-b-lg">
          {showCreateNew ? (
            <>
              <button
                onClick={() => setShowCreateNew(false)}
                className="px-4 py-2 text-sm font-medium text-gray-700 hover:text-gray-900"
              >
                Back
              </button>
              <button
                onClick={handleCreate}
                disabled={!newMember.name || !newMember.role || creating}
                className="px-4 py-2 text-sm font-medium text-white bg-[#285742] hover:bg-[#1e4332] rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {creating ? 'Creating...' : 'Create & Add'}
              </button>
            </>
          ) : (
            <>
              <button
                onClick={handleClose}
                className="px-4 py-2 text-sm font-medium text-gray-700 hover:text-gray-900"
              >
                Cancel
              </button>
              <button
                onClick={handleAdd}
                disabled={!selectedId}
                className="px-4 py-2 text-sm font-medium text-white bg-[#285742] hover:bg-[#1e4332] rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Add to Schedule
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
