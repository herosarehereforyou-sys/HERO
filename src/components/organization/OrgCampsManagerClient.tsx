'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, Loader2, Plus } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { OrganizationRow } from '@/lib/auth/session';
import type { Database } from '@/types/database';
import { BLOOD_GROUPS, type LocationOption } from '@/types/domain';
import { LocationSelector } from '@/components/common/LocationSelector';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { formatDate, futureIsoDate, localDateTimeToIso } from '@/lib/utils/cn';

type CampRow = Database['public']['Tables']['donation_camps']['Row'] & {
  registrations: {
    id: string;
    camp_id: string;
    user_id: string;
    status: string;
    notes: string | null;
    registered_at: string;
    donor_display_name?: string;
    donor_blood_group?: string | null;
    donor_city?: string;
  }[];
};

export function OrgCampsManagerClient({
  org,
  locations,
  camps,
}: {
  org: OrganizationRow;
  locations: LocationOption[];
  camps: CampRow[];
}) {
  const router = useRouter();
  const isApproved = org.verification_status === 'approved';
  const [showCreate, setShowCreate] = useState(false);

  const [eventName, setEventName] = useState('');
  const [eventDate, setEventDate] = useState(() => futureIsoDate(7));
  const [startTime, setStartTime] = useState('09:30');
  const [endTime, setEndTime] = useState('15:30');
  const [venue, setVenue] = useState('');
  const [loc, setLoc] = useState({ state: org.state, district: org.district, city: org.city });
  const [address, setAddress] = useState('');
  const [landmark, setLandmark] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [description, setDescription] = useState('');
  const [requirements, setRequirements] = useState('Carry valid photo ID; eat before donating.');
  const [contactInfo, setContactInfo] = useState(`${org.official_phone} / ${org.official_email}`);
  const [maxSlots, setMaxSlots] = useState('');
  const [deadline, setDeadline] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyRegKey, setBusyRegKey] = useState<string | null>(null);
  const [regBloodGroups, setRegBloodGroups] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<{ text: string; ok: boolean } | null>(null);

  async function handleCreateCamp(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/camps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event_name: eventName,
          event_date: eventDate,
          start_time: startTime,
          end_time: endTime,
          venue,
          state: loc.state,
          district: loc.district,
          city: loc.city,
          address,
          landmark,
          postal_code: postalCode,
          description,
          registration_requirements: requirements,
          contact_info: contactInfo,
          max_slots: maxSlots ? Number(maxSlots) : null,
          registration_deadline: deadline ? localDateTimeToIso(deadline) : '',
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || 'Could not publish camp.');
      } else {
        setShowCreate(false);
        setEventName('');
        setVenue('');
        setAddress('');
        setLandmark('');
        setPostalCode('');
        setDescription('');
        router.refresh();
      }
    } catch {
      setError('Network error creating camp.');
    } finally {
      setSaving(false);
    }
  }

  async function markCampDonation(
    campId: string,
    donorUserId: string,
    campDate: string,
    regId: string,
    profileBloodGroup?: string | null
  ) {
    const key = `${campId}:${donorUserId}`;
    const chosenBg = regBloodGroups[regId] || profileBloodGroup || null;
    if (!chosenBg) {
      setActionMsg({
        text: 'Please select the donor verified blood group before recording this camp donation.',
        ok: false,
      });
      return;
    }
    setBusyRegKey(key);
    setActionMsg(null);
    try {
      const res = await fetch('/api/donations/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'org_verify',
          organization_id: org.id,
          camp_id: campId,
          donor_user_id: donorUserId,
          donation_date: campDate,
          units: 1,
          blood_group: chosenBg,
          notes: 'Verified at blood donation camp',
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (res.ok) {
        setActionMsg({ text: 'Completed camp donation recorded & verified for donor.', ok: true });
        router.refresh();
      } else {
        setActionMsg({ text: json.error || 'Could not record camp donation.', ok: false });
      }
    } catch {
      setActionMsg({ text: 'Network error recording camp donation.', ok: false });
    } finally {
      setBusyRegKey(null);
    }
  }

  async function updateCampStatus(campId: string, status: 'completed' | 'cancelled') {
    setBusyRegKey(`status:${campId}`);
    setActionMsg(null);
    try {
      const supabase = createClient();
      const { data: updatedCamp, error: updErr } = await supabase
        .from('donation_camps')
        .update({ status })
        .eq('id', campId)
        .select('id')
        .maybeSingle();
      if (updErr) {
        setActionMsg({ text: updErr.message, ok: false });
      } else if (!updatedCamp) {
        setActionMsg({
          text: 'Could not update camp status. Your account may be suspended or unavailable.',
          ok: false,
        });
      } else {
        setActionMsg({ text: `Camp status updated to ${status}.`, ok: true });
        router.refresh();
      }
    } catch {
      setActionMsg({ text: 'Failed to update camp status.', ok: false });
    } finally {
      setBusyRegKey(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">
            Blood Donation Camps
          </h1>
          <p className="text-sm text-[#59544E]">
            Publish camps (approved organizations only), review registrations, and record verified donations.
          </p>
        </div>
        <Button type="button" disabled={!isApproved} onClick={() => setShowCreate((v) => !v)}>
          <Plus className="h-4 w-4" />
          Create Donation Camp
        </Button>
      </div>

      {actionMsg && (
        <div
          className={`rounded-md border p-3 text-sm ${
            actionMsg.ok
              ? 'border-[#BBDAC7] bg-[#EAF4EE] text-[#1F6E4A]'
              : 'border-[#E6C5BF] bg-[#FBEAE7] text-[#9E2A2B]'
          }`}
        >
          {actionMsg.text}
        </div>
      )}

      {showCreate && isApproved && (
        <Card>
          <CardHeader>
            <h2 className="font-editorial text-lg font-bold text-[#1F1D1A]">
              New Blood Donation Camp
            </h2>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateCamp} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                    Event Name
                  </label>
                  <Input required value={eventName} onChange={(e) => setEventName(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#59544E]">Venue</label>
                  <Input required value={venue} onChange={(e) => setVenue(e.target.value)} />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                    Event Date
                  </label>
                  <Input
                    type="date"
                    required
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                    Start Time
                  </label>
                  <Input
                    type="time"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                    End Time
                  </label>
                  <Input
                    type="time"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                  />
                </div>
              </div>

              <LocationSelector
                locations={locations}
                stateValue={loc.state}
                districtValue={loc.district}
                cityValue={loc.city}
                onChange={setLoc}
                required
                idPrefix="org-camp"
              />

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                  Venue Address
                </label>
                <Input required value={address} onChange={(e) => setAddress(e.target.value)} />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                    Landmark (Optional)
                  </label>
                  <Input value={landmark} onChange={(e) => setLandmark(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                    Postal Code (Optional)
                  </label>
                  <Input value={postalCode} onChange={(e) => setPostalCode(e.target.value)} />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                  Description
                </label>
                <Textarea
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                    Contact Info
                  </label>
                  <Input
                    required
                    value={contactInfo}
                    onChange={(e) => setContactInfo(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                    Max Slots (Optional)
                  </label>
                  <Input
                    type="number"
                    min={1}
                    placeholder="Leave blank if unlimited"
                    value={maxSlots}
                    onChange={(e) => setMaxSlots(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                    Registration Deadline (Optional)
                  </label>
                  <Input
                    type="datetime-local"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                  Registration Requirements (Optional)
                </label>
                <Input
                  value={requirements}
                  onChange={(e) => setRequirements(e.target.value)}
                />
              </div>

              {error && <p className="text-xs text-[#A61B2B]">{error}</p>}
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Publish Donation Camp
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="space-y-4">
        {camps.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-sm text-[#59544E]">
              No donation camps published yet.
            </CardContent>
          </Card>
        ) : (
          camps.map((camp) => (
            <Card key={camp.id}>
              <CardContent className="p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant="info">{formatDate(camp.event_date)}</Badge>
                      <Badge variant="neutral">{camp.status}</Badge>
                    </div>
                    <Link
                      href={`/camps/${camp.id}`}
                      className="mt-1 block font-editorial text-lg font-bold text-[#1F1D1A] hover:text-[#8B1E2B]"
                    >
                      {camp.event_name}
                    </Link>
                    <p className="text-xs text-[#59544E]">
                      {camp.venue}, {camp.city}, {camp.district} ·{' '}
                      {camp.registrations.filter((r) => r.status !== 'cancelled').length}{' '}
                      registration(s)
                    </p>
                  </div>
                  {['upcoming', 'ongoing'].includes(camp.status) && (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busyRegKey === `status:${camp.id}`}
                        onClick={() => updateCampStatus(camp.id, 'completed')}
                      >
                        Mark Completed
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busyRegKey === `status:${camp.id}`}
                        onClick={() => updateCampStatus(camp.id, 'cancelled')}
                      >
                        Cancel Camp
                      </Button>
                    </div>
                  )}
                </div>

                {camp.registrations.length > 0 && (
                  <div className="border-t border-[#EFECE6] pt-3 space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#59544E]">
                      Registered Attendees
                    </p>
                    {camp.registrations.map((reg) => {
                      const rowBusy = busyRegKey === `${camp.id}:${reg.user_id}`;
                      return (
                        <div
                          key={reg.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#E3DDD4] bg-[#FAF8F5] px-3 py-2 text-xs"
                        >
                          <span>
                            <strong>{reg.donor_display_name ?? `User #${reg.user_id.slice(0, 8)}`}</strong>
                            {reg.donor_blood_group ? ` (${reg.donor_blood_group})` : ''}
                            {reg.donor_city ? ` · ${reg.donor_city}` : ''} · Status:{' '}
                            <strong>{reg.status.replace('_', ' ')}</strong>
                            {reg.notes ? ` · "${reg.notes}"` : ''}
                          </span>
                          {camp.status !== 'cancelled' && reg.status === 'registered' && (
                            <div className="flex flex-wrap items-center gap-2">
                              <Select
                                aria-label="Verified blood group"
                                className="h-8 w-28 text-xs"
                                value={regBloodGroups[reg.id] ?? reg.donor_blood_group ?? ''}
                                onChange={(e) =>
                                  setRegBloodGroups((prev) => ({ ...prev, [reg.id]: e.target.value }))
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
                                variant="secondary"
                                disabled={rowBusy}
                                onClick={() =>
                                  markCampDonation(
                                    camp.id,
                                    reg.user_id,
                                    camp.event_date,
                                    reg.id,
                                    reg.donor_blood_group
                                  )
                                }
                              >
                                {rowBusy ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                )}
                                Record Verified Donation
                              </Button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
