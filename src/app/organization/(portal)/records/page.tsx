import React from 'react';
import { createClient } from '@/lib/supabase/server';
import { requireOrganizationAccount } from '@/lib/auth/session';
import { DONATION_VERIFICATION_LABELS } from '@/types/domain';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { formatDate } from '@/lib/utils/cn';

export default async function OrganizationRecordsPage() {
  const ctx = await requireOrganizationAccount();
  if (!ctx.organization) return null;

  const supabase = await createClient();
  const { data: donations } = await supabase.rpc('get_org_donations_enriched', {
    p_organization_id: ctx.organization.id,
  });

  const items = donations ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">
          Facility Donation Records
        </h1>
        <p className="text-sm text-[#59544E]">
          Verified donations recorded by {ctx.organization.name} across center visits and camps.
        </p>
      </div>

      <Card>
        <CardHeader>
          <h2 className="font-editorial text-lg font-bold text-[#1F1D1A]">
            Recorded Donations ({items.length})
          </h2>
        </CardHeader>
        <CardContent>
          {items.length === 0 ? (
            <p className="text-sm text-[#59544E]">
              No facility donations recorded yet. Record completed visits from Donor Interest or Donation Camps.
            </p>
          ) : (
            <ul className="divide-y divide-[#EFECE6] text-xs">
              {items.map((d) => (
                <li key={d.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <Badge variant="brand">{d.blood_group}</Badge>{' '}
                    <span className="font-semibold text-[#1F1D1A]">
                      {d.donor_display_name}
                    </span>{' '}
                    · <span className="capitalize">{d.pathway}</span> · {d.units} unit(s) ·{' '}
                    <span className="text-[#59544E]">{formatDate(d.donation_date)}</span>
                    {d.camp_event_name && (
                      <p className="mt-0.5 text-[11px] text-[#78726B]">
                        Camp: {d.camp_event_name}
                      </p>
                    )}
                  </div>
                  <Badge variant="success">
                    {DONATION_VERIFICATION_LABELS[d.verification_status]}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
