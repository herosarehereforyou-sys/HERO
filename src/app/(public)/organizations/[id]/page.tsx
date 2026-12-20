import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, CheckCircle2, Clock, Phone, Globe, MessageSquare } from 'lucide-react';
import { getCurrentAuthContext } from '@/lib/auth/session';
import { getPublicOrganization } from '@/services/organization.service';
import { AddressLocationCard } from '@/components/common/AddressLocationCard';
import { ReportButton } from '@/components/common/ReportButton';
import { OrgAppointmentForm } from '@/components/organization/OrgAppointmentForm';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import {
  ORGANIZATION_TYPE_LABELS,
  ORG_DONATION_STATUS_LABELS,
  URGENCY_LABELS,
} from '@/types/domain';
import { buildContextualWhatsappUrl, formatDate, formatIndiaTelHref, sanitizeHttpUrl } from '@/lib/utils/cn';

export default async function PublicOrganizationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [ctx, { organization, requirements, camps }] = await Promise.all([
    getCurrentAuthContext(),
    getPublicOrganization(id),
  ]);

  if (!organization) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <Link
        href="/organizations"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#59544E] hover:text-[#1F1D1A]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Organizations Directory
      </Link>

      <Card>
        <CardContent className="p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="success">
                  <CheckCircle2 className="h-3 w-3" />
                  Verified Facility
                </Badge>
                <Badge
                  variant={
                    organization.organization_type === 'licensed_blood_bank' ? 'brand' : 'info'
                  }
                >
                  {ORGANIZATION_TYPE_LABELS[organization.organization_type]}
                </Badge>
              </div>
              <h1 className="font-editorial text-3xl font-bold text-[#1F1D1A]">
                {organization.name}
              </h1>
              <p className="text-sm text-[#59544E]">
                {organization.city}, {organization.district}, {organization.state}
              </p>
            </div>

            <Badge variant={organization.accepting_voluntary_donors ? 'success' : 'neutral'}>
              {ORG_DONATION_STATUS_LABELS[organization.donation_status]}
            </Badge>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 text-sm">
            <div className="rounded-md border border-[#EFECE6] bg-[#FAF8F5] p-4 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#59544E]">
                Donation Collection Info
              </p>
              <p>
                Walk-in donors: <strong>{organization.walk_in_allowed ? 'Allowed' : 'No'}</strong>
              </p>
              <p>
                Appointment required:{' '}
                <strong>{organization.appointment_required ? 'Yes' : 'No'}</strong>
              </p>
              {organization.opening_hours && (
                <p className="flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-[#8B1E2B]" />
                  <span>{organization.opening_hours}</span>
                </p>
              )}
              {organization.available_days?.length > 0 && (
                <p className="text-xs text-[#59544E]">
                  Days: {organization.available_days.join(', ')}
                </p>
              )}
            </div>

            <div className="rounded-md border border-[#EFECE6] bg-[#FAF8F5] p-4 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#59544E]">
                Facility Contact
              </p>
              {organization.official_phone ? (
                <div className="space-y-2">
                  <p className="flex items-center gap-1.5">
                    <Phone className="h-4 w-4 text-[#8B1E2B]" />
                    <a
                      href={formatIndiaTelHref(organization.official_phone)}
                      className="font-mono font-semibold hover:underline"
                    >
                      {organization.official_phone}
                    </a>
                  </p>
                  {(() => {
                    const waUrl = buildContextualWhatsappUrl(organization.official_phone, {
                      kind: 'organization_donation',
                      organizationName: organization.name,
                      city: organization.city,
                    });
                    return waUrl ? (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded bg-[#1F6E4A] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#175538]"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        WhatsApp Facility
                      </a>
                    ) : null;
                  })()}
                </div>
              ) : (
                <p className="text-xs text-[#59544E]">
                  Phone display is restricted; use contact instructions below.
                </p>
              )}
              {(() => {
                const safeSite = sanitizeHttpUrl(organization.website);
                return safeSite ? (
                  <p className="flex items-center gap-1.5">
                    <Globe className="h-4 w-4 text-[#8B1E2B]" />
                    <a
                      href={safeSite}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-[#8B1E2B] underline break-all"
                    >
                      {safeSite}
                    </a>
                  </p>
                ) : null;
              })()}
              {organization.contact_instructions && (
                <p className="text-xs text-[#4A453F]">{organization.contact_instructions}</p>
              )}
            </div>
          </div>

          {organization.donation_instructions && (
            <div className="rounded-md border border-[#EFECE6] bg-white p-4 text-sm text-[#3D3934]">
              <p className="mb-1 text-xs font-bold uppercase tracking-wide text-[#59544E]">
                Donor Instructions
              </p>
              <p>{organization.donation_instructions}</p>
            </div>
          )}

          <AddressLocationCard
            name={organization.name}
            address={organization.facility_address || organization.address}
            landmark={organization.landmark}
            city={organization.city}
            district={organization.district}
            state={organization.state}
            postalCode={organization.postal_code}
          />

          <OrgAppointmentForm
            organizationId={organization.id}
            organizationName={organization.name}
            acceptingVoluntaryDonors={organization.accepting_voluntary_donors}
            walkInAllowed={organization.walk_in_allowed}
            appointmentRequired={organization.appointment_required}
            isAuthenticated={Boolean(ctx.user)}
          />

          <div className="border-t border-[#EFECE6] pt-3">
            <ReportButton
              targetType="organization"
              targetId={organization.id}
              isAuthenticated={Boolean(ctx.user)}
            />
          </div>
        </CardContent>
      </Card>

      {requirements.length > 0 && (
        <Card>
          <CardHeader>
            <h2 className="font-editorial text-lg font-bold text-[#1F1D1A]">
              Active Blood Requirements at {organization.name}
            </h2>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {requirements.map((req) => (
              <div
                key={req.id}
                className="rounded-md border border-[#E3DDD4] bg-[#FAF8F5] p-3.5 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <Badge variant="brand">{req.blood_group}</Badge>
                  <Badge variant={req.urgency === 'critical' ? 'danger' : 'warning'}>
                    {URGENCY_LABELS[req.urgency]}
                  </Badge>
                </div>
                <p className="text-xs font-semibold text-[#1F1D1A]">
                  {Math.max(0, req.units_required - req.units_fulfilled)} of {req.units_required} unit(s) needed by {formatDate(req.required_date)}
                </p>
                <p className="text-xs text-[#59544E]">{req.contact_instructions}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {camps.length > 0 && (
        <Card>
          <CardHeader>
            <h2 className="font-editorial text-lg font-bold text-[#1F1D1A]">
              Upcoming Donation Camps by {organization.name}
            </h2>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {camps.map((camp) => (
              <Link
                key={camp.id}
                href={`/camps/${camp.id}`}
                className="rounded-md border border-[#E3DDD4] bg-[#FAF8F5] p-3.5 hover:border-[#8B1E2B]"
              >
                <p className="text-sm font-bold text-[#1F1D1A]">{camp.event_name}</p>
                <p className="text-xs text-[#59544E]">
                  {formatDate(camp.event_date)} · {camp.venue}, {camp.city}
                </p>
              </Link>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
