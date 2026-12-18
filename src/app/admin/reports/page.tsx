import React from 'react';
import { createClient } from '@/lib/supabase/server';
import { AdminActionButton } from '@/components/admin/AdminActionButton';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { formatDateTime } from '@/lib/utils/cn';

export default async function AdminReportsPage() {
  const supabase = await createClient();
  const { data: reports } = await supabase
    .from('user_reports')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">User Reports</h1>
        <p className="text-sm text-[#59544E]">
          Review reports of suspicious requests, inaccurate facility details, or policy violations.
        </p>
      </div>

      <div className="space-y-3">
        {(reports ?? []).length === 0 ? (
          <Card>
            <CardContent className="p-6 text-sm text-[#59544E]">No reports submitted.</CardContent>
          </Card>
        ) : (
          (reports ?? []).map((rep) => (
            <Card key={rep.id}>
              <CardContent className="p-4 flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant={rep.status === 'open' ? 'danger' : 'neutral'}>
                      {rep.status}
                    </Badge>
                    <span className="text-xs font-semibold uppercase text-[#59544E]">
                      {rep.target_type} · {rep.target_id.slice(0, 8)}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-[#1F1D1A]">{rep.reason}</p>
                  {rep.details && <p className="text-xs text-[#4A453F]">{rep.details}</p>}
                  <p className="text-[11px] text-[#78726B]">{formatDateTime(rep.created_at)}</p>
                </div>

                {['open', 'under_review'].includes(rep.status) && (
                  <div className="flex gap-2">
                    <AdminActionButton
                      label="Resolve"
                      variant="primary"
                      payload={{
                        action: 'resolve_report',
                        report_id: rep.id,
                        status: 'resolved',
                      }}
                    />
                    <AdminActionButton
                      label="Dismiss"
                      variant="ghost"
                      payload={{
                        action: 'resolve_report',
                        report_id: rep.id,
                        status: 'dismissed',
                      }}
                    />
                  </div>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
