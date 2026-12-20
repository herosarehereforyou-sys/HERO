import React from 'react';
import { requireUser } from '@/lib/auth/session';
import { getUserDonationHistory } from '@/services/donation.service';
import { DONATION_VERIFICATION_LABELS } from '@/types/domain';
import { DonationDisputeButton } from '@/components/donations/DonationDisputeButton';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { formatDate } from '@/lib/utils/cn';

export default async function DashboardDonationsPage() {
  const ctx = await requireUser('/dashboard/donations');
  const { donations } = await getUserDonationHistory(ctx.user.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">
          My Donation History
        </h1>
        <p className="text-sm text-[#59544E]">
          Every donation distinguishes clearly between self-reported confirmations and organization-verified facility records.
        </p>
      </div>

      {donations.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-sm text-[#59544E]">
            No recorded donations yet.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {donations.map((don) => (
            <Card key={don.id}>
              <CardContent className="p-4 flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="brand">{don.blood_group}</Badge>
                    <span className="text-sm font-bold text-[#1F1D1A] capitalize">
                      {don.pathway} pathway · {don.units} unit(s)
                    </span>
                  </div>
                  <p className="text-xs text-[#59544E]">
                    {formatDate(don.donation_date)}
                    {don.organization_name || don.facility_name
                      ? ` · ${don.organization_name ?? don.facility_name}`
                      : ''}
                    {don.camp_event_name ? ` (${don.camp_event_name})` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant={
                      don.verification_status === 'organization_verified'
                        ? 'success'
                        : don.verification_status === 'disputed'
                        ? 'danger'
                        : don.verification_status === 'both_confirmed'
                        ? 'info'
                        : 'neutral'
                    }
                  >
                    {DONATION_VERIFICATION_LABELS[don.verification_status]}
                  </Badge>
                  {don.pathway === 'individual' &&
                    ['recipient_reported', 'donor_reported', 'both_confirmed'].includes(
                      don.verification_status
                    ) && <DonationDisputeButton donationId={don.id} />}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
