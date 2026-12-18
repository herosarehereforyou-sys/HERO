import React from 'react';
import { createClient } from '@/lib/supabase/server';
import { AdminActionButton } from '@/components/admin/AdminActionButton';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { URGENCY_LABELS } from '@/types/domain';
import { formatDateTime } from '@/lib/utils/cn';

export default async function AdminRequestsPage() {
  const supabase = await createClient();
  const { data: requests } = await supabase
    .from('blood_requests')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">Blood Requests</h1>
        <p className="text-sm text-[#59544E]">
          Monitor active blood requests and remove or cancel suspicious listings.
        </p>
      </div>

      <div className="space-y-3">
        {(requests ?? []).map((r) => (
          <Card key={r.id}>
            <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="brand">{r.blood_group}</Badge>
                  <Badge variant={r.urgency === 'critical' ? 'danger' : 'warning'}>
                    {URGENCY_LABELS[r.urgency]}
                  </Badge>
                  <Badge variant="neutral">{r.status}</Badge>
                </div>
                <p className="text-sm font-bold text-[#1F1D1A]">
                  {r.hospital_name} ({r.units_fulfilled}/{r.units_required} units)
                </p>
                <p className="text-xs text-[#59544E]">
                  {r.city}, {r.district} · Phone: {r.contact_number} · Required:{' '}
                  {formatDateTime(r.required_by)}
                </p>
              </div>
              {['active', 'partially_fulfilled'].includes(r.status) && (
                <AdminActionButton
                  label="Cancel Listing"
                  variant="danger"
                  payload={{
                    action: 'update_request_status',
                    request_id: r.id,
                    status: 'cancelled',
                  }}
                />
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
