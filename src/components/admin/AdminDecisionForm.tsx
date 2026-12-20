'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';

interface StatusOption {
  value: string;
  label: string;
}

export function AdminDecisionForm({
  endpoint,
  basePayload,
  statusKey,
  statusOptions,
  notesKey,
  notesPlaceholder = 'Admin review note (optional)...',
  submitLabel = 'Save Decision',
  variant = 'primary',
}: {
  endpoint: '/api/admin/actions' | '/api/donations/confirm';
  basePayload: Record<string, unknown>;
  statusKey?: string;
  statusOptions?: StatusOption[];
  notesKey: string;
  notesPlaceholder?: string;
  submitLabel?: string;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
}) {
  const router = useRouter();
  const [selectedStatus, setSelectedStatus] = useState(statusOptions?.[0]?.value ?? '');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = {
        ...basePayload,
      };
      if (notes.trim()) {
        payload[notesKey] = notes.trim();
      }
      if (statusKey && selectedStatus) {
        payload[statusKey] = selectedStatus;
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        setError(json.error || 'Could not apply decision.');
      } else {
        setNotes('');
        router.refresh();
      }
    } catch {
      setError('Network error saving decision.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-2">
      {statusOptions && statusOptions.length > 0 && (
        <Select
          value={selectedStatus}
          onChange={(e) => setSelectedStatus(e.target.value)}
          className="h-8 w-full sm:w-44 text-xs"
        >
          {statusOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </Select>
      )}
      <Input
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder={notesPlaceholder}
        className="h-8 w-full sm:w-52 text-xs"
      />
      <Button type="submit" size="sm" variant={variant} disabled={busy}>
        {busy ? 'Saving...' : submitLabel}
      </Button>
      {error && <span className="text-[11px] text-[#A61B2B]">{error}</span>}
    </form>
  );
}
