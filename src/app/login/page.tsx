'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import { createClient } from '@/lib/supabase/client';

function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = createClient();

  useEffect(() => {
    // Check for messages in URL params
    const urlMessage = searchParams.get('message');
    const urlError = searchParams.get('error');
    if (urlMessage) setMessage(urlMessage);
    if (urlError) setError(urlError);
  }, [searchParams]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        setError(error.message);
        return;
      }

      router.push('/');
      router.refresh();
    } catch (err) {
      setError('An unexpected error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8">
      {/* Logo */}
      <div className="flex justify-center mb-8">
        <Image
          src="/tfp-logo.png"
          alt="The Furniture Practice"
          width={180}
          height={60}
          className="h-14 w-auto"
          priority
        />
      </div>

      {/* Title */}
      <h1 className="text-2xl font-semibold text-center mb-2" style={{ color: '#100c08' }}>
        Welcome back
      </h1>
      <p className="text-sm text-center mb-8" style={{ color: '#6b7280' }}>
        Sign in to your SMASH account
      </p>

      {/* Info message */}
      {message && (
        <div className="mb-6 p-3 rounded-md bg-blue-50 border border-blue-200">
          <p className="text-sm text-blue-700">{message}</p>
        </div>
      )}

      {/* Error message */}
      {error && (
        <div className="mb-6 p-3 rounded-md bg-red-50 border border-red-200">
          <p className="text-sm text-red-600">{error}</p>
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleLogin} className="space-y-5">
        <div>
          <label htmlFor="email" className="block text-sm font-medium mb-1.5" style={{ color: '#100c08' }}>
            Email address
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            placeholder="you@example.com"
            className="w-full px-3 py-2.5 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-offset-0 focus:border-transparent transition-shadow"
            style={{
              color: '#100c08',
            }}
            disabled={loading}
          />
        </div>

        <div>
          <label htmlFor="password" className="block text-sm font-medium mb-1.5" style={{ color: '#100c08' }}>
            Password
          </label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            placeholder="Enter your password"
            className="w-full px-3 py-2.5 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-offset-0 focus:border-transparent transition-shadow"
            style={{ color: '#100c08' }}
            disabled={loading}
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 px-4 rounded-md text-white font-medium text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          style={{ backgroundColor: '#285742' }}
          onMouseOver={(e) => !loading && (e.currentTarget.style.backgroundColor = '#1e4433')}
          onMouseOut={(e) => !loading && (e.currentTarget.style.backgroundColor = '#285742')}
        >
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                  fill="none"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
              Signing in...
            </span>
          ) : (
            'Sign in'
          )}
        </button>
      </form>

      {/* Invite-only notice */}
      <div className="mt-6 pt-6 border-t border-gray-200">
        <p className="text-center text-sm" style={{ color: '#6b7280' }}>
          Need access? Contact your administrator for an invite.
        </p>
      </div>
    </div>
  );
}

function LoginFormFallback() {
  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8">
      <div className="flex justify-center mb-8">
        <div className="h-12 w-40 bg-gray-200 animate-pulse rounded" />
      </div>
      <div className="h-8 w-48 mx-auto bg-gray-200 animate-pulse rounded mb-2" />
      <div className="h-4 w-64 mx-auto bg-gray-200 animate-pulse rounded mb-8" />
      <div className="space-y-5">
        <div className="h-10 bg-gray-200 animate-pulse rounded" />
        <div className="h-10 bg-gray-200 animate-pulse rounded" />
        <div className="h-10 bg-gray-200 animate-pulse rounded" />
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: '#f8f8f6' }}>
      <div className="w-full max-w-md px-4">
        <Suspense fallback={<LoginFormFallback />}>
          <LoginForm />
        </Suspense>

        {/* Footer */}
        <p className="mt-6 text-center text-xs" style={{ color: '#6b7280' }}>
          SMASH 2.0 &middot; The Furniture Practice
        </p>
      </div>
    </div>
  );
}
