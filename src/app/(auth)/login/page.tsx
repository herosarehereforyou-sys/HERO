import React from 'react';
import { checkAuthProvidersAvailability } from '@/lib/auth/session';
import { sanitizeNextPath } from '@/lib/utils/cn';
import { LoginFormClient } from '@/components/auth/LoginFormClient';

export const metadata = { title: 'Sign In' };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const { googleEnabled, supabaseConfigured } = await checkAuthProvidersAvailability();
  const nextPath = sanitizeNextPath(sp.next, '/dashboard');

  return (
    <LoginFormClient
      googleEnabled={googleEnabled}
      supabaseConfigured={supabaseConfigured}
      nextPath={nextPath}
      initialError={sp.error ?? null}
    />
  );
}
