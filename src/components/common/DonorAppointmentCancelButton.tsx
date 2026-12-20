'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';

export function DonorAppointmentCancelButton({ appointmentId }: { appointmentId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCancel() {
    setBusy(true);
    setError(null);
    try {
      const supabase = createClient();
      const { data: updatedAppt, error: updErr } = await supabase
        .from('organization_appointments')
        .update({ status: 'cancelled' })
        .eq('id', appointmentId)
        .select('id')
        .maybeSingle();
      if (updErr) {
        setError(updErr.message);
      } else if (!updatedAppt) {
        setError('Could not cancel visit (account suspended or appointment closed).');
      } else {
        router.refresh();
      }
    } catch {
      setError('Could not cancel visit.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="inline-flex flex-col items-end gap-1">
      <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={handleCancel}>
        {busy && <Loader2 className="h-3 w-3 animate-spin" />}
        Cancel Visit
      </Button>
      {error && <span className="text-[11px] text-[#A61B2B]">{error}</span>}
    </div>
  );
}
