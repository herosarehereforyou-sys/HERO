'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';

export function AdminActionButton({
  payload,
  label,
  variant = 'secondary',
}: {
  payload: Record<string, unknown>;
  label: string;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setBusy(true);
    setError(null);
    try {
      const endpoint =
        payload.action === 'admin_resolve' ? '/api/donations/confirm' : '/api/admin/actions';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        setError(json.error || 'Action failed.');
      } else {
        router.refresh();
      }
    } catch {
      setError('Network error.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="inline-flex flex-col items-end gap-1">
      <Button type="button" size="sm" variant={variant} disabled={busy} onClick={handleClick}>
        {busy ? '...' : label}
      </Button>
      {error && <span className="text-[11px] text-[#A61B2B]">{error}</span>}
    </div>
  );
}
