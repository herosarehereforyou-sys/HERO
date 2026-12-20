'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { DONATION_VERIFICATION_LABELS } from '@/types/domain';
import type { DonationVerificationStatus } from '@/types/database';
import { ContactRevealButton } from '@/components/common/ContactRevealButton';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { formatDateTime } from '@/lib/utils/cn';

interface DonorResponseItem {
  id: string;
  request_id: string;
  status: string;
  message: string | null;
  created_at: string;
  request: {
    id: string;
    blood_group: string;
    units_required: number;
    units_fulfilled: number;
    hospital_name: string;
    hospital_address: string;
    district: string;
    city: string;
    required_by: string;
    urgency: string;
    status: string;
  } | null;
  donation: {
    id: string;
    verification_status: DonationVerificationStatus;
    thank_you_message: string | null;
    donation_date: string;
  } | null;
}

export function MyResponsesManager({ responses }: { responses: DonorResponseItem[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function handleDonorConfirm(requestId: string) {
    setBusyId(requestId);
    setMsg(null);
    try {
      const res = await fetch('/api/donations/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'donor_confirm',
          request_id: requestId,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setMsg(json.error || 'Could not report donation.');
      } else {
        setMsg('Recorded your donation report. Waiting for recipient confirmation if not yet confirmed.');
        router.refresh();
      }
    } catch {
      setMsg('Network error reporting donation.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDispute(donationId: string) {
    setBusyId(donationId);
    setMsg(null);
    try {
      const res = await fetch('/api/donations/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'dispute',
          donation_id: donationId,
          notes: 'Disputed by donor from My Responses',
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setMsg(json.error || 'Could not dispute donation record.');
      } else {
        setMsg('Donation flagged for administrator review.');
        router.refresh();
      }
    } catch {
      setMsg('Network error flagging donation.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleWithdraw(responseId: string) {
    setBusyId(responseId);
    setMsg(null);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('request_responses')
        .update({ status: 'withdrawn' })
        .eq('id', responseId);
      if (error) {
        setMsg(error.message);
      } else {
        setMsg('Offer withdrawn.');
        router.refresh();
      }
    } catch {
      setMsg('Could not withdraw offer.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">
          My Responses &amp; Offers to Donate
        </h1>
        <p className="text-sm text-[#59544E]">
          Track blood requests you offered to help with, coordinate contact, and report when you have donated.
        </p>
      </div>

      {msg && (
        <div className="rounded-md border border-[#BBDAC7] bg-[#EAF4EE] p-3 text-sm text-[#1F6E4A]">
          {msg}
        </div>
      )}

      {responses.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-sm text-[#59544E] space-y-2">
            <p>You have not offered to donate to an individual request yet.</p>
            <Link href="/donate/person" className="text-xs font-semibold text-[#8B1E2B] underline">
              Browse active blood requests →
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {responses.map((resp) => {
            const req = resp.request;
            const canDonorConfirm =
              resp.status !== 'withdrawn' &&
              (!resp.donation ||
                resp.donation.verification_status === 'recipient_reported');

            return (
              <Card key={resp.id}>
                <CardContent className="p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        {req && <Badge variant="brand">{req.blood_group}</Badge>}
                        <Badge variant="neutral">{resp.status}</Badge>
                        {resp.donation && (
                          <Badge
                            variant={
                              resp.donation.verification_status === 'both_confirmed'
                                ? 'success'
                                : resp.donation.verification_status === 'disputed'
                                ? 'danger'
                                : 'info'
                            }
                          >
                            {DONATION_VERIFICATION_LABELS[resp.donation.verification_status]}
                          </Badge>
                        )}
                      </div>
                      <h2 className="mt-1 font-editorial text-lg font-bold text-[#1F1D1A]">
                        {req?.hospital_name ?? 'Blood Request'}
                      </h2>
                      {req && (
                        <p className="text-xs text-[#59544E]">
                          {req.city}, {req.district} · Needed by {formatDateTime(req.required_by)}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {canDonorConfirm && req && (
                        <Button
                          type="button"
                          size="sm"
                          disabled={busyId === req.id}
                          onClick={() => handleDonorConfirm(req.id)}
                        >
                          {busyId === req.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                          I donated blood
                        </Button>
                      )}
                      {resp.status === 'interested' && !resp.donation && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={busyId === resp.id}
                          onClick={() => handleWithdraw(resp.id)}
                        >
                          Withdraw Offer
                        </Button>
                      )}
                      {resp.donation && resp.donation.verification_status !== 'disputed' && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={busyId === resp.donation.id}
                          onClick={() => handleDispute(resp.donation!.id)}
                        >
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Dispute
                        </Button>
                      )}
                    </div>
                  </div>

                  {resp.donation?.thank_you_message && (
                    <div className="rounded-md border border-[#DFBFC4] bg-[#F9ECEE] p-3 text-xs text-[#1F1D1A]">
                      <strong>Thank-you from recipient:</strong> &ldquo;
                      {resp.donation.thank_you_message}&rdquo;
                    </div>
                  )}

                  {req && resp.status !== 'withdrawn' && (
                    <ContactRevealButton
                      contextType="blood_request"
                      contextId={req.id}
                      isAuthenticated={true}
                      consentEnabled={true}
                      whatsappContext={{
                        kind: 'blood_request_to_coordinator',
                        bloodGroup: req.blood_group,
                        hospitalName: req.hospital_name,
                        city: req.city,
                        district: req.district,
                      }}
                    />
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
