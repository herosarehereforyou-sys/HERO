'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function DonationDisputeButton({ donationId }: { donationId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDispute() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/donations/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'dispute',
          donation_id: donationId,
          notes: 'Disputed by participant from donation history',
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || 'Could not flag dispute.');
      } else {
        router.refresh();
      }
    } catch {
      setError('Network error flagging dispute.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="inline-flex flex-col items-end gap-1">
      <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={handleDispute}>
        {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <AlertTriangle className="h-3 w-3" />}
        Dispute Record
      </Button>
      {error && <span className="text-[11px] text-[#A61B2B]">{error}</span>}
    </div>
  );
}
