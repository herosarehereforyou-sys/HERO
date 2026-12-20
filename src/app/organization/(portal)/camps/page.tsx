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
  const [{ data: camps }, { data: registrations }] = await Promise.all([
    supabase
      .from('donation_camps')
      .select('*')
      .eq('organization_id', ctx.organization.id)
      .order('event_date', { ascending: false }),
    supabase.rpc('get_org_camp_registrations_enriched', {
      p_organization_id: ctx.organization.id,
    }),
  ]);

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
