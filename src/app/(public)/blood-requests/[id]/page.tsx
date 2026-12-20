import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Hospital, Clock } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getCurrentAuthContext } from '@/lib/auth/session';
import { getPublicBloodRequest } from '@/services/request.service';
import { ExpressInterestForm } from '@/components/recipient/ExpressInterestForm';
import { ContactRevealButton } from '@/components/common/ContactRevealButton';
import { AddressLocationCard } from '@/components/common/AddressLocationCard';
import { ReportButton } from '@/components/common/ReportButton';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { URGENCY_LABELS } from '@/types/domain';
import { formatDateTime } from '@/lib/utils/cn';

export default async function BloodRequestDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [ctx, { request }] = await Promise.all([
    getCurrentAuthContext(),
    getPublicBloodRequest(id),
  ]);

  if (!request) {
    notFound();
  }

  let alreadyResponded = false;
  let isOwnRequest = false;
  if (ctx.user) {
    const supabase = await createClient();
    const [{ data: ownRow }, { data: respRow }] = await Promise.all([
      supabase
        .from('blood_requests')
        .select('id')
        .eq('id', id)
        .eq('requester_id', ctx.user.id)
        .maybeSingle(),
      supabase
        .from('request_responses')
        .select('id, status')
        .eq('request_id', id)
        .eq('donor_user_id', ctx.user.id)
        .maybeSingle(),
    ]);
    isOwnRequest = Boolean(ownRow);
    alreadyResponded = Boolean(respRow && respRow.status !== 'withdrawn');
  }

  const remainingUnits = Math.max(0, request.units_required - request.units_fulfilled);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <Link
        href="/blood-requests"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#59544E] hover:text-[#1F1D1A]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Blood Requests
      </Link>

      <Card>
        <CardContent className="p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="brand" className="text-sm px-3 py-0.5">
                  {request.blood_group}
                </Badge>
                <Badge
                  variant={
                    request.urgency === 'critical'
                      ? 'danger'
                      : request.urgency === 'urgent'
                      ? 'warning'
                      : 'neutral'
                  }
                >
                  {URGENCY_LABELS[request.urgency]}
                </Badge>
                <Badge variant="info">
                  {remainingUnits} of {request.units_required} unit(s) needed
                </Badge>
              </div>
              <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A] pt-1">
                {request.hospital_name}
              </h1>
              <p className="text-sm text-[#59544E]">
                Requested for: {request.relationship_to_patient} · {request.city}, {request.district}, {request.state}
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 text-sm text-[#3D3934]">
            <div className="flex items-start gap-2 rounded-md border border-[#EFECE6] bg-[#FAF8F5] p-3">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#8B1E2B]" />
              <div>
                <p className="text-xs font-semibold uppercase text-[#59544E]">Required By</p>
                <p className="font-medium">{formatDateTime(request.required_by)}</p>
              </div>
            </div>
            <div className="flex items-start gap-2 rounded-md border border-[#EFECE6] bg-[#FAF8F5] p-3">
              <Hospital className="mt-0.5 h-4 w-4 shrink-0 text-[#8B1E2B]" />
              <div>
                <p className="text-xs font-semibold uppercase text-[#59544E]">Connected Donors</p>
                <p className="font-medium">{request.responses_count} expressed interest</p>
              </div>
            </div>
          </div>

          {request.additional_info && (
            <div className="rounded-md border border-[#EFECE6] bg-white p-4 text-sm text-[#3D3934]">
              <p className="mb-1 text-xs font-bold uppercase tracking-wide text-[#59544E]">
                Coordination Notes
              </p>
              <p>{request.additional_info}</p>
            </div>
          )}

          <AddressLocationCard
            name={request.hospital_name}
            address={request.hospital_address}
            landmark={request.landmark}
            city={request.city}
            district={request.district}
            state={request.state}
            postalCode={request.postal_code}
          />

          {['active', 'partially_fulfilled'].includes(request.status) ? (
            <ExpressInterestForm
              requestId={request.id}
              isAuthenticated={Boolean(ctx.user)}
              alreadyResponded={alreadyResponded}
              isOwnRequest={isOwnRequest}
            />
          ) : (
            <div className="rounded-md border border-[#E3DDD4] bg-[#F3EFE8] p-4 text-sm text-[#59544E]">
              This blood request is currently marked{' '}
              <strong className="capitalize">{request.status.replace('_', ' ')}</strong> and is no longer accepting new donor offers.
            </div>
          )}

          {(alreadyResponded || isOwnRequest) && (
            <div className="border-t border-[#EFECE6] pt-4 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#59544E]">
                Coordinator Contact (Authorized Responders Only)
              </p>
              {['active', 'partially_fulfilled'].includes(request.status) ? (
                <ContactRevealButton
                  contextType="blood_request"
                  contextId={request.id}
                  isAuthenticated={Boolean(ctx.user)}
                  consentEnabled={true}
                  loginNextPath={`/blood-requests/${request.id}`}
                  whatsappContext={{
                    kind: 'blood_request_to_coordinator',
                    bloodGroup: request.blood_group,
                    hospitalName: request.hospital_name,
                    city: request.city,
                    district: request.district,
                  }}
                />
              ) : (
                <p className="text-xs text-[#59544E]">
                  Coordinator contact sharing is closed because this blood request is no longer active.
                </p>
              )}
            </div>
          )}

          <div className="border-t border-[#EFECE6] pt-3">
            <ReportButton
              targetType="request"
              targetId={request.id}
              isAuthenticated={Boolean(ctx.user)}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
