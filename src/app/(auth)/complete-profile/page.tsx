import React from 'react';
import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth/session';
import { getActiveLocations } from '@/services/location.service';
import { CompleteProfileClient } from '@/components/auth/CompleteProfileClient';

export const metadata = { title: 'Complete Your Profile' };

export default async function CompleteProfilePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const nextPath = sp.next && sp.next.startsWith('/') ? sp.next : '/dashboard';

  const [ctx, { locations }] = await Promise.all([
    requireUser('/complete-profile'),
    getActiveLocations(),
  ]);

  if (ctx.profile?.profile_completed && ctx.profile?.phone) {
    redirect(nextPath);
  }

  const meta = ctx.user.user_metadata ?? {};
  const googleName =
    (typeof meta.full_name === 'string' && meta.full_name) ||
    (typeof meta.name === 'string' && meta.name) ||
    '';

  return (
    <CompleteProfileClient
      userId={ctx.user.id}
      email={ctx.user.email ?? ctx.profile?.email ?? ''}
      googleName={googleName}
      existingProfile={ctx.profile}
      locations={locations}
      nextPath={nextPath}
    />
  );
}
