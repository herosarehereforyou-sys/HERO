import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Award, CheckCircle2, Droplet } from 'lucide-react';
import { getCurrentAuthContext } from '@/lib/auth/session';
import { getPublicDonorProfile } from '@/services/donor.service';
import { ContactRevealButton } from '@/components/common/ContactRevealButton';
import { ReportButton } from '@/components/common/ReportButton';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { DONOR_AVAILABILITY_LABELS, DONATION_VERIFICATION_LABELS } from '@/types/domain';
import type { DonationVerificationStatus } from '@/types/database';
import { formatDate } from '@/lib/utils/cn';

interface PublicHistoryEntry {
  id: string;
  contribution_type: 'individual' | 'hospital' | 'camp';
  donation_date: string;
  verification_status: DonationVerificationStatus;
  is_verified_by_org: boolean;
}

const CONTRIBUTION_TYPE_LABELS: Record<'individual' | 'hospital' | 'camp', string> = {
  individual: 'Individual donation',
  hospital: 'Hospital / Blood bank donation',
  camp: 'Blood donation camp',
};

export default async function PublicDonorProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [ctx, { donor }] = await Promise.all([
    getCurrentAuthContext(),
    getPublicDonorProfile(id),
  ]);

  if (!donor) {
    notFound();
  }

  const historyEntries = Array.isArray(donor.history)
    ? (donor.history as unknown as PublicHistoryEntry[])
    : [];

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <Link
        href="/find-donors"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#59544E] hover:text-[#1F1D1A]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Donor Search
      </Link>

      <Card>
        <CardContent className="p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-md bg-[#F9ECEE] text-[#8B1E2B]">
                  <Droplet className="h-5 w-5" />
                </span>
                <div>
                  <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">
                    {donor.display_name}
                  </h1>
                  <p className="text-sm text-[#59544E]">
                    {donor.blood_group} Blood Donor · {donor.city}, {donor.district}, {donor.state}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="brand" className="text-sm px-3 py-1">
                {donor.blood_group}
              </Badge>
              <Badge variant={donor.availability === 'available' ? 'success' : 'warning'}>
                {DONOR_AVAILABILITY_LABELS[donor.availability]}
              </Badge>
            </div>
          </div>

          {donor.show_contribution_count && donor.recorded_donations_count !== null && (
            <div className="rounded-md border border-[#E3DDD4] bg-[#FAF8F5] px-4 py-3 flex items-center gap-3">
              <Award className="h-5 w-5 text-[#8B1E2B]" />
              <div>
                <p className="text-sm font-semibold text-[#1F1D1A]">
                  Recorded donations: {donor.recorded_donations_count}
                </p>
                <p className="text-xs text-[#59544E]">
                  Displayed with donor consent. Private recipient details are never shared.
                </p>
              </div>
            </div>
          )}

          <div className="border-t border-[#EFECE6] pt-4 space-y-3">
            <h2 className="font-sans text-xs font-bold uppercase tracking-wider text-[#59544E]">
              Authorized Contact
            </h2>
            <ContactRevealButton
              contextType="donor_profile"
              contextId={donor.donor_id}
              isAuthenticated={Boolean(ctx.user)}
              consentEnabled={donor.contact_sharing_consent}
              loginNextPath={`/donors/${donor.donor_id}`}
              whatsappContext={{
                kind: 'donor_profile',
                bloodGroup: donor.blood_group,
              }}
            />
          </div>

          <div className="border-t border-[#EFECE6] pt-3">
            <ReportButton
              targetType="donor"
              targetId={donor.donor_id}
              isAuthenticated={Boolean(ctx.user)}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="font-editorial text-lg font-bold text-[#1F1D1A]">
            Public Contribution History
          </h2>
        </CardHeader>
        <CardContent>
          {!donor.show_donation_history ? (
            <p className="text-sm text-[#59544E]">
              This donor has chosen to keep their detailed contribution timeline private.
            </p>
          ) : historyEntries.length === 0 ? (
            <p className="text-sm text-[#59544E]">No recorded donation entries yet.</p>
          ) : (
            <ul className="divide-y divide-[#EFECE6]">
              {historyEntries.map((item) => (
                <li key={item.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#1F1D1A]">
                      {CONTRIBUTION_TYPE_LABELS[item.contribution_type]}
                    </p>
                    <p className="text-xs text-[#59544E]">{formatDate(item.donation_date)}</p>
                  </div>
                  <Badge variant={item.is_verified_by_org ? 'success' : 'neutral'}>
                    {item.is_verified_by_org && <CheckCircle2 className="h-3 w-3" />}
                    {DONATION_VERIFICATION_LABELS[item.verification_status] ?? item.verification_status}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
