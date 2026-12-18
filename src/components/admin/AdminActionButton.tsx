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

  async function handleClick() {
    setBusy(true);
    try {
      const endpoint =
        payload.action === 'admin_resolve' ? '/api/donations/confirm' : '/api/admin/actions';
      await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button type="button" size="sm" variant={variant} disabled={busy} onClick={handleClick}>
      {busy ? '...' : label}
    </Button>
  );
}
