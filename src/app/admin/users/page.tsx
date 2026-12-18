import React from 'react';
import { createClient } from '@/lib/supabase/server';
import { AdminActionButton } from '@/components/admin/AdminActionButton';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const q = (sp.q ?? '').trim();

  const supabase = await createClient();
  let query = supabase
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  if (q) {
    query = query.or(`full_name.ilike.%${q}%,email.ilike.%${q}%,display_name.ilike.%${q}%`);
  }

  const { data: users } = await query;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">Users Management</h1>
          <p className="text-sm text-[#59544E]">
            Search registered users, inspect roles, and suspend or restore accounts.
          </p>
        </div>
        <form method="GET" className="flex gap-2">
          <Input name="q" defaultValue={q} placeholder="Search name or email..." className="w-64" />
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
    </div>
  );
}
