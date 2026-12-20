import React from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { AdminDecisionForm } from '@/components/admin/AdminDecisionForm';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { formatDateTime } from '@/lib/utils/cn';

const PAGE_SIZE = 25;
const VALID_STATUSES = ['open', 'under_review', 'resolved', 'dismissed'] as const;

function getTargetHref(targetType: string, targetId: string): string | null {
  switch (targetType) {
    case 'donor':
      return `/donors/${targetId}`;
    case 'request':
      return `/blood-requests/${targetId}`;
    case 'organization':
      return `/organizations/${targetId}`;
    case 'camp':
      return `/camps/${targetId}`;
    case 'user':
      return `/admin/users`;
    case 'donation':
      return `/admin/donations`;
    default:
      return null;
  }
}

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const statusFilter = VALID_STATUSES.includes(sp.status as (typeof VALID_STATUSES)[number])
    ? (sp.status as (typeof VALID_STATUSES)[number])
    : undefined;
  const page = Math.max(1, Number.parseInt(sp.page ?? '1', 10) || 1);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const supabase = await createClient();
  let query = supabase
    .from('user_reports')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(from, to);

  if (statusFilter) {
    query = query.eq('status', statusFilter);
  }

  const { data: reports, count } = await query;
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">User Reports</h1>
        <p className="text-sm text-[#59544E]">
          Review reports of suspicious requests, inaccurate facility details, or policy violations ({count ?? 0} total).
        </p>
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        <Link
          href="/admin/reports"
          className={`rounded-md px-3 py-1.5 font-semibold border ${
            !statusFilter
              ? 'border-[#8B1E2B] bg-[#F9ECEE] text-[#8B1E2B]'
              : 'border-[#C9C1B6] bg-white text-[#59544E]'
          }`}
        >
          All
        </Link>
        {VALID_STATUSES.map((st) => (
          <Link
            key={st}
            href={`/admin/reports?status=${st}`}
            className={`rounded-md px-3 py-1.5 font-semibold capitalize border ${
              statusFilter === st
                ? 'border-[#8B1E2B] bg-[#F9ECEE] text-[#8B1E2B]'
                : 'border-[#C9C1B6] bg-white text-[#59544E]'
            }`}
          >
            {st.replace('_', ' ')}
          </Link>
        ))}
      </div>

      <div className="space-y-3">
        {(reports ?? []).length === 0 ? (
          <Card>
            <CardContent className="p-6 text-sm text-[#59544E]">
              No reports matching this filter.
            </CardContent>
          </Card>
        ) : (
          (reports ?? []).map((rep) => {
            const targetHref = getTargetHref(rep.target_type, rep.target_id);
            return (
              <Card key={rep.id}>
                <CardContent className="p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge variant={rep.status === 'open' ? 'danger' : 'neutral'}>
                          {rep.status.replace('_', ' ')}
                        </Badge>
                        <span className="text-xs font-semibold uppercase text-[#59544E]">
                          {rep.target_type} · {rep.target_id.slice(0, 8)}
                        </span>
                        {targetHref && (
                          <Link
                            href={targetHref}
                            className="text-xs font-semibold text-[#8B1E2B] hover:underline"
                          >
                            Inspect Target →
                          </Link>
                        )}
                      </div>
                      <p className="text-sm font-bold text-[#1F1D1A]">{rep.reason}</p>
                      {rep.details && <p className="text-xs text-[#4A453F]">{rep.details}</p>}
                      {rep.admin_notes && (
                        <p className="text-xs text-[#1F6E4A]">Admin note: {rep.admin_notes}</p>
                      )}
                      <p className="text-[11px] text-[#78726B]">{formatDateTime(rep.created_at)}</p>
                    </div>
                  </div>

                  {['open', 'under_review'].includes(rep.status) && (
                    <div className="border-t border-[#EFECE6] pt-2.5">
                      <AdminDecisionForm
                        endpoint="/api/admin/actions"
                        basePayload={{
                          action: 'resolve_report',
                          report_id: rep.id,
                        }}
                        statusKey="status"
                        statusOptions={[
                          { value: 'under_review', label: 'Under Review' },
                          { value: 'resolved', label: 'Resolved' },
                          { value: 'dismissed', label: 'Dismissed' },
                        ]}
                        notesKey="admin_notes"
                        notesPlaceholder="Admin action note..."
                        submitLabel="Update Report"
                      />
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-[#E3DDD4] pt-4 text-xs text-[#59544E]">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <Link
                href={`/admin/reports?${new URLSearchParams({
                  ...(statusFilter ? { status: statusFilter } : {}),
                  page: String(page - 1),
                })}`}
                className="rounded border border-[#C9C1B6] bg-white px-3 py-1.5 font-semibold text-[#1F1D1A] hover:bg-[#F3EFE8]"
              >
                Previous
              </Link>
            )}
            {page < totalPages && (
              <Link
                href={`/admin/reports?${new URLSearchParams({
                  ...(statusFilter ? { status: statusFilter } : {}),
                  page: String(page + 1),
                })}`}
                className="rounded border border-[#C9C1B6] bg-white px-3 py-1.5 font-semibold text-[#1F1D1A] hover:bg-[#F3EFE8]"
              >
                Next
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
