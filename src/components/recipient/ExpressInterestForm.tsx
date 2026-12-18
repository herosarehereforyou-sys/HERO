'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2, HeartHandshake, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/input';

interface ExpressInterestFormProps {
  requestId: string;
  isAuthenticated: boolean;
  alreadyResponded: boolean;
  isOwnRequest: boolean;
}

export function ExpressInterestForm({
  requestId,
  isAuthenticated,
  alreadyResponded,
  isOwnRequest,
}: ExpressInterestFormProps) {
  const router = useRouter();
  const [message, setMessage] = useState('');
  const [shareContact, setShareContact] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(alreadyResponded);
  const [error, setError] = useState<string | null>(null);

  if (isOwnRequest) {
    return (
      <div className="rounded-md border border-[#E3DDD4] bg-[#FAF8F5] p-4 text-sm text-[#4A453F]">
        This is your own blood request. Manage incoming donors and confirm completed donations from{' '}
        <Link href="/dashboard/requests" className="font-semibold text-[#8B1E2B] underline">
          My Requests
        </Link>
        .
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="rounded-md border border-[#E3DDD4] bg-[#FAF8F5] p-4 space-y-3">
        <p className="text-sm text-[#3D3934]">
          Sign in to express interest in donating for this request and access authorized coordinator contact details.
        </p>
        <Link
          href={`/login?next=${encodeURIComponent(`/blood-requests/${requestId}`)}`}
          className="inline-flex items-center gap-2 rounded-md bg-[#8B1E2B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#701621]"
        >
          Sign in to Respond
        </Link>
      </div>
    );
  }

  if (done) {
    return (
      <div className="rounded-md border border-[#BBDAC7] bg-[#EAF4EE] p-4 space-y-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#1F6E4A]">
          <CheckCircle2 className="h-4 w-4" />
          You have expressed interest in this blood request.
        </div>
        <p className="text-xs text-[#3D3934]">
          Track coordination and report completion after donating at the hospital from{' '}
          <Link href="/dashboard/responses" className="font-semibold text-[#1F6E4A] underline">
            My Responses
          </Link>
          .
        </p>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/requests/${requestId}/respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          share_contact_consent: shareContact,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || 'Could not submit response.');
        return;
      }
      setDone(true);
      router.refresh();
    } catch {
      setError('Network error submitting interest.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-md border border-[#E3DDD4] bg-[#FAF8F5] p-4">
      <h3 className="font-editorial text-base font-bold text-[#1F1D1A]">
        Offer to Donate
      </h3>
      <p className="text-xs text-[#59544E]">
        Expressing interest notifies the requester so you can coordinate at the hospital. Expressing interest is not recorded as a completed donation until confirmed afterwards.
      </p>
      <Textarea
        placeholder="Optional note (e.g., available this afternoon, located in Shillong)"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
      />
      <label className="flex items-start gap-2 text-xs text-[#3D3934]">
        <input
          type="checkbox"
          checked={shareContact}
          onChange={(e) => setShareContact(e.target.checked)}
          className="mt-0.5 accent-[#8B1E2B]"
        />
        <span>
          Allow the requester to view my registered phone/WhatsApp contact for coordinating this donation.
        </span>
      </label>
      {error && <p className="text-xs text-[#A61B2B]">{error}</p>}
      <Button type="submit" disabled={submitting}>
        {submitting ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <HeartHandshake className="h-4 w-4" />
        )}
        Express Interest to Donate
      </Button>
    </form>
  );
}
