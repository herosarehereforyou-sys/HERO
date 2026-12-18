import React from 'react';
import { requireUser } from '@/lib/auth/session';
import { getActiveLocations } from '@/services/location.service';
import { ProfileEditorClient } from '@/components/dashboard/ProfileEditorClient';

export default async function DashboardProfilePage() {
  const [ctx, { locations }] = await Promise.all([
    requireUser('/dashboard/profile'),
    getActiveLocations(),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">Personal Profile</h1>
        <p className="text-sm text-[#59544E]">
          Update your private contact details and default location.
        </p>
      </div>
      <ProfileEditorClient
        userId={ctx.user.id}
        email={ctx.user.email ?? ''}
        profile={ctx.profile}
        locations={locations}
      />
    </div>
  );
}
