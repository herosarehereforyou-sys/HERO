import React from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { AdminActionButton } from '@/components/admin/AdminActionButton';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

const PAGE_SIZE = 25;

export default async function AdminUsersPage({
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
    .from('profiles')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(from, to);

  if (q) {
    query = query.or(`full_name.ilike.%${q}%,email.ilike.%${q}%,display_name.ilike.%${q}%`);
  }

  const { data: users, count } = await query;
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">Users Management</h1>
          <p className="text-sm text-[#59544E]">
            Search registered users, inspect roles, and suspend or restore accounts ({count ?? 0} total).
          </p>
        </div>
        <form method="GET" className="flex flex-wrap gap-2 w-full sm:w-auto">
          <Input name="q" defaultValue={q} placeholder="Search name or email..." className="w-full sm:w-64" />
          <Button type="submit" size="sm">
            Search
          </Button>
        </form>
      </div>

      <div className="space-y-3">
        {(users ?? []).map((u) => (
          <Card key={u.id}>
            <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-bold text-[#1F1D1A]">{u.full_name}</p>
                  <Badge variant={u.role === 'super_admin' ? 'brand' : 'neutral'}>{u.role}</Badge>
                  <Badge variant={u.account_status === 'active' ? 'success' : 'danger'}>
                    {u.account_status}
                  </Badge>
                </div>
                <p className="text-xs text-[#59544E]">
                  {u.email} · {u.phone || 'No phone'} · {u.city}, {u.district}, {u.state}
                </p>
              </div>

              {u.role !== 'super_admin' && (
                <div>
                  {u.account_status === 'active' ? (
                    <AdminActionButton
                      label="Suspend Account"
                      variant="danger"
                      payload={{
                        action: 'toggle_user_status',
                        user_id: u.id,
                        account_status: 'suspended',
                      }}
                    />
                  ) : (
                    <AdminActionButton
                      label="Restore Account"
                      variant="primary"
                      payload={{
                        action: 'toggle_user_status',
                        user_id: u.id,
                        account_status: 'active',
                      }}
                    />
                  )}
                </div>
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
                href={`/admin/users?${new URLSearchParams({ ...(q ? { q } : {}), page: String(page - 1) })}`}
                className="rounded border border-[#C9C1B6] bg-white px-3 py-1.5 font-semibold text-[#1F1D1A] hover:bg-[#F3EFE8]"
              >
                Previous
              </Link>
            )}
            {page < totalPages && (
              <Link
                href={`/admin/users?${new URLSearchParams({ ...(q ? { q } : {}), page: String(page + 1) })}`}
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
