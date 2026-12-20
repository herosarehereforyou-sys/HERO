import React from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { AdminActionButton } from '@/components/admin/AdminActionButton';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { URGENCY_LABELS } from '@/types/domain';
import { formatDateTime } from '@/lib/utils/cn';

const PAGE_SIZE = 25;

export default async function AdminRequestsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const rawQ = (sp.q ?? '').trim();
  const q = rawQ.replace(/[,()*%\\]/g, '').trim();
  const page = Math.max(1, Number.parseInt(sp.page ?? '1', 10) || 1);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const supabase = await createClient();
  let query = supabase
    .from('blood_requests')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(from, to);

  if (q) {
    query = query.or(`hospital_name.ilike.%${q}%,city.ilike.%${q}%,district.ilike.%${q}%`);
  }

  const { data: requests, count } = await query;
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">Blood Requests</h1>
          <p className="text-sm text-[#59544E]">
            Monitor active blood requests and remove or cancel suspicious listings ({count ?? 0} total).
          </p>
        </div>
        <form method="GET" className="flex flex-wrap gap-2 w-full sm:w-auto">
          <Input
            name="q"
            defaultValue={q}
            placeholder="Search hospital or city..."
            className="w-full sm:w-64"
          />
          <Button type="submit" size="sm">
            Filter
          </Button>
        </form>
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

      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-[#E3DDD4] pt-4 text-xs text-[#59544E]">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <Link
                href={`/admin/requests?${new URLSearchParams({ ...(q ? { q } : {}), page: String(page - 1) })}`}
                className="rounded border border-[#C9C1B6] bg-white px-3 py-1.5 font-semibold text-[#1F1D1A] hover:bg-[#F3EFE8]"
              >
                Previous
              </Link>
            )}
            {page < totalPages && (
              <Link
                href={`/admin/requests?${new URLSearchParams({ ...(q ? { q } : {}), page: String(page + 1) })}`}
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
