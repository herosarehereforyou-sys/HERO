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
          Account &amp; portal status for {org.name}.
        </p>
      </div>

      <Card>
        <CardContent className="p-6 space-y-3 text-sm">
          <div className="flex items-center gap-2">
            <span>Verification Status:</span>
            <Badge variant={org.verification_status === 'approved' ? 'success' : 'warning'}>
              {org.verification_status}
            </Badge>
          </div>
          <p className="text-xs text-[#59544E]">
            Account owner: {ctx.profile?.email} (Single authorized organization account mode)
          </p>
          <div className="pt-2 flex gap-3">
            <Link
              href="/dashboard/settings"
              className="rounded-md border border-[#C9C1B6] px-3.5 py-2 text-xs font-semibold text-[#1F1D1A] hover:bg-[#F3EFE8]"
            >
              Personal Account Security &amp; Deletion
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
