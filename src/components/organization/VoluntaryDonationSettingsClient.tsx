'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Loader2 } from 'lucide-react';
import type { OrganizationRow } from '@/lib/auth/session';
import type { Database, OrgDonationStatus } from '@/types/database';
import { WEEKDAYS } from '@/types/domain';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';

type DonationCenterRow = Database['public']['Tables']['donation_centers']['Row'];

export function VoluntaryDonationSettingsClient({
  org,
  center,
}: {
  org: OrganizationRow;
  center: DonationCenterRow | null;
}) {
  const router = useRouter();
  const isApproved = org.verification_status === 'approved';
  const [accepting, setAccepting] = useState(org.accepting_voluntary_donors);
  const [donationStatus, setDonationStatus] = useState<OrgDonationStatus>(org.donation_status);
  const [walkInAllowed, setWalkInAllowed] = useState(center?.walk_in_allowed ?? true);
  const [appointmentRequired, setAppointmentRequired] = useState(
    center?.appointment_required ?? false
  );
  const [availableDays, setAvailableDays] = useState<string[]>(
    center?.available_days ?? ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  );
  const [openingHours, setOpeningHours] = useState(center?.opening_hours ?? '9:00 AM - 4:00 PM');
  const [facilityAddress, setFacilityAddress] = useState(center?.facility_address ?? org.address);
  const [contactInstructions, setContactInstructions] = useState(center?.contact_instructions ?? '');
  const [donationInstructions, setDonationInstructions] = useState(
    center?.donation_instructions ?? ''
  );
  const [phoneAuthorized, setPhoneAuthorized] = useState(center?.phone_public_authorized ?? true);

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleDay(day: string) {
    setAvailableDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      const res = await fetch('/api/organizations/voluntary-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accepting_voluntary_donors: accepting,
          donation_status: accepting
            ? donationStatus === 'temporarily_not_accepting' || donationStatus === 'closed'
              ? appointmentRequired
                ? 'appointment_required'
                : 'accepting_walk_in'
              : donationStatus
            : donationStatus,
          walk_in_allowed: walkInAllowed,
          appointment_required: appointmentRequired,
          available_days: availableDays,
          opening_hours: openingHours,
          contact_instructions: contactInstructions,
          facility_address: facilityAddress,
          donation_instructions: donationInstructions,
          phone_public_authorized: phoneAuthorized,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || 'Could not update settings.');
      } else {
        setSaved(true);
        router.refresh();
      }
    } catch {
      setError('Network error saving settings.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardContent className="p-6">
        <form onSubmit={handleSave} className="space-y-5">
          <div className="rounded-md border border-[#DFBFC4] bg-[#F9ECEE] p-4 space-y-3">
            <div>
              <p className="text-sm font-bold text-[#1F1D1A]">
                Are you currently accepting voluntary blood donors?
              </p>
              <p className="text-xs text-[#4A453F]">
                When approved and enabled, your facility appears in the public &ldquo;Donate to a Hospital / Blood Bank&rdquo; directory even if no urgent blood requirement is published.
              </p>
            </div>

            <div className="grid gap-2 sm:grid-cols-3 text-xs">
              <label className="flex items-start gap-2 rounded border border-[#E3DDD4] bg-white p-3 cursor-pointer">
                <input
                  type="radio"
                  name="voluntary-mode"
                  disabled={!isApproved}
                  checked={accepting && donationStatus === 'accepting_walk_in'}
                  onChange={() => {
                    setAccepting(true);
                    setDonationStatus('accepting_walk_in');
                    setWalkInAllowed(true);
                    setAppointmentRequired(false);
                  }}
                  className="mt-0.5 accent-[#8B1E2B]"
                />
                <span className="font-semibold text-[#1F1D1A]">
                  Yes, walk-in donors accepted.
                </span>
              </label>

              <label className="flex items-start gap-2 rounded border border-[#E3DDD4] bg-white p-3 cursor-pointer">
                <input
                  type="radio"
                  name="voluntary-mode"
                  disabled={!isApproved}
                  checked={accepting && donationStatus === 'appointment_required'}
                  onChange={() => {
                    setAccepting(true);
                    setDonationStatus('appointment_required');
                    setWalkInAllowed(false);
                    setAppointmentRequired(true);
                  }}
                  className="mt-0.5 accent-[#8B1E2B]"
                />
                <span className="font-semibold text-[#1F1D1A]">
                  Yes, appointment required.
                </span>
              </label>

              <label className="flex items-start gap-2 rounded border border-[#E3DDD4] bg-white p-3 cursor-pointer">
                <input
                  type="radio"
                  name="voluntary-mode"
                  disabled={!isApproved}
                  checked={!accepting || donationStatus === 'temporarily_not_accepting' || donationStatus === 'closed'}
                  onChange={() => {
                    setAccepting(false);
                    setDonationStatus('temporarily_not_accepting');
                  }}
                  className="mt-0.5 accent-[#8B1E2B]"
                />
                <span className="font-semibold text-[#1F1D1A]">
                  No, currently unavailable.
                </span>
              </label>
            </div>

            {!isApproved && (
              <p className="text-xs font-semibold text-[#9A5B13]">
                Admin approval is required before enabling public voluntary donor listing.
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Donation Status
              </label>
              <Select
                value={donationStatus}
                onChange={(e) => {
                  const next = e.target.value as OrgDonationStatus;
                  if (!isApproved && (next === 'accepting_walk_in' || next === 'appointment_required')) {
                    return;
                  }
                  setDonationStatus(next);
                  if (next === 'accepting_walk_in') {
                    setAccepting(true);
                    setWalkInAllowed(true);
                    setAppointmentRequired(false);
                  } else if (next === 'appointment_required') {
                    setAccepting(true);
                    setAppointmentRequired(true);
                  } else {
                    setAccepting(false);
                  }
                }}
              >
                <option value="accepting_walk_in" disabled={!isApproved}>
                  Accepting walk-in donors
                </option>
                <option value="appointment_required" disabled={!isApproved}>
                  Appointment required
                </option>
                <option value="temporarily_not_accepting">Temporarily not accepting donors</option>
                <option value="closed">Closed</option>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Opening Hours
              </label>
              <Input
                value={openingHours}
                onChange={(e) => setOpeningHours(e.target.value)}
                placeholder="e.g. Mon–Sat, 9:00 AM – 4:00 PM"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-6 text-sm text-[#3D3934]">
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={walkInAllowed}
                onChange={(e) => setWalkInAllowed(e.target.checked)}
                className="accent-[#8B1E2B]"
              />
              Walk-in allowed
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={appointmentRequired}
                onChange={(e) => setAppointmentRequired(e.target.checked)}
                className="accent-[#8B1E2B]"
              />
              Appointment required
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={phoneAuthorized}
                onChange={(e) => setPhoneAuthorized(e.target.checked)}
                className="accent-[#8B1E2B]"
              />
              Display official phone number publicly
            </label>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-semibold text-[#59544E]">Available Days</p>
            <div className="flex flex-wrap gap-2">
              {WEEKDAYS.map((day) => {
                const selected = availableDays.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleDay(day)}
                    className={`rounded border px-3 py-1 text-xs font-semibold cursor-pointer ${
                      selected
                        ? 'border-[#8B1E2B] bg-[#F9ECEE] text-[#8B1E2B]'
                        : 'border-[#C9C1B6] bg-white text-[#59544E]'
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#59544E]">
              Donation Facility Address
            </label>
            <Input
              value={facilityAddress}
              onChange={(e) => setFacilityAddress(e.target.value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Contact Instructions
              </label>
              <Textarea
                value={contactInstructions}
                onChange={(e) => setContactInstructions(e.target.value)}
                placeholder="Blood bank desk phone extension, reception gate, etc."
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Donor Instructions
              </label>
              <Textarea
                value={donationInstructions}
                onChange={(e) => setDonationInstructions(e.target.value)}
                placeholder="Carry government photo ID, eat a light meal before donating, etc."
              />
            </div>
          </div>

          {error && <p className="text-xs text-[#A61B2B]">{error}</p>}
          {saved && (
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1F6E4A]">
              <CheckCircle2 className="h-4 w-4" />
              Voluntary donor acceptance settings saved.
            </div>
          )}

          <Button type="submit" disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Save Voluntary Donor Settings
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
