import React from 'react';
import Link from 'next/link';
import { requireUser } from '@/lib/auth/session';
import { getUserBloodRequests, getDonorRequestResponses } from '@/services/request.service';
import { getUserDonationHistory } from '@/services/donation.service';
import { getUserCampRegistrations } from '@/services/camp.service';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { DONOR_AVAILABILITY_LABELS, DONATION_VERIFICATION_LABELS } from '@/types/domain';
import { formatDate } from '@/lib/utils/cn';

export default async function DashboardOverviewPage() {
  const ctx = await requireUser('/dashboard');

  const [myRequests, myResponses, { donations }, campRegs] = await Promise.all([
    getUserBloodRequests(ctx.user.id),
    getDonorRequestResponses(ctx.user.id),
    getUserDonationHistory(ctx.user.id),
    getUserCampRegistrations(ctx.user.id),
  ]);

  const activeRequests = myRequests.filter((r) =>
    ['active', 'partially_fulfilled'].includes(r.status)
  );
  const incomingResponsesCount = activeRequests.reduce(
    (sum, r) => sum + r.responses.filter((res) => res.status !== 'withdrawn').length,
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">
            Welcome, {ctx.profile?.display_name ?? 'Member'}
          </h1>
          <p className="text-sm text-[#59544E]">
            {ctx.profile?.city}, {ctx.profile?.district}, {ctx.profile?.state}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/dashboard/donate"
            className="rounded-md bg-[#8B1E2B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#701621]"
          >
            Donate Blood
          </Link>
          <Link
            href="/dashboard/requests"
            className="rounded-md border border-[#8B1E2B] bg-white px-4 py-2 text-sm font-semibold text-[#8B1E2B] hover:bg-[#F9ECEE]"
          >
            Request Blood
          </Link>
        </div>
      </div>

      {/* Key Status Metrics */}
      {!ctx.profile?.phone && (
        <div className="rounded-md border border-[#EBD2AC] bg-[#FDF4E6] p-4 text-sm text-[#9A5B13] flex flex-wrap items-center justify-between gap-2">
          <span>
            Add your phone number in your profile so recipients or donors can coordinate with you via WhatsApp or call when you give consent.
          </span>
          <Link
            href="/dashboard/profile"
            className="font-semibold underline text-[#1F1D1A]"
          >
            Add Phone Number →
          </Link>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4 space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#59544E]">
              Donor Status
            </p>
            {ctx.donorProfile ? (
              <div className="flex items-center gap-2 pt-1">
                <Badge variant="brand">{ctx.donorProfile.blood_group}</Badge>
                <Badge
                  variant={ctx.donorProfile.availability === 'available' ? 'success' : 'warning'}
                >
                  {DONOR_AVAILABILITY_LABELS[ctx.donorProfile.availability]}
                </Badge>
              </div>
            ) : (
              <div className="pt-1">
                <p className="text-sm font-medium text-[#59544E]">Not activated</p>
                <Link
                  href="/dashboard/donor"
                  className="text-xs font-semibold text-[#8B1E2B] hover:underline"
                >
                  Enable donor profile →
                </Link>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#59544E]">
              Active Requests
            </p>
            <p className="font-editorial text-2xl font-bold text-[#1F1D1A]">
              {activeRequests.length}
            </p>
            <p className="text-xs text-[#59544E]">
              {incomingResponsesCount} incoming donor response(s)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#59544E]">
              Recorded Donations
            </p>
            <p className="font-editorial text-2xl font-bold text-[#1F1D1A]">
              {donations.filter((d) => d.verification_status !== 'disputed').length}
            </p>
            <Link
              href="/dashboard/donations"
              className="text-xs font-semibold text-[#8B1E2B] hover:underline"
            >
              View history →
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#59544E]">
              Registered Camps &amp; Offers
            </p>
            <p className="font-editorial text-2xl font-bold text-[#1F1D1A]">
              {campRegs.filter((c) => c.status !== 'cancelled').length + myResponses.length}
            </p>
            <p className="text-xs text-[#59544E]">
              {campRegs.filter((c) => c.status !== 'cancelled').length} camps · {myResponses.length} responses
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <h2 className="font-editorial text-lg font-bold text-[#1F1D1A]">
              Your Blood Requests
            </h2>
          </CardHeader>
          <CardContent>
            {myRequests.length === 0 ? (
              <p className="text-sm text-[#59544E]">
                You have not created any blood requests. You can create one for yourself, family, or a friend anytime.
              </p>
            ) : (
              <ul className="divide-y divide-[#EFECE6]">
                {myRequests.slice(0, 4).map((req) => (
                  <li key={req.id} className="py-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-[#1F1D1A]">
                        {req.blood_group} · {req.hospital_name}
                      </p>
                      <p className="text-xs text-[#59544E]">
                        {req.units_fulfilled}/{req.units_required} units fulfilled ·{' '}
                        {req.responses.length} donor(s) interested
                      </p>
                    </div>
                    <Badge variant="neutral">{req.status.replace('_', ' ')}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="font-editorial text-lg font-bold text-[#1F1D1A]">
              Recent Donations &amp; Appreciation
            </h2>
          </CardHeader>
          <CardContent>
            {donations.length === 0 ? (
              <p className="text-sm text-[#59544E]">
                No donation records yet. Confirmed donations from individuals, hospitals, or camps appear here.
              </p>
            ) : (
              <ul className="divide-y divide-[#EFECE6]">
                {donations.slice(0, 4).map((don) => (
                  <li key={don.id} className="py-3 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#1F1D1A] capitalize">
                        {don.pathway} donation · {formatDate(don.donation_date)}
                      </span>
                      <Badge
                        variant={
                          don.verification_status === 'organization_verified'
                            ? 'success'
                            : don.verification_status === 'disputed'
                            ? 'danger'
                            : 'neutral'
                        }
                      >
                        {DONATION_VERIFICATION_LABELS[don.verification_status]}
                      </Badge>
                    </div>
                    {don.thank_you_message && (
                      <p className="text-xs italic text-[#4A453F]">
                        &ldquo;{don.thank_you_message}&rdquo;
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
