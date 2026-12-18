import React from 'react';
import { createClient } from '@/lib/supabase/server';
import { requireOrganizationAccount } from '@/lib/auth/session';
import { getActiveLocations } from '@/services/location.service';
import { OrgBloodRequestsClient } from '@/components/organization/OrgBloodRequestsClient';

export default async function OrganizationRequestsPage() {
  const [ctx, { locations }] = await Promise.all([
    requireOrganizationAccount(),
    getActiveLocations(),
  ]);
  if (!ctx.organization) return null;

  const supabase = await createClient();
  const { data: requests } = await supabase
    .from('organization_requests')
    .select('*')
    .eq('organization_id', ctx.organization.id)
    .order('created_at', { ascending: false });

  return (
    <OrgBloodRequestsClient
      org={ctx.organization}
      locations={locations}
      requests={requests ?? []}
    />
  );
}
