'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Flag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';

interface ReportButtonProps {
  targetType: 'user' | 'donor' | 'request' | 'organization' | 'donation' | 'camp';
  targetId: string;
  label?: string;
  isAuthenticated?: boolean;
}

export function ReportButton({
  targetType,
  targetId,
  label = 'Report concern',
  isAuthenticated,
}: ReportButtonProps) {
  const pathname = usePathname();
  const loginHref = pathname ? `/login?next=${encodeURIComponent(pathname)}` : '/login';
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          target_type: targetType,
          target_id: targetId,
          reason,
          details,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setStatusMsg(json.error || 'Could not submit report. Please ensure you are signed in.');
      } else {
        setStatusMsg('Report submitted for administrator review.');
        setReason('');
        setDetails('');
      }
    } catch {
      setStatusMsg('Network error submitting report.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1 text-xs font-medium text-[#59544E] hover:text-[#8B1E2B] cursor-pointer"
      >
        <Flag className="h-3.5 w-3.5" />
        {label}
      </button>
      {open &&
        (isAuthenticated === false ? (
          <div className="mt-2 space-y-2 rounded-md border border-[#E3DDD4] bg-[#FAF8F5] p-3 text-xs text-[#4A453F]">
            <p>Please sign in to submit a safety or accuracy report for admin review.</p>
            <Link href={loginHref} className="inline-block font-semibold text-[#8B1E2B] underline">
              Sign in →
            </Link>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="mt-2 space-y-2 rounded-md border border-[#E3DDD4] bg-[#FAF8F5] p-3"
          >
            <Input
              required
              placeholder="Reason (e.g. incorrect details, suspicious request)"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
            <Textarea
              placeholder="Additional details for the admin team (optional)"
              value={details}
              onChange={(e) => setDetails(e.target.value)}
            />
            <div className="flex items-center gap-2">
              <Button type="submit" size="sm" disabled={submitting}>
                {submitting ? 'Submitting...' : 'Submit Report'}
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
                Cancel
              </Button>
            </div>
            {statusMsg && <p className="text-xs text-[#4A453F]">{statusMsg}</p>}
          </form>
        ))}
    </div>
  );
}
