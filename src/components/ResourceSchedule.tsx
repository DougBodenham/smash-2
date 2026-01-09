'use client';

import { useState } from 'react';
import { useResourceSchedule } from '@/hooks/useResourceSchedule';
import { TFP_PHASES } from '@/config/tfpPhases';
import { TFPLoader } from '@/components/TFPLoader';
import { AddTeamMemberModal } from '@/components/AddTeamMemberModal';

interface Props {
  projectId: string;
}

export function ResourceSchedule({ projectId }: Props) {
  const {
    schedule,
    teamMembers,
    availableTeamMembers,
    roles,
    loading,
    error,
    getAllocation,
    getDayRate,
    updateAllocation,
    addTeamMember,
    removeTeamMember,
    createTeamMember,
    totals,
    getPhaseWeeks,
  } = useResourceSchedule(projectId);

  const [showAddMember, setShowAddMember] = useState(false);
  const [editingCell, setEditingCell] = useState<{ memberId: string; phase: string } | null>(null);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <TFPLoader size="lg" message="Loading resource schedule..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700">
          {error}
        </div>
      </div>
    );
  }

  const formatCurrency = (amount: number) =>
    `£${amount.toLocaleString('en-GB', { minimumFractionDigits: 0 })}`;

  const handleCellClick = (memberId: string, phase: string) => {
    setEditingCell({ memberId, phase });
  };

  const handleCellBlur = () => {
    setEditingCell(null);
  };

  const handleDaysChange = (memberId: string, phase: string, value: string) => {
    const days = parseFloat(value) || 0;
    updateAllocation(memberId, phase, days);
  };

  return (
    <div className="p-6">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Resource Schedule</h2>
          <p className="text-sm text-gray-500 mt-1">
            Linked to project programme phases
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowAddMember(true)}
            className="px-4 py-2 text-sm font-medium bg-[#285742] text-white rounded-lg hover:bg-[#1e4332] flex items-center gap-2"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path d="M8 9a3 3 0 100-6 3 3 0 000 6zM8 11a6 6 0 016 6H2a6 6 0 016-6zM16 7a1 1 0 10-2 0v1h-1a1 1 0 100 2h1v1a1 1 0 102 0v-1h1a1 1 0 100-2h-1V7z" />
            </svg>
            Add Team Member
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-lg shadow-sm border p-4">
          <div className="text-sm text-gray-500">Total Days</div>
          <div className="text-2xl font-bold text-gray-900">{totals.totalDays}</div>
        </div>
        <div className="bg-white rounded-lg shadow-sm border p-4">
          <div className="text-sm text-gray-500">Total Resource Cost</div>
          <div className="text-2xl font-bold text-gray-900">{formatCurrency(totals.totalCost)}</div>
        </div>
        <div className="bg-white rounded-lg shadow-sm border p-4">
          <div className="text-sm text-gray-500">Team Members</div>
          <div className="text-2xl font-bold text-gray-900">{teamMembers.length}</div>
        </div>
        <div className="bg-white rounded-lg shadow-sm border p-4">
          <div className="text-sm text-gray-500">Avg Day Rate</div>
          <div className="text-2xl font-bold text-gray-900">
            {totals.totalDays > 0
              ? formatCurrency(Math.round(totals.totalCost / totals.totalDays))
              : '£0'}
          </div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="overflow-x-auto bg-white rounded-lg shadow-sm border">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="bg-gray-50 border-b">
              <th className="px-3 py-3 text-left font-semibold text-gray-700 w-48 sticky left-0 bg-gray-50 z-10">
                Team Member
              </th>
              <th className="px-3 py-3 text-left font-semibold text-gray-700 w-32">
                Role
              </th>
              <th className="px-3 py-3 text-right font-semibold text-gray-700 w-24">
                Day Rate
              </th>
              {TFP_PHASES.map(phase => {
                const weeks = getPhaseWeeks(phase.id);
                return (
                  <th key={phase.id} className="px-3 py-3 text-center font-semibold text-gray-700 min-w-28">
                    <div className="text-xs">{phase.name}</div>
                    {weeks > 0 && (
                      <div className="text-xs font-normal text-gray-400 mt-0.5">
                        {weeks} wks
                      </div>
                    )}
                  </th>
                );
              })}
              <th className="px-3 py-3 text-right font-semibold text-gray-700 w-20 bg-blue-50">
                Total Days
              </th>
              <th className="px-3 py-3 text-right font-semibold text-gray-700 w-28 bg-blue-50">
                Total Cost
              </th>
              <th className="px-3 py-3 w-10"></th>
            </tr>
          </thead>
          <tbody>
            {teamMembers.map((member, idx) => (
              <tr
                key={member.id}
                className={`border-b ${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'} hover:bg-gray-100/50`}
              >
                <td className="px-3 py-2 font-medium text-gray-900 sticky left-0 bg-inherit z-10">
                  {member.name}
                </td>
                <td className="px-3 py-2 text-gray-600">{member.role}</td>
                <td className="px-3 py-2 text-right text-gray-600">
                  {formatCurrency(member.default_day_rate)}
                </td>
                {TFP_PHASES.map(phase => {
                  const isEditing =
                    editingCell?.memberId === member.id &&
                    editingCell?.phase === phase.id;
                  const days = getAllocation(member.id, phase.id);

                  return (
                    <td key={phase.id} className="px-1 py-1">
                      {isEditing ? (
                        <input
                          type="number"
                          autoFocus
                          className="w-full text-center border border-blue-400 rounded px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                          defaultValue={days || ''}
                          onBlur={(e) => {
                            handleDaysChange(member.id, phase.id, e.target.value);
                            handleCellBlur();
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              handleDaysChange(member.id, phase.id, (e.target as HTMLInputElement).value);
                              handleCellBlur();
                            }
                            if (e.key === 'Escape') {
                              handleCellBlur();
                            }
                          }}
                          min={0}
                          step={0.5}
                        />
                      ) : (
                        <button
                          onClick={() => handleCellClick(member.id, phase.id)}
                          className="w-full text-center px-2 py-1 rounded hover:bg-blue-50 text-gray-700 min-h-[32px]"
                        >
                          {days || '-'}
                        </button>
                      )}
                    </td>
                  );
                })}
                <td className="px-3 py-2 text-right font-semibold bg-blue-50 text-gray-900">
                  {totals.byMember[member.id]?.days || 0}
                </td>
                <td className="px-3 py-2 text-right font-semibold bg-blue-50 text-gray-900">
                  {formatCurrency(totals.byMember[member.id]?.cost || 0)}
                </td>
                <td className="px-2 py-2">
                  <button
                    onClick={() => removeTeamMember(member.id)}
                    className="p-1 text-gray-400 hover:text-red-500 rounded"
                    title="Remove from schedule"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                    </svg>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            {/* Phase totals row (days) */}
            <tr className="bg-gray-100 border-t-2 border-gray-300">
              <td colSpan={3} className="px-3 py-2 text-right font-semibold text-gray-700">
                Phase Totals (Days)
              </td>
              {TFP_PHASES.map(phase => (
                <td key={phase.id} className="px-3 py-2 text-center font-semibold text-gray-900">
                  {totals.byPhase[phase.id]?.days || 0}
                </td>
              ))}
              <td className="px-3 py-2 text-right font-bold bg-blue-100 text-gray-900">
                {totals.totalDays}
              </td>
              <td className="px-3 py-2 text-right font-bold bg-blue-100 text-gray-900">
                {formatCurrency(totals.totalCost)}
              </td>
              <td></td>
            </tr>
            {/* Phase totals row (cost) */}
            <tr className="bg-gray-200">
              <td colSpan={3} className="px-3 py-2 text-right font-semibold text-gray-700">
                Phase Totals (Cost)
              </td>
              {TFP_PHASES.map(phase => (
                <td key={phase.id} className="px-3 py-2 text-center font-semibold text-gray-900">
                  {formatCurrency(totals.byPhase[phase.id]?.cost || 0)}
                </td>
              ))}
              <td colSpan={3}></td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Empty state */}
      {teamMembers.length === 0 && (
        <div className="text-center py-12 bg-white rounded-lg shadow-sm border mt-4">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-12 w-12 mx-auto text-gray-300 mb-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
            />
          </svg>
          <p className="text-gray-500 mb-4">
            No team members added yet.
          </p>
          <button
            onClick={() => setShowAddMember(true)}
            className="px-4 py-2 text-sm font-medium bg-[#285742] text-white rounded-lg hover:bg-[#1e4332]"
          >
            Add Team Member
          </button>
        </div>
      )}

      {/* Add Team Member Modal */}
      <AddTeamMemberModal
        isOpen={showAddMember}
        onClose={() => setShowAddMember(false)}
        onAdd={addTeamMember}
        onCreate={createTeamMember}
        availableMembers={availableTeamMembers}
        roles={roles}
      />
    </div>
  );
}
