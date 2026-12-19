import React from 'react';
import { checkAuthProvidersAvailability } from '@/lib/auth/session';
import { getActiveLocations } from '@/services/location.service';
import { RegisterFormClient } from '@/components/auth/RegisterFormClient';

export const metadata = { title: 'Register Individual Account' };

export default async function RegisterPage() {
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
    />
  );
}
