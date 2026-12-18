import React from 'react';
import { createClient } from '@/lib/supabase/server';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { DONOR_AVAILABILITY_LABELS } from '@/types/domain';
import { formatDate } from '@/lib/utils/cn';

export default async function AdminDonorsPage() {
  const supabase = await createClient();
  const { data: donors } = await supabase
    .from('donor_profiles')
    .select('*')
    .order('updated_at', { ascending: false })
    .limit(100);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">Donor Profiles</h1>
        <p className="text-sm text-[#59544E]">
          View registered donor records, blood groups, availability, and privacy consent settings.
        </p>
      </div>

      <div className="space-y-3">
        {(donors ?? []).map((d) => (
          <Card key={d.id}>
            <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <Badge variant="brand">{d.blood_group}</Badge>
                  <p className="text-sm font-bold text-[#1F1D1A]">{d.display_name}</p>
                  <Badge variant={d.availability === 'available' ? 'success' : 'warning'}>
                    {DONOR_AVAILABILITY_LABELS[d.availability]}
                  </Badge>
                </div>
                <p className="text-xs text-[#59544E]">
                  {d.city}, {d.district}, {d.state} · Public listing:{' '}
                  {d.public_listing_consent ? 'Yes' : 'No'} · Contact consent:{' '}
                  {d.contact_sharing_consent ? 'Yes' : 'No'} · Last donation:{' '}
                  {formatDate(d.last_donation_date)}
                </p>
              </div>
              <span className="font-mono text-[11px] text-[#78726B]">{d.user_id.slice(0, 8)}</span>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
