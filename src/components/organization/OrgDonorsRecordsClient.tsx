'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Loader2, Search, XCircle } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { OrganizationRow } from '@/lib/auth/session';
import type { AppointmentStatus, BloodGroup, DonationPathway, DonationVerificationStatus } from '@/types/database';
import { BLOOD_GROUPS, DONATION_VERIFICATION_LABELS } from '@/types/domain';
import { ContactRevealButton } from '@/components/common/ContactRevealButton';
import { ReportButton } from '@/components/common/ReportButton';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { formatDate, futureIsoDate } from '@/lib/utils/cn';

export interface EnrichedOrgAppointment {
  id: string;
  organization_id: string;
  donor_user_id: string;
  preferred_date: string;
  preferred_slot: string | null;
  visit_type: 'walk_in' | 'appointment';
  status: AppointmentStatus;
  notes: string | null;
  created_at: string;
  donor_display_name: string;
  donor_blood_group: string | null;
  donor_city: string;
}

export interface EnrichedOrgDonation {
  id: string;
  donor_user_id: string;
  pathway: DonationPathway;
  organization_id: string | null;
  camp_id: string | null;
  blood_group: BloodGroup;
  units: number;
  donation_date: string;
  facility_name: string | null;
  verification_status: DonationVerificationStatus;
  donor_display_name: string;
  camp_event_name: string | null;
  created_at: string;
}

