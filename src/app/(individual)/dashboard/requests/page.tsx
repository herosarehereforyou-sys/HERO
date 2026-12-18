import React from 'react';
import { requireUser } from '@/lib/auth/session';
import { getActiveLocations } from '@/services/location.service';
import { getUserBloodRequests } from '@/services/request.service';
import { MyRequestsManager } from '@/components/recipient/MyRequestsManager';

export default async function DashboardRequestsPage() {
  const [ctx, { locations }] = await Promise.all([
    requireUser('/dashboard/requests'),
    getActiveLocations(),
  ]);
  const requests = await getUserBloodRequests(ctx.user.id);

  return (
    <MyRequestsManager
      locations={locations}
      defaultPhone={ctx.profile?.phone ?? ''}
      defaultLocation={{
        state: ctx.profile?.state ?? 'Meghalaya',
        district: ctx.profile?.district ?? 'East Khasi Hills',
        city: ctx.profile?.city ?? 'Shillong',
      }}
      requests={requests}
    />
  );
}
