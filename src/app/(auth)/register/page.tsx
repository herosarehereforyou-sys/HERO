import React from 'react';
import { checkAuthProvidersAvailability } from '@/lib/auth/session';
import { sanitizeNextPath } from '@/lib/utils/cn';
import { getActiveLocations } from '@/services/location.service';
import { RegisterFormClient } from '@/components/auth/RegisterFormClient';

export const metadata = { title: 'Register Individual Account' };

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const nextPath = sanitizeNextPath(sp.next, '/dashboard');
  const [{ googleEnabled, supabaseConfigured }, { locations, schemaReady }] = await Promise.all([
    checkAuthProvidersAvailability(),
    getActiveLocations(),
  ]);

  return (
    <RegisterFormClient
      googleEnabled={googleEnabled}
      supabaseConfigured={supabaseConfigured}
      schemaReady={schemaReady}
      locations={locations}
      nextPath={nextPath}
    />
  );
}
