import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, CalendarDays, Clock, MessageSquare, Phone, Users } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getCurrentAuthContext } from '@/lib/auth/session';
import { getPublicCamp } from '@/services/camp.service';
import { AddressLocationCard } from '@/components/common/AddressLocationCard';
import { ReportButton } from '@/components/common/ReportButton';
import { CampRegistrationButton } from '@/components/camps/CampRegistrationButton';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { ORGANIZATION_TYPE_LABELS } from '@/types/domain';
import { buildContextualWhatsappUrl, formatDate, formatDateTime } from '@/lib/utils/cn';
import { todayIstDateString } from '@/lib/validation/schemas';

export default async function CampDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [ctx, { camp }] = await Promise.all([
    getCurrentAuthContext(),
    getPublicCamp(id),
  ]);

  if (!camp) {
    notFound();
  }

  let regStatus: string | null = null;
  if (ctx.user) {
    const supabase = await createClient();
    const { data } = await supabase
      .from('camp_registrations')
      .select('status')
      .eq('camp_id', id)
      .eq('user_id', ctx.user.id)
      .maybeSingle();
    regStatus = data?.status ?? null;
  }

  const now = new Date();
  const todayIso = todayIstDateString();
  const pastDate = camp.event_date < todayIso;
  const pastDeadline = Boolean(
    camp.registration_deadline && new Date(camp.registration_deadline).getTime() <= now.getTime()
  );
  const slotsFull = Boolean(
    camp.max_slots !== null && camp.registered_count >= camp.max_slots
  );
  const campOpen =
    ['upcoming', 'ongoing'].includes(camp.status) && !pastDate && !pastDeadline && !slotsFull;
  const closedReason = !['upcoming', 'ongoing'].includes(camp.status)
    ? `This donation camp is ${camp.status} and is no longer accepting registrations.`
    : pastDate
    ? 'This donation camp date has passed.'
    : pastDeadline
    ? 'The registration deadline for this donation camp has passed.'
    : slotsFull
    ? 'All configured registration slots for this donation camp are full.'
    : undefined;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <Link
        href="/camps"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#59544E] hover:text-[#1F1D1A]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Donation Camps
      </Link>

      <Card>
        <CardContent className="p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="success">Approved Organizer</Badge>
                <Badge variant="info">{ORGANIZATION_TYPE_LABELS[camp.organization_type]}</Badge>
              </div>
              <h1 className="font-editorial text-3xl font-bold text-[#1F1D1A]">
                {camp.event_name}
              </h1>
              <p className="text-sm text-[#59544E]">
                Organized by{' '}
                <Link
                  href={`/organizations/${camp.organization_id}`}
                  className="font-semibold text-[#8B1E2B] hover:underline"
                >
                  {camp.organization_name}
                </Link>
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 text-sm">
            <div className="rounded-md border border-[#EFECE6] bg-[#FAF8F5] p-3">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase text-[#59544E]">
                <CalendarDays className="h-3.5 w-3.5 text-[#8B1E2B]" />
                Date
              </p>
              <p className="mt-1 font-semibold">{formatDate(camp.event_date)}</p>
            </div>
            <div className="rounded-md border border-[#EFECE6] bg-[#FAF8F5] p-3">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase text-[#59544E]">
                <Clock className="h-3.5 w-3.5 text-[#8B1E2B]" />
                Hours
              </p>
              <p className="mt-1 font-semibold">
                {camp.start_time.slice(0, 5)} – {camp.end_time.slice(0, 5)}
              </p>
            </div>
            <div className="rounded-md border border-[#EFECE6] bg-[#FAF8F5] p-3">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase text-[#59544E]">
                <Users className="h-3.5 w-3.5 text-[#8B1E2B]" />
                Registrations
              </p>
              <p className="mt-1 font-semibold">
                {camp.max_slots
                  ? `${camp.registered_count} / ${camp.max_slots} slots`
                  : `${camp.registered_count} registered`}
              </p>
            </div>
          </div>

          <div className="space-y-2 text-sm text-[#3D3934]">
            <h2 className="font-sans text-xs font-bold uppercase tracking-wider text-[#59544E]">
              About This Camp
            </h2>
            <p className="leading-relaxed">{camp.description}</p>
            {camp.registration_requirements && (
              <p className="text-xs text-[#59544E]">
                <strong>Requirements:</strong> {camp.registration_requirements}
              </p>
            )}
            {camp.registration_deadline && (
              <p className="text-xs text-[#59544E]">
                <strong>Registration deadline:</strong> {formatDateTime(camp.registration_deadline)}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <p className="flex items-center gap-1.5 text-xs text-[#4A453F]">
                <Phone className="h-3.5 w-3.5 text-[#8B1E2B]" />
                <span>Contact: {camp.contact_info}</span>
              </p>
              {(() => {
                const phoneMatch = camp.contact_info.match(/(?:\+?91[\s-]?)?[6-9]\d{9}/);
                const waUrl = phoneMatch
                  ? buildContextualWhatsappUrl(phoneMatch[0], {
                      kind: 'donation_camp',
                      campName: camp.event_name,
                      eventDate: formatDate(camp.event_date),
                      venue: camp.venue,
                    })
                  : null;
                return waUrl ? (
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded bg-[#1F6E4A] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#175538]"
                  >
                    <MessageSquare className="h-3 w-3" />
                    WhatsApp Organizer
                  </a>
                ) : null;
              })()}
            </div>
          </div>

          <AddressLocationCard
            name={camp.venue}
            address={camp.address}
            landmark={camp.landmark}
            city={camp.city}
            district={camp.district}
            state={camp.state}
            postalCode={camp.postal_code}
          />

          <CampRegistrationButton
            campId={camp.id}
            isAuthenticated={Boolean(ctx.user)}
            initialStatus={regStatus}
            campOpen={campOpen}
            closedReason={closedReason}
          />

          <div className="border-t border-[#EFECE6] pt-3">
            <ReportButton
              targetType="camp"
              targetId={camp.id}
              isAuthenticated={Boolean(ctx.user)}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
