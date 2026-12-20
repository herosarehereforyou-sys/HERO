import React from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { AdminActionButton } from '@/components/admin/AdminActionButton';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/lib/utils/cn';

const PAGE_SIZE = 25;

export default async function AdminCampsPage({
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
    .from('donation_camps')
    .select('*, organizations(name)', { count: 'exact' })
    .order('event_date', { ascending: false })
    .range(from, to);

  if (q) {
    query = query.or(`event_name.ilike.%${q}%,venue.ilike.%${q}%,city.ilike.%${q}%`);
  }

  const { data: camps, count } = await query;
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">Donation Camps</h1>
          <p className="text-sm text-[#59544E]">
            Review published blood donation camps and cancel inappropriate listings if needed ({count ?? 0} total).
          </p>
        </div>
        <form method="GET" className="flex flex-wrap gap-2 w-full sm:w-auto">
          <Input
            name="q"
            defaultValue={q}
            placeholder="Search event, venue, or city..."
            className="w-full sm:w-64"
          />
          <Button type="submit" size="sm">
            Search
          </Button>
        </form>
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
                  <Link
                    href={`/camps/${c.id}`}
                    className="mt-1 inline-block text-sm font-bold text-[#1F1D1A] hover:text-[#8B1E2B]"
                  >
                    {c.event_name}
                  </Link>
                  <p className="text-xs text-[#59544E]">
                    {org?.name ?? 'Organization'} · {c.venue}, {c.city}, {c.district}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/camps/${c.id}`}
                    className="text-xs font-semibold text-[#8B1E2B] hover:underline"
                  >
                    View →
                  </Link>
                  {c.status !== 'cancelled' && (
                    <AdminActionButton
                      label="Cancel Camp"
                      variant="danger"
                      payload={{ action: 'update_camp_status', camp_id: c.id, status: 'cancelled' }}
                    />
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-[#E3DDD4] pt-4 text-xs text-[#59544E]">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <Link
                href={`/admin/camps?${new URLSearchParams({
                  ...(q ? { q } : {}),
                  page: String(page - 1),
                })}`}
                className="rounded border border-[#C9C1B6] bg-white px-3 py-1.5 font-semibold text-[#1F1D1A] hover:bg-[#F3EFE8]"
              >
                Previous
              </Link>
            )}
            {page < totalPages && (
              <Link
                href={`/admin/camps?${new URLSearchParams({
                  ...(q ? { q } : {}),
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