export function OrgDonorsRecordsClient({
  org,
  appointments,
  donations,
}: {
  org: OrganizationRow;
  appointments: EnrichedOrgAppointment[];
  donations: EnrichedOrgDonation[];
}) {
  const router = useRouter();
  const isApproved = org.verification_status === 'approved';
  const [donorUserId, setDonorUserId] = useState('');
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [lookupResults, setLookupResults] = useState<
    Array<{
      user_id: string;
      display_name: string;
      blood_group: string | null;
      city: string | null;
      district: string | null;
    }>
  >([]);
  const [walkInBloodGroup, setWalkInBloodGroup] = useState('');
  const [apptBloodGroups, setApptBloodGroups] = useState<Record<string, string>>({});
  const [donationDate, setDonationDate] = useState(() => futureIsoDate(0));
  const [units, setUnits] = useState('1');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyApptId, setBusyApptId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  async function updateAppointment(
    id: string,
    status: 'confirmed' | 'completed' | 'cancelled',
    donorId?: string,
    donorBloodGroup?: string | null
  ) {
    setBusyApptId(id);
    setMsg(null);
    try {
      if (status === 'completed' && donorId && isApproved) {
        const chosenBg = apptBloodGroups[id] || donorBloodGroup || null;
        if (!chosenBg) {
          setMsg({
            text: 'Please select the donor verified blood group before completing this donation.',
            ok: false,
          });
          return;
        }
        const res = await fetch('/api/donations/confirm', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'org_verify',
            organization_id: org.id,
            donor_user_id: donorId,
            appointment_id: id,
            donation_date: futureIsoDate(0),
            units: 1,
            blood_group: chosenBg,
            notes: 'Facility appointment completed and verified',
          }),
        });
        const json = (await res.json()) as { error?: string };
        if (!res.ok) {
          setMsg({ text: json.error || 'Could not record verified donation.', ok: false });
          return;
        }

        setMsg({
          text: 'Appointment completed and verified donation recorded for donor.',
          ok: true,
        });
        router.refresh();
        return;
      }

      const supabase = createClient();
      const { data: updatedAppt, error: updErr } = await supabase
        .from('organization_appointments')
        .update({ status })
        .eq('id', id)
        .select('id')
        .maybeSingle();

      if (updErr) {
        setMsg({ text: updErr.message, ok: false });
        return;
      }

      if (!updatedAppt) {
        setMsg({
          text: 'Appointment update could not be applied (account may be suspended or record closed).',
          ok: false,
        });
        return;
      }

      setMsg({
        text: status === 'confirmed' ? 'Visit slot confirmed.' : 'Visit appointment cancelled.',
        ok: true,
      });
      router.refresh();
    } catch {
      setMsg({ text: 'Unexpected error updating visit appointment.', ok: false });
    } finally {
      setBusyApptId(null);
    }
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
          blood_group: walkInBloodGroup || null,
          notes,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setMsg({ text: json.error || 'Could not record donation.', ok: false });
      } else {
        setMsg({ text: 'Facility-verified donation recorded.', ok: true });
        setDonorUserId('');
        setLookupQuery('');
        setLookupResults([]);
        setWalkInBloodGroup('');
        setNotes('');
        router.refresh();
      }
    } catch {
      setMsg({ text: 'Network error recording donation.', ok: false });
    } finally {
      setSaving(false);
    }
  }

  async function handleDonorLookup() {
    if (!isApproved || lookupQuery.trim().length < 3) {
      setMsg({
        text: 'Enter the donor exact registered email, 10-digit mobile number, or User UUID.',
        ok: false,
      });
      return;
    }
    setLookingUp(true);
    setMsg(null);
    try {
      const params = new URLSearchParams({
        organization_id: org.id,
        q: lookupQuery.trim(),
      });
      const res = await fetch(`/api/organizations/donor-lookup?${params.toString()}`);
      const json = (await res.json()) as {
        donors?: Array<{
          user_id: string;
          display_name: string;
          blood_group: string | null;
          city: string | null;
          district: string | null;
        }>;
        error?: string;
      };
      if (!res.ok) {
        setLookupResults([]);
        setMsg({ text: json.error || 'Donor lookup failed.', ok: false });
        return;
      }
      const list = json.donors ?? [];
      setLookupResults(list);
      if (list.length === 0) {
        setMsg({
          text: 'No active registered HERO user matched that email, mobile number, or UUID.',
          ok: false,
        });
      } else if (list.length === 1) {
        setDonorUserId(list[0].user_id);
        setWalkInBloodGroup(list[0].blood_group ?? '');
        setMsg({ text: `Selected ${list[0].display_name} for verified recording.`, ok: true });
      }
    } catch {
      setMsg({ text: 'Network error searching registered donors.', ok: false });
    } finally {
      setLookingUp(false);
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
        <div
          className={`rounded-md border p-3 text-sm ${
            msg.ok
              ? 'border-[#BBDAC7] bg-[#EAF4EE] text-[#1F6E4A]'
              : 'border-[#EBBBC1] bg-[#FDECEE] text-[#A61B2B]'
          }`}
        >
          {msg.text}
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
              {appointments.map((appt) => {
                const isBusy = busyApptId === appt.id;
                return (
                  <div
                    key={appt.id}
                    className="space-y-3 rounded-md border border-[#E3DDD4] bg-[#FAF8F5] p-3.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-[#1F1D1A]">
                          {appt.donor_display_name}
                          {appt.donor_blood_group ? ` (${appt.donor_blood_group})` : ''} ·{' '}
                          {appt.donor_city} ·{' '}
                          <span className="capitalize">{appt.visit_type.replace('_', '-')}</span>
                        </p>
                        <p className="text-[#59544E]">
                          Preferred date: {formatDate(appt.preferred_date)}{' '}
                          {appt.preferred_slot ? `(${appt.preferred_slot})` : ''}
                        </p>
                        {appt.notes && (
                          <p className="mt-1 text-[#4A453F]">&ldquo;{appt.notes}&rdquo;</p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={appt.status === 'completed' ? 'success' : 'neutral'}>
                          {appt.status}
                        </Badge>
                        {appt.status === 'pending' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={isBusy}
                            onClick={() => updateAppointment(appt.id, 'confirmed')}
                          >
                            Confirm Slot
                          </Button>
                        )}
                        {isApproved && ['pending', 'confirmed'].includes(appt.status) && (
                          <>
                            <Select
                              aria-label="Verified blood group for appointment"
                              className="h-8 w-28 text-xs"
                              value={apptBloodGroups[appt.id] ?? appt.donor_blood_group ?? ''}
                              onChange={(e) =>
                                setApptBloodGroups((prev) => ({ ...prev, [appt.id]: e.target.value }))
                              }
                            >
                              <option value="">Blood grp...</option>
                              {BLOOD_GROUPS.map((bg) => (
                                <option key={bg} value={bg}>
                                  {bg}
                                </option>
                              ))}
                            </Select>
                            <Button
                              size="sm"
                              disabled={isBusy}
                              onClick={() =>
                                updateAppointment(
                                  appt.id,
                                  'completed',
                                  appt.donor_user_id,
                                  appt.donor_blood_group
                                )
                              }
                            >
                              {isBusy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              )}
                              Complete &amp; Verify Donation
                            </Button>
                          </>
                        )}
                        {['pending', 'confirmed'].includes(appt.status) && (
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={isBusy}
                            onClick={() => updateAppointment(appt.id, 'cancelled')}
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Cancel
                          </Button>
                        )}
                      </div>
                    </div>

                    {isApproved && appt.status !== 'cancelled' && (
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <ContactRevealButton
                          contextType="organization_appointment"
                          contextId={appt.id}
                          isAuthenticated={true}
                          consentEnabled={true}
                          whatsappContext={{
                            kind: 'organization_donation',
                            organizationName: org.name,
                            city: org.city,
                          }}
                        />
                        <ReportButton targetType="user" targetId={appt.donor_user_id} label="Report user" />
                      </div>
                    )}
                  </div>
                );
              })}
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
          <CardContent className="space-y-4">
            <div className="rounded-md border border-[#E3DDD4] bg-[#FAF8F5] p-3 space-y-2.5">
              <p className="text-xs font-semibold text-[#3D3934]">
                Look up a registered HERO donor by exact email, 10-digit mobile number, or User UUID
              </p>
              <div className="flex flex-wrap gap-2">
                <Input
                  placeholder="Donor email, 10-digit mobile, or UUID..."
                  value={lookupQuery}
                  onChange={(e) => setLookupQuery(e.target.value)}
                  className="flex-1 min-w-[220px]"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={lookingUp}
                  onClick={handleDonorLookup}
                >
                  {lookingUp ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Search className="h-3.5 w-3.5" />
                  )}
                  Find Donor
                </Button>
              </div>
              {lookupResults.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {lookupResults.map((cand) => {
                    const selected = donorUserId === cand.user_id;
                    return (
                      <button
                        key={cand.user_id}
                        type="button"
                        onClick={() => {
                          setDonorUserId(cand.user_id);
                          setWalkInBloodGroup(cand.blood_group ?? '');
                        }}
                        className={`rounded-md border px-2.5 py-1.5 text-left text-xs transition ${
                          selected
                            ? 'border-[#8B1E2B] bg-[#F9ECEE] text-[#8B1E2B]'
                            : 'border-[#C9C1B6] bg-white text-[#1F1D1A] hover:bg-[#F3EFE8]'
                        }`}
                      >
                        <span className="font-semibold">{cand.display_name}</span>
                        {cand.blood_group ? ` (${cand.blood_group})` : ''}
                        {cand.city ? ` · ${cand.city}` : ''}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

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
                <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                  Verified Blood Group
                </label>
                <Select
                  value={walkInBloodGroup}
                  onChange={(e) => setWalkInBloodGroup(e.target.value)}
                >
                  <option value="">Use donor profile</option>
                  {BLOOD_GROUPS.map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </Select>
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
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                  Verification Note
                </label>
                <Input
                  placeholder="Internal verification note (optional)"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
              <div className="flex items-end">
                <Button type="submit" disabled={saving} className="w-full">
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Record Verified Donation
                </Button>
              </div>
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
                <li key={d.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <Badge variant="brand">{d.blood_group}</Badge>{' '}
                    <span className="font-semibold text-[#1F1D1A]">{d.donor_display_name}</span> ·{' '}
                    {formatDate(d.donation_date)} · {d.units} unit(s)
                    {d.camp_event_name ? ` · ${d.camp_event_name}` : ''}
                  </span>
                  <Badge variant="success">
                    {DONATION_VERIFICATION_LABELS[d.verification_status]}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
