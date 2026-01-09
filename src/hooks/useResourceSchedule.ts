'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { TFP_PHASES, type TFPPhase } from '@/config/tfpPhases';
import type { TeamMember, RoleDayRate, ResourceSchedule, ResourceAllocation } from '@/types/database';

interface ProgrammeStageData {
  id: string;
  name: string;
  start_date: string | null;
  end_date: string | null;
  duration: number | null;
}

export function useResourceSchedule(projectId: string) {
  const [schedule, setSchedule] = useState<ResourceSchedule | null>(null);
  const [allocations, setAllocations] = useState<ResourceAllocation[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [allTeamMembers, setAllTeamMembers] = useState<TeamMember[]>([]);
  const [programmeStages, setProgrammeStages] = useState<ProgrammeStageData[]>([]);
  const [roles, setRoles] = useState<RoleDayRate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const db = supabase as any;

  const loadData = useCallback(async () => {
    if (!projectId) return;

    setLoading(true);
    setError(null);

    try {
      // Get or create resource schedule
      let { data: scheduleData, error: scheduleError } = await db
        .from('resource_schedules')
        .select('*')
        .eq('project_id', projectId)
        .single();

      if (scheduleError && scheduleError.code === 'PGRST116') {
        // No schedule exists, create one
        console.log('[useResourceSchedule] Creating new schedule for project:', projectId);
        const { data: newSchedule, error: createError } = await db
          .from('resource_schedules')
          .insert({ project_id: projectId, name: 'Resource Schedule' })
          .select()
          .single();

        if (createError) throw createError;
        scheduleData = newSchedule;
      } else if (scheduleError) {
        throw scheduleError;
      }

      console.log('[useResourceSchedule] Schedule:', scheduleData);

      // Get all active team members (for the dropdown)
      const { data: allMembersData, error: membersError } = await db
        .from('team_members')
        .select('*')
        .eq('is_active', true)
        .order('sort_order');

      if (membersError) throw membersError;

      // Get allocations for this schedule
      const { data: allocationsData, error: allocationsError } = await db
        .from('resource_allocations')
        .select('*')
        .eq('resource_schedule_id', scheduleData?.id);

      if (allocationsError) throw allocationsError;

      console.log('[useResourceSchedule] Allocations:', allocationsData?.length || 0, 'records');

      // Get unique team member IDs from allocations
      const memberIdsWithAllocations = new Set(
        (allocationsData || []).map((a: ResourceAllocation) => a.team_member_id)
      );

      // Filter to only show team members who have allocations
      const activeMembers = (allMembersData || []).filter(
        (m: TeamMember) => memberIdsWithAllocations.has(m.id)
      );

      console.log('[useResourceSchedule] Team members with allocations:', activeMembers.length);

      // Get programme stages for date ranges
      const { data: stagesData } = await db
        .from('programme_stages')
        .select('*')
        .eq('project_id', projectId)
        .order('sort_order');

      // Get role day rates
      const { data: rolesData } = await db
        .from('role_day_rates')
        .select('*')
        .order('day_rate', { ascending: false });

      setSchedule(scheduleData);
      setAllTeamMembers(allMembersData || []);
      setTeamMembers(activeMembers);
      setAllocations(allocationsData || []);
      setProgrammeStages(stagesData || []);
      setRoles(rolesData || []);
    } catch (err) {
      console.error('[useResourceSchedule] Error loading data:', err);
      setError(err instanceof Error ? err.message : 'Failed to load resource schedule');
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Get allocation for a specific team member and phase
  const getAllocation = useCallback((teamMemberId: string, phase: string): number => {
    const allocation = allocations.find(
      a => a.team_member_id === teamMemberId && a.phase === phase
    );
    return allocation?.days || 0;
  }, [allocations]);

  // Get day rate for team member (override or default)
  const getDayRate = useCallback((teamMemberId: string, phase: string): number => {
    const allocation = allocations.find(
      a => a.team_member_id === teamMemberId && a.phase === phase
    );
    if (allocation?.day_rate) return allocation.day_rate;

    const member = teamMembers.find(m => m.id === teamMemberId);
    return member?.default_day_rate || 0;
  }, [allocations, teamMembers]);

  // Update allocation
  const updateAllocation = useCallback(async (
    teamMemberId: string,
    phase: string,
    days: number
  ) => {
    if (!schedule) {
      console.error('[useResourceSchedule] No schedule loaded');
      return;
    }

    console.log('[useResourceSchedule] Saving allocation:', {
      resource_schedule_id: schedule.id,
      team_member_id: teamMemberId,
      phase,
      days,
    });

    try {
      const { data, error } = await db
        .from('resource_allocations')
        .upsert(
          {
            resource_schedule_id: schedule.id,
            team_member_id: teamMemberId,
            phase,
            days,
          },
          {
            onConflict: 'resource_schedule_id,team_member_id,phase',
          }
        )
        .select()
        .single();

      if (error) {
        console.error('[useResourceSchedule] Error saving allocation:', error);
        return;
      }

      console.log('[useResourceSchedule] Saved allocation:', data);

      if (data) {
        setAllocations(prev => {
          const existingIdx = prev.findIndex(
            a => a.team_member_id === teamMemberId && a.phase === phase
          );
          if (existingIdx >= 0) {
            const updated = [...prev];
            updated[existingIdx] = data;
            return updated;
          }
          return [...prev, data];
        });
      }
    } catch (err) {
      console.error('[useResourceSchedule] Error updating allocation:', err);
    }
  }, [schedule]);

  // Add team member to schedule (creates initial allocation so they persist)
  const addTeamMember = useCallback(async (memberId: string) => {
    if (!schedule) {
      console.error('[useResourceSchedule] No schedule loaded');
      return;
    }

    // Check if already in list
    if (teamMembers.find(m => m.id === memberId)) {
      console.log('[useResourceSchedule] Team member already added');
      return;
    }

    console.log('[useResourceSchedule] Adding team member:', memberId);

    // Get the team member data
    const { data: memberData, error: memberError } = await db
      .from('team_members')
      .select('*')
      .eq('id', memberId)
      .single();

    if (memberError || !memberData) {
      console.error('[useResourceSchedule] Error fetching team member:', memberError);
      return;
    }

    // Create a placeholder allocation for the first phase so they appear in the schedule
    const { data: allocData, error: allocError } = await db
      .from('resource_allocations')
      .insert({
        resource_schedule_id: schedule.id,
        team_member_id: memberId,
        phase: 'discovery', // First phase
        days: 0,
      })
      .select()
      .single();

    if (allocError) {
      console.error('[useResourceSchedule] Error creating initial allocation:', allocError);
      return;
    }

    console.log('[useResourceSchedule] Created initial allocation:', allocData);

    // Add to local state
    setTeamMembers(prev => [...prev, memberData]);
    if (allocData) {
      setAllocations(prev => [...prev, allocData]);
    }
  }, [schedule, teamMembers]);

  // Remove team member from schedule
  const removeTeamMember = useCallback(async (memberId: string) => {
    if (!schedule) return;

    console.log('[useResourceSchedule] Removing team member:', memberId);

    // Delete all allocations for this member
    const { error } = await db
      .from('resource_allocations')
      .delete()
      .eq('resource_schedule_id', schedule.id)
      .eq('team_member_id', memberId);

    if (error) {
      console.error('[useResourceSchedule] Error removing allocations:', error);
      return;
    }

    setTeamMembers(prev => prev.filter(m => m.id !== memberId));
    setAllocations(prev => prev.filter(a => a.team_member_id !== memberId));
  }, [schedule]);

  // Create new team member and add to schedule
  const createTeamMember = useCallback(async (
    name: string,
    role: string,
    dayRate: number
  ): Promise<TeamMember | null> => {
    if (!schedule) {
      console.error('[useResourceSchedule] No schedule loaded');
      return null;
    }

    try {
      console.log('[useResourceSchedule] Creating team member:', { name, role, dayRate });

      const { data, error } = await db
        .from('team_members')
        .insert({
          name,
          role,
          default_day_rate: dayRate,
          is_active: true,
        })
        .select()
        .single();

      if (error) throw error;

      if (data) {
        console.log('[useResourceSchedule] Created team member:', data);

        // Add to all team members list
        setAllTeamMembers(prev => [...prev, data]);

        // Create initial allocation
        const { data: allocData, error: allocError } = await db
          .from('resource_allocations')
          .insert({
            resource_schedule_id: schedule.id,
            team_member_id: data.id,
            phase: 'discovery',
            days: 0,
          })
          .select()
          .single();

        if (allocError) {
          console.error('[useResourceSchedule] Error creating initial allocation:', allocError);
        } else if (allocData) {
          setAllocations(prev => [...prev, allocData]);
        }

        // Add to displayed team members
        setTeamMembers(prev => [...prev, data]);
        return data;
      }
      return null;
    } catch (err) {
      console.error('[useResourceSchedule] Error creating team member:', err);
      return null;
    }
  }, [schedule]);

  // Calculate totals
  const totals = useMemo(() => {
    const byPhase: Record<string, { days: number; cost: number }> = {};
    const byMember: Record<string, { days: number; cost: number }> = {};
    let totalDays = 0;
    let totalCost = 0;

    // Initialize phase totals
    for (const phase of TFP_PHASES) {
      byPhase[phase.id] = { days: 0, cost: 0 };
    }

    // Calculate per member and per phase
    for (const member of teamMembers) {
      byMember[member.id] = { days: 0, cost: 0 };

      for (const phase of TFP_PHASES) {
        const days = getAllocation(member.id, phase.id);
        const rate = getDayRate(member.id, phase.id);
        const cost = days * rate;

        byPhase[phase.id].days += days;
        byPhase[phase.id].cost += cost;
        byMember[member.id].days += days;
        byMember[member.id].cost += cost;
        totalDays += days;
        totalCost += cost;
      }
    }

    return { byPhase, byMember, totalDays, totalCost };
  }, [allocations, teamMembers, getAllocation, getDayRate]);

  // Get phase weeks from programme stages
  const getPhaseWeeks = useCallback((phaseId: TFPPhase): number => {
    // Map TFP phases to programme stage names
    const phaseToStageMap: Record<TFPPhase, string[]> = {
      discovery: ['discovery', 'project discovery'],
      engagement: ['engagement', 'business engagement'],
      design: ['design', 'specification', 'technical design'],
      procurement: ['procurement', 'delivery', 'installation'],
      delivery: ['procurement', 'delivery', 'installation'],
      completion: ['completion', 'project completion'],
    };

    const keywords = phaseToStageMap[phaseId] || [];
    const stage = programmeStages.find(s =>
      keywords.some(kw => s.name.toLowerCase().includes(kw))
    );

    if (!stage || !stage.start_date || !stage.end_date) return 0;

    const start = new Date(stage.start_date);
    const end = new Date(stage.end_date);
    const diffTime = Math.abs(end.getTime() - start.getTime());
    const diffWeeks = Math.ceil(diffTime / (1000 * 60 * 60 * 24 * 7));
    return diffWeeks;
  }, [programmeStages]);

  // Get available team members (not yet added to schedule)
  const availableTeamMembers = useMemo(() => {
    const addedIds = new Set(teamMembers.map(m => m.id));
    return allTeamMembers.filter(m => !addedIds.has(m.id));
  }, [allTeamMembers, teamMembers]);

  return {
    schedule,
    allocations,
    teamMembers,
    allTeamMembers,
    availableTeamMembers,
    programmeStages,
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
    refresh: loadData,
  };
}
