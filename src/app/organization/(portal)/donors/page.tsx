import React from 'react';
import { createClient } from '@/lib/supabase/server';
import { requireOrganizationAccount } from '@/lib/auth/session';
import { OrgDonorsRecordsClient } from '@/components/organization/OrgDonorsRecordsClient';

export default async function OrganizationDonorsPage() {
  const ctx = await requireOrganizationAccount();
  if (!ctx.organization) return null;

  const supabase = await createClient();
  const [{ data: appointments }, { data: donations }] = await Promise.all([
    supabase
      .from('organization_appointments')
      .select('*')
      .eq('organization_id', ctx.organization.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('donations')
      .select('*')
      .eq('organization_id', ctx.organization.id)
      .order('donation_date', { ascending: false }),
  ]);

  return (
    <OrgDonorsRecordsClient
      org={ctx.organization}
      appointments={appointments ?? []}
      donations={donations ?? []}
    />
  );
}
