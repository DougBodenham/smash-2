'use client';

import { useState, useEffect } from 'react';

interface HealthStatus {
  status: 'healthy' | 'unhealthy' | 'error' | 'loading';
  supabase?: {
    connected: boolean;
    message: string;
    serverTime?: string;
  };
  timestamp?: string;
}

export function SupabaseStatus() {
  const [health, setHealth] = useState<HealthStatus>({ status: 'loading' });

  useEffect(() => {
    async function checkHealth() {
      try {
        const response = await fetch('/api/health');
        const data = await response.json();
        setHealth(data);
        console.log('Supabase connection status:', data);
      } catch (error) {
        setHealth({
          status: 'error',
          supabase: {
            connected: false,
            message: `Failed to check health: ${error}`,
          },
        });
        console.error('Health check failed:', error);
      }
    }

    checkHealth();
  }, []);

  const statusColors = {
    loading: 'bg-gray-100 text-gray-600',
    healthy: 'bg-green-100 text-green-700',
    unhealthy: 'bg-yellow-100 text-yellow-700',
    error: 'bg-red-100 text-red-700',
  };

  return (
    <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium ${statusColors[health.status]}`}>
      <span
        className={`w-2 h-2 rounded-full ${
          health.status === 'loading'
            ? 'bg-gray-400 animate-pulse'
            : health.status === 'healthy'
            ? 'bg-green-500'
            : health.status === 'unhealthy'
            ? 'bg-yellow-500'
            : 'bg-red-500'
        }`}
      />
      <span>
        {health.status === 'loading'
          ? 'Checking Supabase...'
          : health.supabase?.connected
          ? 'Supabase Connected'
          : 'Supabase Disconnected'}
      </span>
    </div>
  );
}

// Detailed status for debugging
export function SupabaseStatusDetailed() {
  const [health, setHealth] = useState<HealthStatus>({ status: 'loading' });

  useEffect(() => {
    async function checkHealth() {
      try {
        const response = await fetch('/api/health');
        const data = await response.json();
        setHealth(data);
        console.log('Supabase connection status:', data);
      } catch (error) {
        setHealth({
          status: 'error',
          supabase: {
            connected: false,
            message: `Failed to check health: ${error}`,
          },
        });
      }
    }

    checkHealth();
  }, []);

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4">
      <h3 className="text-sm font-semibold text-gray-700 mb-3">Supabase Connection Status</h3>

      <div className="space-y-2 text-sm">
        <div className="flex items-center justify-between">
          <span className="text-gray-500">Status:</span>
          <span
            className={`px-2 py-0.5 rounded text-xs font-medium ${
              health.status === 'healthy'
                ? 'bg-green-100 text-green-700'
                : health.status === 'loading'
                ? 'bg-gray-100 text-gray-600'
                : 'bg-red-100 text-red-700'
            }`}
          >
            {health.status}
          </span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-gray-500">Connected:</span>
          <span className={health.supabase?.connected ? 'text-green-600' : 'text-red-600'}>
            {health.status === 'loading' ? '...' : health.supabase?.connected ? 'Yes' : 'No'}
          </span>
        </div>

        {health.supabase?.message && (
          <div className="pt-2 border-t border-gray-100">
            <span className="text-gray-500 block mb-1">Message:</span>
            <span className="text-gray-700 text-xs">{health.supabase.message}</span>
          </div>
        )}

        {health.timestamp && (
          <div className="text-xs text-gray-400 pt-2">
            Checked: {new Date(health.timestamp).toLocaleTimeString()}
          </div>
        )}
      </div>
    </div>
  );
}
