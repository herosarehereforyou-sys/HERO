import React from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { AdminActionButton } from '@/components/admin/AdminActionButton';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { DONOR_AVAILABILITY_LABELS } from '@/types/domain';
import { formatDate } from '@/lib/utils/cn';

const PAGE_SIZE = 25;

export default async function AdminDonorsPage({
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
    .from('donor_profiles')
    .select('*', { count: 'exact' })
    .order('updated_at', { ascending: false })
    .range(from, to);

  if (q) {
    query = query.or(`display_name.ilike.%${q}%,city.ilike.%${q}%,district.ilike.%${q}%`);
  }

  const { data: donors, count } = await query;
  const userIds = Array.from(new Set((donors ?? []).map((d) => d.user_id)));
  const statusMap = new Map<string, string>();
  if (userIds.length > 0) {
    const { data: profileRows } = await supabase
      .from('profiles')
      .select('id, account_status')
      .in('id', userIds);
    for (const p of profileRows ?? []) {
      statusMap.set(p.id, p.account_status);
    }
  }
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">Donor Profiles</h1>
          <p className="text-sm text-[#59544E]">
            View registered donor records, blood groups, availability, and privacy consent settings ({count ?? 0} total).
          </p>
        </div>
        <form method="GET" className="flex flex-wrap gap-2 w-full sm:w-auto">
          <Input
            name="q"
            defaultValue={q}
            placeholder="Search display name or city..."
            className="w-full sm:w-64"
          />
          <Button type="submit" size="sm">
            Search
          </Button>
        </form>
      </div>

      <div className="space-y-3">
        {(donors ?? []).map((d) => {
          const isSuspended = statusMap.get(d.user_id) === 'suspended';
          const hasPublicCard =
            !isSuspended && d.public_listing_consent && d.availability !== 'hidden';
          return (
          <Card key={d.id}>
            <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="brand">{d.blood_group}</Badge>
                  {hasPublicCard ? (
                    <Link
                      href={`/donors/${d.id}`}
                      className="text-sm font-bold text-[#1F1D1A] hover:text-[#8B1E2B]"
                    >
                      {d.display_name}
                    </Link>
                  ) : (
                    <span className="text-sm font-bold text-[#1F1D1A]">{d.display_name}</span>
                  )}
                  <Badge variant={d.availability === 'available' ? 'success' : 'warning'}>
                    {DONOR_AVAILABILITY_LABELS[d.availability]}
                  </Badge>
                  {isSuspended && <Badge variant="danger">Suspended</Badge>}
                </div>
                <p className="text-xs text-[#59544E]">
                  {d.city}, {d.district}, {d.state} · Public listing:{' '}
                  {d.public_listing_consent ? 'Yes' : 'No'} · Contact consent:{' '}
                  {d.contact_sharing_consent ? 'Yes' : 'No'} · Last donation:{' '}
                  {formatDate(d.last_donation_date)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {hasPublicCard ? (
                  <Link
                    href={`/donors/${d.id}`}
                    className="text-xs font-semibold text-[#8B1E2B] hover:underline"
                  >
                    Public Card →
                  </Link>
                ) : (
                  <span className="text-xs text-[#78726B]">Private / Hidden</span>
                )}
                {isSuspended ? (
                  <AdminActionButton
                    label="Restore User"
                    variant="secondary"
                    payload={{
                      action: 'toggle_user_status',
                      user_id: d.user_id,
                      account_status: 'active',
                    }}
                  />
                ) : (
                  <AdminActionButton
                    label="Suspend User"
                    variant="danger"
                    payload={{
                      action: 'toggle_user_status',
                      user_id: d.user_id,
                      account_status: 'suspended',
                    }}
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
                href={`/admin/donors?${new URLSearchParams({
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
                href={`/admin/donors?${new URLSearchParams({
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
