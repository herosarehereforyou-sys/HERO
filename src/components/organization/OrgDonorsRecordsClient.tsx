'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { OrganizationRow } from '@/lib/auth/session';
import type { Database } from '@/types/database';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { formatDate } from '@/lib/utils/cn';

type AppointmentRow = Database['public']['Tables']['organization_appointments']['Row'];
type DonationRow = Database['public']['Tables']['donations']['Row'];

export function OrgDonorsRecordsClient({
  org,
  appointments,
  donations,
}: {
  org: OrganizationRow;
  appointments: AppointmentRow[];
  donations: DonationRow[];
}) {
  const router = useRouter();
  const isApproved = org.verification_status === 'approved';
  const [donorUserId, setDonorUserId] = useState('');
  const [donationDate, setDonationDate] = useState(new Date().toISOString().slice(0, 10));
  const [units, setUnits] = useState('1');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function updateAppointment(
    id: string,
    status: 'confirmed' | 'completed' | 'cancelled',
    donorId?: string
  ) {
    setMsg(null);
    const supabase = createClient();
    await supabase.from('organization_appointments').update({ status }).eq('id', id);

    if (status === 'completed' && donorId && isApproved) {
      await fetch('/api/donations/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'org_verify',
          organization_id: org.id,
          donor_user_id: donorId,
          donation_date: new Date().toISOString().slice(0, 10),
          units: 1,
          notes: 'Facility appointment completed and verified',
        }),
      });
      setMsg('Appointment completed and verified donation recorded for donor.');
    }
    router.refresh();
  }

  async function handleManualRecord(e: React.FormEvent) {
    e.preventDefault();
    if (!isApproved) return;
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch('/api/donations/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'org_verify',
          organization_id: org.id,
          donor_user_id: donorUserId.trim(),
          donation_date: donationDate,
          units: Number(units),
          notes,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setMsg(json.error || 'Could not record donation.');
      } else {
        setMsg('Facility-verified donation recorded.');
        setDonorUserId('');
        setNotes('');
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">
          Donor Interest &amp; Facility Donation Records
        </h1>
        <p className="text-sm text-[#59544E]">
          Confirm donor visit appointments and record completed donations after internal screening and verification.
        </p>
      </div>

      {msg && (
        <div className="rounded-md border border-[#BBDAC7] bg-[#EAF4EE] p-3 text-sm text-[#1F6E4A]">
          {msg}
        </div>
      )}

      <Card>
        <CardHeader>
          <h2 className="font-editorial text-lg font-bold text-[#1F1D1A]">
            Incoming Voluntary Donor Visits ({appointments.length})
          </h2>
        </CardHeader>
        <CardContent>
          {appointments.length === 0 ? (
            <p className="text-sm text-[#59544E]">No scheduled voluntary visits yet.</p>
          ) : (
            <div className="space-y-3">
              {appointments.map((appt) => (
                <div
                  key={appt.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#E3DDD4] bg-[#FAF8F5] p-3.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#1F1D1A]">
                      Donor ID: <span className="font-mono">{appt.donor_user_id}</span> ·{' '}
                      <span className="capitalize">{appt.visit_type.replace('_', '-')}</span>
                    </p>
                    <p className="text-[#59544E]">
                      Preferred date: {formatDate(appt.preferred_date)}{' '}
                      {appt.preferred_slot ? `(${appt.preferred_slot})` : ''}
                    </p>
                    {appt.notes && <p className="mt-1 text-[#4A453F]">&ldquo;{appt.notes}&rdquo;</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={appt.status === 'completed' ? 'success' : 'neutral'}>
                      {appt.status}
                    </Badge>
                    {appt.status === 'pending' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => updateAppointment(appt.id, 'confirmed')}
                      >
                        Confirm Slot
                      </Button>
                    )}
                    {isApproved && ['pending', 'confirmed'].includes(appt.status) && (
                      <Button
                        size="sm"
                        onClick={() =>
                          updateAppointment(appt.id, 'completed', appt.donor_user_id)
                        }
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Complete &amp; Verify Donation
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {isApproved && (
        <Card>
          <CardHeader>
            <h2 className="font-editorial text-lg font-bold text-[#1F1D1A]">
              Record Verified Walk-In Donation
            </h2>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleManualRecord} className="grid gap-3 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                  Registered Donor User UUID
                </label>
                <Input
                  required
                  placeholder="Donor user UUID"
                  value={donorUserId}
                  onChange={(e) => setDonorUserId(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#59544E]">Date</label>
                <Input
                  type="date"
                  required
                  value={donationDate}
                  onChange={(e) => setDonationDate(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#59544E]">Units</label>
                <Input
                  type="number"
                  min={1}
                  max={5}
                  value={units}
                  onChange={(e) => setUnits(e.target.value)}
                />
              </div>
              <div className="sm:col-span-3">
                <Input
                  placeholder="Internal verification note (optional)"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Record Verified Donation
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <h2 className="font-editorial text-lg font-bold text-[#1F1D1A]">
            Facility Donation Records ({donations.length})
          </h2>
        </CardHeader>
        <CardContent>
          {donations.length === 0 ? (
            <p className="text-sm text-[#59544E]">No facility donations recorded yet.</p>
          ) : (
            <ul className="divide-y divide-[#EFECE6] text-xs">
              {donations.map((d) => (
                <li key={d.id} className="py-2.5 flex items-center justify-between gap-2">
                  <span>
                    <Badge variant="brand">{d.blood_group}</Badge>{' '}
                    <span className="font-mono">{d.donor_user_id.slice(0, 8)}</span> ·{' '}
                    {formatDate(d.donation_date)} · {d.units} unit(s)
                  </span>
                  <Badge variant="success">{d.verification_status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
