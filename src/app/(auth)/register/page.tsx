import React from 'react';
import { checkAuthProvidersAvailability } from '@/lib/auth/session';
import { getActiveLocations } from '@/services/location.service';
import { RegisterFormClient } from '@/components/auth/RegisterFormClient';

export const metadata = { title: 'Register Individual Account' };

export default async function RegisterPage() {
  const [{ googleEnabled }, { locations }] = await Promise.all([
    checkAuthProvidersAvailability(),
    getActiveLocations(),
  ]);

  return <RegisterFormClient googleEnabled={googleEnabled} locations={locations} />;
}
