import React from 'react';
import Link from 'next/link';
import { Award, CheckCircle2, Heart } from 'lucide-react';
import { requireUser } from '@/lib/auth/session';
import { getUserAppreciation } from '@/services/donation.service';
import { DONATION_VERIFICATION_LABELS } from '@/types/domain';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { formatDate, formatDateTime } from '@/lib/utils/cn';

export default async function DashboardAppreciationPage() {
  const ctx = await requireUser('/dashboard/appreciation');
  const donations = await getUserAppreciation(ctx.user.id);

  const thankYous = donations.filter((d) => d.thank_you_message);
  const orgVerifiedDonations = donations.filter(
    (d) => d.verification_status === 'organization_verified'
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">
            Appreciation &amp; Recognition
          </h1>
          <p className="text-sm text-[#59544E]">
            Thank-you messages from recipients and verified recognition records from authorized facilities.
          </p>
        </div>
        {ctx.donorProfile &&
          ctx.donorProfile.public_listing_consent &&
          ctx.donorProfile.availability !== 'hidden' && (
            <Link
              href={`/donors/${ctx.donorProfile.id}`}
              className="rounded-md border border-[#8B1E2B] px-3.5 py-2 text-xs font-semibold text-[#8B1E2B] hover:bg-[#F9ECEE]"
            >
              View Public Contribution Profile
            </Link>
          )}
        {ctx.donorProfile &&
          (!ctx.donorProfile.public_listing_consent ||
            ctx.donorProfile.availability === 'hidden') && (
            <Link
              href="/dashboard/donor"
              className="rounded-md border border-[#C9C1B6] px-3.5 py-2 text-xs font-semibold text-[#59544E] hover:bg-[#F3EFE8]"
            >
              Enable Public Listing to Share Profile
            </Link>
          )}
      </div>

      {donations.filter((d) => d.verification_status !== 'disputed').length > 0 && (
        <div className="rounded-lg border border-[#DFBFC4] bg-[#F9ECEE] p-4 flex items-center gap-3">
          <Heart className="h-5 w-5 shrink-0 text-[#8B1E2B]" />
          <p className="text-sm font-semibold text-[#1F1D1A]">
            Thank you for being someone&apos;s HERO. Your contribution made a difference.
          </p>
        </div>
      )}

      {/* Thank-You Notes */}
      <Card>
        <CardHeader>
          <h2 className="font-editorial text-lg font-bold text-[#1F1D1A]">
            Thank-You Messages Received ({thankYous.length})
          </h2>
        </CardHeader>
        <CardContent>
          {thankYous.length === 0 ? (
            <p className="text-sm text-[#59544E]">
              When a recipient confirms receiving blood from you and sends a thank-you note, it appears here.
            </p>
          ) : (
            <div className="space-y-3">
              {thankYous.map((item) => (
                <div
                  key={item.id}
                  className="rounded-md border border-[#DFBFC4] bg-[#F9ECEE] p-4 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs text-[#59544E]">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#8B1E2B]">
                      <Heart className="h-3.5 w-3.5" />
                      Individual Donation · {formatDate(item.donation_date)}
                    </span>
                    <Badge variant="neutral">
                      {DONATION_VERIFICATION_LABELS[item.verification_status]}
                    </Badge>
                  </div>
                  <p className="text-sm text-[#1F1D1A]">&ldquo;{item.thank_you_message}&rdquo;</p>
                  {item.thank_you_sent_at && (
                    <p className="text-[11px] text-[#78726B]">
                      Sent on {formatDateTime(item.thank_you_sent_at)}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Organization-Verified Certificates (Strictly only issued for facility-verified donations) */}
      <Card>
        <CardHeader>
          <h2 className="font-editorial text-lg font-bold text-[#1F1D1A]">
            Facility-Verified Donation Recognition ({orgVerifiedDonations.length})
          </h2>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-[#59544E]">
            HERO only issues verified donation recognition for contributions directly verified by an approved hospital, licensed blood bank, or camp organizer. Self-reported individual donations are never mislabeled as medically verified.
          </p>
          {orgVerifiedDonations.length === 0 ? (
            <p className="text-sm text-[#59544E]">No facility-verified records yet.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {orgVerifiedDonations.map((don) => (
                <div
                  key={don.id}
                  className="rounded-md border border-[#BBDAC7] bg-[#EAF4EE] p-4 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1F6E4A]">
                      <Award className="h-4 w-4" />
                      Verified Contribution Certificate
                    </span>
                    <CheckCircle2 className="h-4 w-4 text-[#1F6E4A]" />
                  </div>
                  <p className="font-editorial text-base font-bold text-[#1F1D1A]">
                    {ctx.profile?.display_name ?? 'HERO Donor'} ({don.blood_group})
                  </p>
                  <p className="text-xs text-[#3D3934]">
                    Facility: {don.facility_name ?? 'Approved Organization'} · Date:{' '}
                    {formatDate(don.donation_date)}
                  </p>
                  <p className="font-mono text-[11px] text-[#59544E]">
                    Record ID: {don.id.slice(0, 12).toUpperCase()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
