import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = searchParams.get('next') ?? '/';

  // Check for invite/recovery type
  const type = searchParams.get('type');

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && data.session) {
      // If this is an invite or recovery, redirect to set password page
      if (type === 'invite' || type === 'recovery' || type === 'signup') {
        return NextResponse.redirect(`${origin}/auth/set-password`);
      }

      // Check if user has ever logged in before (new invite users won't have)
      // This is a fallback check in case type param is not present
      const { data: { user } } = await supabase.auth.getUser();
      if (user && !user.last_sign_in_at) {
        return NextResponse.redirect(`${origin}/auth/set-password`);
      }

      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  // Return the user to an error page with instructions
  return NextResponse.redirect(`${origin}/login?error=Could not authenticate. Please try again or request a new invite.`);
}
