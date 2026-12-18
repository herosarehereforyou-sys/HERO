import React from 'react';
import { createClient } from '@/lib/supabase/server';
import { requireOrganizationAccount } from '@/lib/auth/session';
import { getActiveLocations } from '@/services/location.service';
import { OrgCampsManagerClient } from '@/components/organization/OrgCampsManagerClient';

export default async function OrganizationCampsPage() {
  const [ctx, { locations }] = await Promise.all([
    requireOrganizationAccount(),
    getActiveLocations(),
  ]);
  if (!ctx.organization) return null;

  const supabase = await createClient();
  const { data: camps } = await supabase
    .from('donation_camps')
    .select('*')
    .eq('organization_id', ctx.organization.id)
    .order('event_date', { ascending: false });

  const campIds = (camps ?? []).map((c) => c.id);
  const { data: registrations } =
    campIds.length > 0
      ? await supabase
          .from('camp_registrations')
          .select('*')
          .in('camp_id', campIds)
          .order('registered_at', { ascending: false })
      : { data: [] };

  const enriched = (camps ?? []).map((c) => ({
    ...c,
    registrations: (registrations ?? []).filter((r) => r.camp_id === c.id),
  }));

  return (
    <OrgCampsManagerClient
      org={ctx.organization}
      locations={locations}
      camps={enriched}
    />
  );
}
