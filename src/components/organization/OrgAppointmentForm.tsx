'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { CalendarCheck2, CheckCircle2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { futureIsoDate } from '@/lib/utils/cn';

interface OrgAppointmentFormProps {
  organizationId: string;
  organizationName: string;
  acceptingVoluntaryDonors: boolean;
  walkInAllowed: boolean;
  appointmentRequired: boolean;
  isAuthenticated: boolean;
}

export function OrgAppointmentForm({
  organizationId,
  organizationName,
  acceptingVoluntaryDonors,
  walkInAllowed,
  appointmentRequired,
  isAuthenticated,
}: OrgAppointmentFormProps) {
  const [preferredDate, setPreferredDate] = useState(() => futureIsoDate(1));
  const [preferredSlot, setPreferredSlot] = useState('Morning (9:30 AM - 12:30 PM)');
  const [visitType, setVisitType] = useState<'walk_in' | 'appointment'>(
    appointmentRequired || !walkInAllowed ? 'appointment' : 'walk_in'
  );
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!acceptingVoluntaryDonors) {
    return (
      <div className="rounded-md border border-[#E3DDD4] bg-[#F3EFE8] p-4 text-sm text-[#59544E]">
        This organization is currently not accepting voluntary walk-in or scheduled donors through HERO.
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="rounded-md border border-[#E3DDD4] bg-[#FAF8F5] p-4 space-y-3">
        <p className="text-sm text-[#3D3934]">
          Sign in to express voluntary donation interest or book a visit slot at {organizationName}.
        </p>
        <Link
          href={`/login?next=${encodeURIComponent(`/organizations/${organizationId}`)}`}
          className="inline-flex rounded-md bg-[#8B1E2B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#701621]"
        >
          Sign in to Book / Express Interest
        </Link>
      </div>
    );
  }

  if (done) {
    return (
      <div className="rounded-md border border-[#BBDAC7] bg-[#EAF4EE] p-4 space-y-1.5">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#1F6E4A]">
          <CheckCircle2 className="h-4 w-4" />
          Voluntary donation interest recorded for {organizationName}
        </div>
        <p className="text-xs text-[#3D3934]">
          Your visit request appears in your{' '}
          <Link href="/dashboard/organizations" className="font-semibold underline">
            Organization Donations
          </Link>{' '}
          tab. Remember to bring a valid ID and complete standard screening at the facility.
        </p>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/organizations/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          organization_id: organizationId,
          preferred_date: preferredDate,
          preferred_slot: preferredSlot,
          visit_type: visitType,
          notes,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || 'Could not submit visit request.');
        return;
      }
      setDone(true);
    } catch {
      setError('Network error submitting donation interest.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-md border border-[#E3DDD4] bg-[#FAF8F5] p-4">
      <h3 className="font-editorial text-base font-bold text-[#1F1D1A]">
        Schedule Voluntary Donation Visit / Express Interest
      </h3>
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#59544E]">Visit Type</label>
          <Select
            value={visitType}
            onChange={(e) => setVisitType(e.target.value as 'walk_in' | 'appointment')}
          >
            {walkInAllowed && <option value="walk_in">Walk-in</option>}
            <option value="appointment">Scheduled Appointment</option>
          </Select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#59544E]">Preferred Date</label>
          <Input
            type="date"
            required
            value={preferredDate}
            onChange={(e) => setPreferredDate(e.target.value)}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#59544E]">Preferred Time</label>
          <Input
            value={preferredSlot}
            onChange={(e) => setPreferredSlot(e.target.value)}
            placeholder="e.g. 10:00 AM - 12:00 PM"
          />
        </div>
      </div>
      <Textarea
        placeholder="Optional note for the blood center (e.g., blood group, first-time donor question)"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />
      {error && <p className="text-xs text-[#A61B2B]">{error}</p>}
      <Button type="submit" disabled={submitting}>
        {submitting ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <CalendarCheck2 className="h-4 w-4" />
        )}
        Confirm Interest / Book Visit
      </Button>
    </form>
  );
}
