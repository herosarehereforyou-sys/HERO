import React from 'react';
import { createClient } from '@/lib/supabase/server';
import { requireOrganizationAccount } from '@/lib/auth/session';
import { VoluntaryDonationSettingsClient } from '@/components/organization/VoluntaryDonationSettingsClient';

export default async function OrganizationDonationsSettingsPage() {
  const ctx = await requireOrganizationAccount();
  if (!ctx.organization) return null;

  const supabase = await createClient();
  const { data: center } = await supabase
    .from('donation_centers')
    .select('*')
    .eq('organization_id', ctx.organization.id)
    .maybeSingle();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">
          Voluntary Donor Acceptance
        </h1>
        <p className="text-sm text-[#59544E]">
          Control whether verified donors can discover your facility for voluntary blood donation even when no emergency requirement is active.
        </p>
      </div>

      <VoluntaryDonationSettingsClient org={ctx.organization} center={center} />
    </div>
  );
}
