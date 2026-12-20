import React from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { AdminDecisionForm } from '@/components/admin/AdminDecisionForm';
import { DONATION_VERIFICATION_LABELS } from '@/types/domain';
import type { DonationVerificationStatus } from '@/types/database';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { formatDate } from '@/lib/utils/cn';

const PAGE_SIZE = 25;
const VALID_STATUSES: DonationVerificationStatus[] = [
  'disputed',
  'recipient_reported',
  'donor_reported',
  'both_confirmed',
  'organization_verified',
  'admin_reviewed',
];

export default async function AdminDonationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const statusFilter = VALID_STATUSES.includes(sp.status as DonationVerificationStatus)
    ? (sp.status as DonationVerificationStatus)
    : undefined;
  const page = Math.max(1, Number.parseInt(sp.page ?? '1', 10) || 1);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const supabase = await createClient();
  let query = supabase
    .from('donations')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(from, to);

  if (statusFilter) {
    query = query.eq('verification_status', statusFilter);
  }

  const { data: donations, count } = await query;
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">
          Donation Records &amp; Disputes
        </h1>
        <p className="text-sm text-[#59544E]">
          Inspect confirmations, filter disputes, and record reviewed status resolutions ({count ?? 0} total).
        </p>
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        <Link
          href="/admin/donations"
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
            href={`/admin/donations?status=${st}`}
            className={`rounded-md px-3 py-1.5 font-semibold border ${
              statusFilter === st
                ? 'border-[#8B1E2B] bg-[#F9ECEE] text-[#8B1E2B]'
                : 'border-[#C9C1B6] bg-white text-[#59544E]'
            }`}
          >
            {DONATION_VERIFICATION_LABELS[st]}
          </Link>
        ))}
      </div>

      <div className="space-y-3">
        {(donations ?? []).map((d) => (
          <Card key={d.id}>
            <CardContent className="p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="brand">{d.blood_group}</Badge>
                    <Badge variant="neutral">{d.pathway}</Badge>
                    <Badge
                      variant={
                        d.verification_status === 'disputed'
                          ? 'danger'
                          : d.verification_status === 'organization_verified'
                          ? 'success'
                          : 'info'
                      }
                    >
                      {DONATION_VERIFICATION_LABELS[d.verification_status]}
                    </Badge>
                  </div>
                  <p className="text-xs text-[#59544E]">
                    Date: {formatDate(d.donation_date)} · Units: {d.units} · Facility:{' '}
                    {d.facility_name || 'N/A'} · Donor:{' '}
                    <span className="font-mono">{d.donor_user_id.slice(0, 8)}</span>
                  </p>
                </div>
              </div>

              {d.verification_status === 'disputed' && (
                <div className="border-t border-[#EFECE6] pt-2.5">
                  <AdminDecisionForm
                    endpoint="/api/donations/confirm"
                    basePayload={{
                      action: 'admin_resolve',
                      donation_id: d.id,
                    }}
                    statusKey="resolved_status"
                    statusOptions={[
                      { value: 'admin_reviewed', label: 'Admin Reviewed' },
                      { value: 'both_confirmed', label: 'Both Parties Confirmed' },
                      { value: 'organization_verified', label: 'Organization Verified' },
                      { value: 'recipient_reported', label: 'Recipient Reported' },
                      { value: 'donor_reported', label: 'Donor Reported' },
                    ]}
                    notesKey="notes"
                    notesPlaceholder="Dispute resolution note..."
                    submitLabel="Resolve Dispute"
                  />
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
                href={`/admin/donations?${new URLSearchParams({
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
                href={`/admin/donations?${new URLSearchParams({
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
