import React from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { getAdminOverviewStats } from '@/services/admin.service';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { formatDateTime } from '@/lib/utils/cn';

export default async function AdminOverviewPage() {
  const stats = await getAdminOverviewStats();
  const supabase = await createClient();
  const { data: recentLogs } = await supabase
    .from('admin_audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(10);

  const cards = [
    { label: 'Total Users', value: stats.totalUsers, href: '/admin/users' },
    { label: 'Registered Donors', value: stats.totalDonors, href: '/admin/donors' },
    { label: 'Pending Org Verifications', value: stats.pendingOrganizations, href: '/admin/organizations' },
    { label: 'Approved Organizations', value: stats.approvedOrganizations, href: '/admin/organizations' },
    { label: 'Active Blood Requests', value: stats.activeRequests, href: '/admin/requests' },
    { label: 'Donation Camps', value: stats.registeredCamps, href: '/admin/camps' },
    { label: 'Recorded Donations', value: stats.recordedDonations, href: '/admin/donations' },
    { label: 'Open Reports', value: stats.openReports, href: '/admin/reports' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">
          Platform Overview
        </h1>
        <p className="text-sm text-[#59544E]">
          Central Super Admin overview across Meghalaya and connected locations.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Link key={c.label} href={c.href}>
            <Card className="hover:border-[#8B1E2B] transition-colors">
              <CardContent className="p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#59544E]">
                  {c.label}
                </p>
                <p className="mt-1 font-editorial text-2xl font-bold text-[#1F1D1A]">
                  {c.value}
                </p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <Card>
        <CardHeader>
          <h2 className="font-editorial text-lg font-bold text-[#1F1D1A]">
            Recent Administrative Actions
          </h2>
        </CardHeader>
        <CardContent>
          {!recentLogs || recentLogs.length === 0 ? (
            <p className="text-sm text-[#59544E]">No administrative actions logged yet.</p>
          ) : (
            <ul className="divide-y divide-[#EFECE6] text-xs">
              {recentLogs.map((log) => (
                <li key={log.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <strong className="text-[#1F1D1A]">{log.action}</strong> on {log.target_type}{' '}
                    {log.target_id ? `(${log.target_id.slice(0, 8)})` : ''}
                  </span>
                  <span className="text-[#78726B]">{formatDateTime(log.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
