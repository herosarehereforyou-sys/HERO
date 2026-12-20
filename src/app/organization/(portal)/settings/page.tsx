import React from 'react';
import Link from 'next/link';
import { requireOrganizationAccount } from '@/lib/auth/session';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export default async function OrganizationSettingsPage() {
  const ctx = await requireOrganizationAccount();
  const org = ctx.organization;
  if (!org) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">
          Organization Settings
        </h1>
        <p className="text-sm text-[#59544E]">
          Account authorization, verification status, and quick operational links for {org.name}.
        </p>
      </div>

      <Card>
        <CardContent className="p-6 space-y-4 text-sm">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span>Verification Status:</span>
              <Badge variant={org.verification_status === 'approved' ? 'success' : 'warning'}>
                {org.verification_status}
              </Badge>
            </div>
            <div className="flex items-center gap-2">
              <span>Voluntary Listing:</span>
              <Badge variant={org.accepting_voluntary_donors ? 'success' : 'neutral'}>
                {org.accepting_voluntary_donors ? 'Active' : 'Off'}
              </Badge>
            </div>
          </div>

          <p className="text-xs text-[#59544E]">
            Account owner: <strong>{ctx.profile?.email}</strong> · Single authorized organization account mode (simplified facility workflow without complex staff hierarchies).
          </p>

          <div className="grid gap-2 sm:grid-cols-2 pt-2">
            <Link
              href="/organization/profile"
              className="rounded-md border border-[#C9C1B6] bg-[#FAF8F5] px-3.5 py-2.5 text-xs font-semibold text-[#1F1D1A] hover:bg-[#F3EFE8]"
            >
              Edit Organization Address &amp; Contact →
            </Link>
            <Link
              href="/organization/verification"
              className="rounded-md border border-[#C9C1B6] bg-[#FAF8F5] px-3.5 py-2.5 text-xs font-semibold text-[#1F1D1A] hover:bg-[#F3EFE8]"
            >
              Manage Verification Documents →
            </Link>
            <Link
              href="/organization/donations"
              className="rounded-md border border-[#C9C1B6] bg-[#FAF8F5] px-3.5 py-2.5 text-xs font-semibold text-[#1F1D1A] hover:bg-[#F3EFE8]"
            >
              Configure Voluntary Donor Acceptance →
            </Link>
            <Link
              href="/organization/notifications"
              className="rounded-md border border-[#C9C1B6] bg-[#FAF8F5] px-3.5 py-2.5 text-xs font-semibold text-[#1F1D1A] hover:bg-[#F3EFE8]"
            >
              Organization Notifications →
            </Link>
          </div>

          <div className="border-t border-[#EFECE6] pt-4 flex flex-wrap gap-3">
            <Link
              href="/dashboard/settings"
              className="rounded-md border border-[#DFBFC4] bg-[#F9ECEE] px-3.5 py-2 text-xs font-semibold text-[#8B1E2B] hover:bg-[#F5DCE0]"
            >
              Account Security, Password &amp; Deactivation
            </Link>
            {org.verification_status === 'approved' && (
              <Link
                href={`/organizations/${org.id}`}
                className="rounded-md border border-[#C9C1B6] px-3.5 py-2 text-xs font-semibold text-[#1F1D1A] hover:bg-[#F3EFE8]"
              >
                Preview Public Facility Listing
              </Link>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
