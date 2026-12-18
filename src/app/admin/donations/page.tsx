import React from 'react';
import { createClient } from '@/lib/supabase/server';
import { AdminActionButton } from '@/components/admin/AdminActionButton';
import { DONATION_VERIFICATION_LABELS } from '@/types/domain';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { formatDate } from '@/lib/utils/cn';

export default async function AdminDonationsPage() {
  const supabase = await createClient();
  const { data: donations } = await supabase
    .from('donations')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">
          Donation Records &amp; Disputes
        </h1>
        <p className="text-sm text-[#59544E]">
          Inspect confirmations and resolve disputed donation records.
        </p>
      </div>

      <div className="space-y-3">
        {(donations ?? []).map((d) => (
          <Card key={d.id}>
            <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="brand">{d.blood_group}</Badge>
                  <Badge variant="neutral">{d.pathway}</Badge>
                  <Badge
                    variant={
                      d.verification_status === 'disputed'
                        ? 'danger'
                        : d.verification_status === 'organization_verified'
                        ? 'success'
                        : 'info'
                    }
                  >
                    {DONATION_VERIFICATION_LABELS[d.verification_status]}
                  </Badge>
                </div>
                <p className="text-xs text-[#59544E]">
                  Date: {formatDate(d.donation_date)} · Units: {d.units} · Facility:{' '}
                  {d.facility_name || 'N/A'} · Donor: <span className="font-mono">{d.donor_user_id.slice(0, 8)}</span>
                </p>
              </div>

              {d.verification_status === 'disputed' && (
                <div className="flex gap-2">
                  <AdminActionButton
                    label="Mark Admin Reviewed"
                    variant="primary"
                    payload={{
                      action: 'admin_resolve',
                      donation_id: d.id,
                      resolved_status: 'admin_reviewed',
                      notes: 'Dispute reviewed by Super Admin',
                    }}
                  />
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
