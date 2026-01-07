'use client';

import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import type { FloorPlan, FloorPlanDocumentType } from '@/types/database';

// Type-safe Supabase operations (working around inference issues)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

// ============================================
// TYPES
// ============================================

export interface FloorPlanWithUrl extends FloorPlan {
  signedUrl?: string;
}

export interface FloorPlansByJob {
  [jobId: string]: {
    [documentType: string]: FloorPlanWithUrl[];
  };
}

export interface UseFloorPlansResult {
  floorPlansByJob: FloorPlansByJob;
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

export interface UseFloorPlanResult {
  floorPlan: FloorPlanWithUrl | null;
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

export interface UseFloorPlanVersionsResult {
  versions: FloorPlanWithUrl[];
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

// ============================================
// HELPER FUNCTIONS
// ============================================

/**
 * Generate signed URLs for floor plans
 */
async function addSignedUrls(plans: FloorPlan[]): Promise<FloorPlanWithUrl[]> {
  const results: FloorPlanWithUrl[] = [];

  for (const plan of plans) {
    let signedUrl: string | undefined;

    if (plan.file_url) {
      try {
        const { data, error } = await db.storage
          .from('floor-plans')
          .createSignedUrl(plan.file_url, 3600); // 1 hour expiry

        if (!error && data) {
          signedUrl = data.signedUrl;
        }
      } catch (e) {
        console.error('Error generating signed URL:', e);
      }
    }

    results.push({ ...plan, signedUrl });
  }

  return results;
}

// ============================================
// HOOKS
// ============================================

/**
 * Fetch all floor plans for all jobs in a project
 * Groups by job_id and document_type
 */
export function useFloorPlans(projectId: string | null): UseFloorPlansResult {
  const [floorPlansByJob, setFloorPlansByJob] = useState<FloorPlansByJob>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchFloorPlans = useCallback(async () => {
    if (!projectId) {
      setFloorPlansByJob({});
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // First get all jobs for this project
      const { data: jobs, error: jobsError } = await db
        .from('jobs')
        .select('id')
        .eq('project_id', projectId);

      if (jobsError) {
        throw new Error(`Failed to fetch jobs: ${jobsError.message}`);
      }

      if (!jobs || jobs.length === 0) {
        setFloorPlansByJob({});
        setLoading(false);
        return;
      }

      const jobIds = (jobs as { id: string }[]).map((j) => j.id);

      // Fetch all floor plans for these jobs
      const { data: plans, error: plansError } = await db
        .from('floor_plans')
        .select('*')
        .in('job_id', jobIds)
        .order('version', { ascending: false });

      if (plansError) {
        throw new Error(`Failed to fetch floor plans: ${plansError.message}`);
      }

      // Add signed URLs
      const plansWithUrls = await addSignedUrls(plans || []);

      // Group by job_id and document_type
      const grouped: FloorPlansByJob = {};

      for (const plan of plansWithUrls) {
        if (!plan.job_id) continue;

        if (!grouped[plan.job_id]) {
          grouped[plan.job_id] = {};
        }

        if (!grouped[plan.job_id][plan.document_type]) {
          grouped[plan.job_id][plan.document_type] = [];
        }

        grouped[plan.job_id][plan.document_type].push(plan);
      }

      setFloorPlansByJob(grouped);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch floor plans';
      setError(message);
      console.error('useFloorPlans error:', err);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    fetchFloorPlans();
  }, [fetchFloorPlans]);

  return {
    floorPlansByJob,
    loading,
    error,
    refetch: fetchFloorPlans,
  };
}

/**
 * Fetch a single floor plan by ID with signed URL
 */
export function useFloorPlan(id: string | null): UseFloorPlanResult {
  const [floorPlan, setFloorPlan] = useState<FloorPlanWithUrl | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchFloorPlan = useCallback(async () => {
    if (!id) {
      setFloorPlan(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { data, error: fetchError } = await db
        .from('floor_plans')
        .select('*')
        .eq('id', id)
        .single();

      if (fetchError) {
        throw new Error(`Failed to fetch floor plan: ${fetchError.message}`);
      }

      // Add signed URL
      const [planWithUrl] = await addSignedUrls([data]);
      setFloorPlan(planWithUrl);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch floor plan';
      setError(message);
      console.error('useFloorPlan error:', err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchFloorPlan();
  }, [fetchFloorPlan]);

  return {
    floorPlan,
    loading,
    error,
    refetch: fetchFloorPlan,
  };
}

/**
 * Fetch all versions of a floor plan for a specific job and document type
 */
export function useFloorPlanVersions(
  jobId: string | null,
  documentType: FloorPlanDocumentType | null
): UseFloorPlanVersionsResult {
  const [versions, setVersions] = useState<FloorPlanWithUrl[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchVersions = useCallback(async () => {
    if (!jobId || !documentType) {
      setVersions([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { data, error: fetchError } = await db
        .from('floor_plans')
        .select('*')
        .eq('job_id', jobId)
        .eq('document_type', documentType)
        .order('version', { ascending: false });

      if (fetchError) {
        throw new Error(`Failed to fetch versions: ${fetchError.message}`);
      }

      // Add signed URLs
      const versionsWithUrls = await addSignedUrls(data || []);
      setVersions(versionsWithUrls);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch versions';
      setError(message);
      console.error('useFloorPlanVersions error:', err);
    } finally {
      setLoading(false);
    }
  }, [jobId, documentType]);

  useEffect(() => {
    fetchVersions();
  }, [fetchVersions]);

  return {
    versions,
    loading,
    error,
    refetch: fetchVersions,
  };
}

/**
 * Get current floor plan for a job and document type
 */
export function useCurrentFloorPlan(
  jobId: string | null,
  documentType: FloorPlanDocumentType | null
): UseFloorPlanResult {
  const [floorPlan, setFloorPlan] = useState<FloorPlanWithUrl | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchCurrentPlan = useCallback(async () => {
    if (!jobId || !documentType) {
      setFloorPlan(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { data, error: fetchError } = await db
        .from('floor_plans')
        .select('*')
        .eq('job_id', jobId)
        .eq('document_type', documentType)
        .eq('is_current', true)
        .single();

      if (fetchError) {
        if (fetchError.code === 'PGRST116') {
          // No rows returned - not an error, just no current plan
          setFloorPlan(null);
          setLoading(false);
          return;
        }
        throw new Error(`Failed to fetch current floor plan: ${fetchError.message}`);
      }

      // Add signed URL
      const [planWithUrl] = await addSignedUrls([data]);
      setFloorPlan(planWithUrl);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch current floor plan';
      setError(message);
      console.error('useCurrentFloorPlan error:', err);
    } finally {
      setLoading(false);
    }
  }, [jobId, documentType]);

  useEffect(() => {
    fetchCurrentPlan();
  }, [fetchCurrentPlan]);

  return {
    floorPlan,
    loading,
    error,
    refetch: fetchCurrentPlan,
  };
}

/**
 * Get floor plans count for a project (for display purposes)
 */
export function useFloorPlansCount(projectId: string | null): {
  count: number;
  loading: boolean;
} {
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchCount() {
      if (!projectId) {
        setCount(0);
        setLoading(false);
        return;
      }

      try {
        // Get job IDs for this project
        const { data: jobs } = await db
          .from('jobs')
          .select('id')
          .eq('project_id', projectId);

        if (!jobs || jobs.length === 0) {
          setCount(0);
          setLoading(false);
          return;
        }

        const jobIds = (jobs as { id: string }[]).map((j) => j.id);

        // Count current floor plans
        const { count: planCount } = await db
          .from('floor_plans')
          .select('*', { count: 'exact', head: true })
          .in('job_id', jobIds)
          .eq('is_current', true);

        setCount(planCount || 0);
      } catch (err) {
        console.error('Error fetching floor plans count:', err);
        setCount(0);
      } finally {
        setLoading(false);
      }
    }

    fetchCount();
  }, [projectId]);

  return { count, loading };
}
