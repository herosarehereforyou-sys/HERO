import React from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { requireOrganizationAccount } from '@/lib/auth/session';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { ORGANIZATION_TYPE_LABELS, ORG_DONATION_STATUS_LABELS } from '@/types/domain';

export default async function OrganizationOverviewPage() {
  const ctx = await requireOrganizationAccount();
  const org = ctx.organization;
  if (!org) return null;

  const supabase = await createClient();
  const [reqRes, campRes, apptRes, donRes] = await Promise.all([
    supabase
      .from('organization_requests')
      .select('id', { count: 'exact', head: true })
      .eq('organization_id', org.id)
      .in('status', ['active', 'partially_fulfilled']),
    supabase
      .from('donation_camps')
      .select('id', { count: 'exact', head: true })
      .eq('organization_id', org.id),
    supabase
      .from('organization_appointments')
      .select('id', { count: 'exact', head: true })
      .eq('organization_id', org.id)
      .in('status', ['pending', 'confirmed']),
    supabase
      .from('donations')
      .select('id', { count: 'exact', head: true })
      .eq('organization_id', org.id),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={org.verification_status === 'approved' ? 'success' : 'warning'}>
              {org.verification_status}
            </Badge>
            <Badge variant="info">{ORGANIZATION_TYPE_LABELS[org.organization_type]}</Badge>
          </div>
          <h1 className="mt-2 font-editorial text-2xl font-bold text-[#1F1D1A]">{org.name}</h1>
          <p className="text-sm text-[#59544E]">
            {org.city}, {org.district}, {org.state}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/organization/donations"
            className="rounded-md bg-[#8B1E2B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#701621]"
          >
            Voluntary Donor Settings
          </Link>
          {org.verification_status === 'approved' && (
            <Link
              href={`/organizations/${org.id}`}
              className="rounded-md border border-[#C9C1B6] bg-white px-4 py-2 text-sm font-semibold text-[#1F1D1A] hover:bg-[#F3EFE8]"
            >
              View Public Listing
            </Link>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4 space-y-1">
            <p className="text-xs font-semibold uppercase text-[#59544E]">Voluntary Acceptance</p>
            <p className="text-sm font-bold text-[#1F1D1A]">
              {org.accepting_voluntary_donors ? 'Accepting Donors' : 'Disabled'}
            </p>
            <p className="text-xs text-[#59544E]">
              {ORG_DONATION_STATUS_LABELS[org.donation_status]}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 space-y-1">
            <p className="text-xs font-semibold uppercase text-[#59544E]">Pending / Confirmed Visits</p>
            <p className="font-editorial text-2xl font-bold text-[#1F1D1A]">
              {apptRes.count ?? 0}
            </p>
            <Link href="/organization/donors" className="text-xs font-semibold text-[#8B1E2B] underline">
              Manage donor interest
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 space-y-1">
            <p className="text-xs font-semibold uppercase text-[#59544E]">Active Requirements</p>
            <p className="font-editorial text-2xl font-bold text-[#1F1D1A]">
              {reqRes.count ?? 0}
            </p>
            <Link href="/organization/requests" className="text-xs font-semibold text-[#8B1E2B] underline">
              Manage requirements
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 space-y-1">
            <p className="text-xs font-semibold uppercase text-[#59544E]">Camps &amp; Verified Records</p>
            <p className="font-editorial text-2xl font-bold text-[#1F1D1A]">
              {campRes.count ?? 0} / {donRes.count ?? 0}
            </p>
            <Link href="/organization/camps" className="text-xs font-semibold text-[#8B1E2B] underline">
              Manage camps
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
