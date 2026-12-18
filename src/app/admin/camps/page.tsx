import React from 'react';
import { createClient } from '@/lib/supabase/server';
import { AdminActionButton } from '@/components/admin/AdminActionButton';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { formatDate } from '@/lib/utils/cn';

export default async function AdminCampsPage() {
  const supabase = await createClient();
  const { data: camps } = await supabase
    .from('donation_camps')
    .select('*, organizations(name)')
    .order('event_date', { ascending: false })
    .limit(100);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">Donation Camps</h1>
        <p className="text-sm text-[#59544E]">
          Review published blood donation camps and cancel inappropriate listings if needed.
        </p>
      </div>

      <div className="space-y-3">
        {(camps ?? []).map((c) => {
          const org = c.organizations as unknown as { name: string } | null;
          return (
            <Card key={c.id}>
              <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant="info">{formatDate(c.event_date)}</Badge>
                    <Badge variant="neutral">{c.status}</Badge>
                  </div>
                  <p className="mt-1 text-sm font-bold text-[#1F1D1A]">{c.event_name}</p>
                  <p className="text-xs text-[#59544E]">
                    {org?.name ?? 'Organization'} · {c.venue}, {c.city}, {c.district}
                  </p>
                </div>
                {c.status !== 'cancelled' && (
                  <AdminActionButton
                    label="Cancel Camp"
                    variant="danger"
                    payload={{ action: 'update_camp_status', camp_id: c.id, status: 'cancelled' }}
                  />
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
