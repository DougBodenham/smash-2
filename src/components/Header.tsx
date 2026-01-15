'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useUser } from '@/contexts/UserContext';

// List of admin email addresses
const ADMIN_EMAILS = [
  'dab@thefurniturepractice.com',
  'tr@thefurniturepractice.com',
];

export function Header() {
  const { user, loading, signOut } = useUser();

  const isAdmin = user?.email && ADMIN_EMAILS.includes(user.email);

  return (
    <header className="bg-white border-b border-gray-200">
      <div className="w-full px-4 sm:px-6 lg:px-8 mx-auto" style={{ maxWidth: '1400px' }}>
        <div className="flex items-center justify-between h-14">
          <Link href="/" className="flex items-center">
            <Image
              src="/FUTURE WORKS_LOGO_BLK.png"
              alt="Future Works"
              width={135}
              height={36}
              className="h-9 w-auto"
              priority
            />
          </Link>

          {/* Right side - user info and logout */}
          {!loading && user && (
            <div className="flex items-center gap-4">
              {/* Admin link */}
              {isAdmin && (
                <Link
                  href="/admin/invite"
                  className="text-sm hover:underline"
                  style={{ color: '#285742' }}
                >
                  Invite Users
                </Link>
              )}

              {/* User email */}
              <span className="text-sm text-gray-500 hidden sm:inline">
                {user.email}
              </span>

              {/* Logout button */}
              <button
                onClick={signOut}
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-md border border-gray-300 hover:bg-gray-50 transition-colors"
                style={{ color: '#100c08' }}
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                  />
                </svg>
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
