import React from 'react';
import { createClient } from '@/lib/supabase/server';
import { requireOrganizationAccount } from '@/lib/auth/session';
import { OrgDonorsRecordsClient } from '@/components/organization/OrgDonorsRecordsClient';

export default async function OrganizationDonorsPage() {
  const ctx = await requireOrganizationAccount();
  if (!ctx.organization) return null;

  const supabase = await createClient();
  const [{ data: appointments }, { data: donations }] = await Promise.all([
    supabase.rpc('get_org_appointments_enriched', {
      p_organization_id: ctx.organization.id,
    }),
    supabase.rpc('get_org_donations_enriched', {
      p_organization_id: ctx.organization.id,
    }),
  ]);

  return (
    <OrgDonorsRecordsClient
      org={ctx.organization}
      appointments={appointments ?? []}
      donations={donations ?? []}
    />
  );
}
