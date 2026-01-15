import { redirect } from 'next/navigation';

// Signup is disabled - this is an invite-only system
export default function SignUpPage() {
  redirect('/login?message=This system is invite-only. Please contact your administrator for access.');
}
