'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CalendarCheck2, CheckCircle2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface CampRegistrationButtonProps {
  campId: string;
  isAuthenticated: boolean;
  initialStatus: string | null;
  campOpen?: boolean;
  closedReason?: string;
}

export function CampRegistrationButton({
  campId,
  isAuthenticated,
  initialStatus,
  campOpen = true,
  closedReason,
}: CampRegistrationButtonProps) {
  const router = useRouter();
  const [status, setStatus] = useState<string | null>(initialStatus);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isAuthenticated) {
    return (
      <div className="rounded-md border border-[#E3DDD4] bg-[#FAF8F5] p-4 space-y-3">
        <p className="text-sm text-[#3D3934]">
          Sign in to register your attendance for this blood donation camp.
        </p>
        <Link
          href={`/login?next=${encodeURIComponent(`/camps/${campId}`)}`}
          className="inline-flex rounded-md bg-[#8B1E2B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#701621]"
        >
          Sign in to Register
        </Link>
      </div>
    );
  }

  async function handleAction(action: 'register' | 'cancel') {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/camps/${campId}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, notes }),
      });
      const json = (await res.json()) as { status?: string; error?: string };
      if (!res.ok) {
        setError(json.error || 'Could not update registration.');
        return;
      }
      setStatus(json.status ?? (action === 'register' ? 'registered' : 'cancelled'));
      router.refresh();
    } catch {
      setError('Network error updating camp registration.');
    } finally {
      setLoading(false);
    }
  }

  if (status === 'registered' || status === 'attended' || status === 'donation_recorded') {
    return (
      <div className="rounded-md border border-[#BBDAC7] bg-[#EAF4EE] p-4 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#1F6E4A]">
          <CheckCircle2 className="h-4 w-4" />
          You are registered for this camp ({status.replace('_', ' ')}).
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/dashboard/camps"
            className="text-xs font-semibold text-[#1F6E4A] underline"
          >
            View in My Registered Camps
          </Link>
          {status === 'registered' && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={loading}
              onClick={() => handleAction('cancel')}
            >
              Cancel Registration
            </Button>
          )}
        </div>
        {error && <p className="text-xs text-[#A61B2B]">{error}</p>}
      </div>
    );
  }

  if (!campOpen) {
    return (
      <div className="rounded-md border border-[#E3DDD4] bg-[#F3EFE8] p-4 text-sm text-[#59544E]">
        {closedReason ?? 'This camp is currently closed for new registrations.'}
      </div>
    );
  }

  return (
    <div className="rounded-md border border-[#E3DDD4] bg-[#FAF8F5] p-4 space-y-3">
      <p className="text-sm font-semibold text-[#1F1D1A]">Register for This Donation Camp</p>
      <Input
        placeholder="Optional note (e.g., preferred arrival hour)"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />
      {error && <p className="text-xs text-[#A61B2B]">{error}</p>}
      <Button type="button" disabled={loading} onClick={() => handleAction('register')}>
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <CalendarCheck2 className="h-4 w-4" />
        )}
        Register Interest
      </Button>
    </div>
  );
}
