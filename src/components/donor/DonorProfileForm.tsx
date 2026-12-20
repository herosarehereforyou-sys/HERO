'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { donorProfileSchema } from '@/lib/validation/schemas';
import { BLOOD_GROUPS, type LocationOption } from '@/types/domain';
import type { BloodGroup, DonorAvailability } from '@/types/database';
import type { DonorProfileRow, ProfileRow } from '@/lib/auth/session';
import { LocationSelector } from '@/components/common/LocationSelector';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';

interface DonorProfileFormProps {
  userId: string;
  profile: ProfileRow | null;
  donorProfile: DonorProfileRow | null;
  locations: LocationOption[];
}

export function DonorProfileForm({
  userId,
  profile,
  donorProfile,
  locations,
}: DonorProfileFormProps) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(
    donorProfile?.display_name ?? profile?.display_name ?? ''
  );
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [bloodGroup, setBloodGroup] = useState<string>(
    donorProfile?.blood_group ?? ''
  );
  const [loc, setLoc] = useState({
    state: donorProfile?.state ?? profile?.state ?? 'Meghalaya',
    district: donorProfile?.district ?? profile?.district ?? 'East Khasi Hills',
    city: donorProfile?.city ?? profile?.city ?? 'Shillong',
  });
  const [locality, setLocality] = useState(donorProfile?.locality ?? profile?.locality ?? '');
  const [lastDonationDate, setLastDonationDate] = useState(
    donorProfile?.last_donation_date ?? ''
  );
  const [availability, setAvailability] = useState<DonorAvailability>(
    donorProfile?.availability ?? 'available'
  );
  const [publicListingConsent, setPublicListingConsent] = useState(
    donorProfile?.public_listing_consent ?? true
  );
  const [contactSharingConsent, setContactSharingConsent] = useState(
    donorProfile?.contact_sharing_consent ?? false
  );
  const [showContributionCount, setShowContributionCount] = useState(
    donorProfile?.show_contribution_count ?? true
  );
  const [showDonationHistory, setShowDonationHistory] = useState(
    donorProfile?.show_donation_history ?? true
  );

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setError(null);

    const parsed = donorProfileSchema.safeParse({
      display_name: displayName,
      blood_group: bloodGroup,
      state: loc.state,
      district: loc.district,
      city: loc.city,
      locality,
      last_donation_date: lastDonationDate,
      availability,
      public_listing_consent: publicListingConsent,
      contact_sharing_consent: contactSharingConsent,
      show_contribution_count: showContributionCount,
      show_donation_history: showDonationHistory,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check the donor profile fields.');
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const payload = {
        user_id: userId,
        display_name: parsed.data.display_name,
        blood_group: parsed.data.blood_group as BloodGroup,
        state: parsed.data.state,
        district: parsed.data.district,
        city: parsed.data.city,
        locality: parsed.data.locality || null,
        last_donation_date: parsed.data.last_donation_date || null,
        availability: parsed.data.availability,
        public_listing_consent: parsed.data.public_listing_consent,
        contact_sharing_consent: parsed.data.contact_sharing_consent,
        show_contribution_count: parsed.data.show_contribution_count,
        show_donation_history: parsed.data.show_donation_history,
      };

      if (phone.trim()) {
        if (phone.trim().length < 10) {
          setError('Valid mobile number (minimum 10 digits) is required.');
          return;
        }
        const { error: phoneErr } = await supabase
          .from('profiles')
          .update({ phone: phone.trim() })
          .eq('id', userId);
        if (phoneErr) {
          setError(phoneErr.message);
          return;
        }
      }

      const { error: upsertErr } = await supabase
        .from('donor_profiles')
        .upsert(payload, { onConflict: 'user_id' });

      if (upsertErr) {
        setError(upsertErr.message);
      } else {
        setMessage('Donor profile saved successfully.');
        router.refresh();
      }
    } catch {
      setError('Failed to save donor profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardContent className="p-6">
        <form onSubmit={handleSave} className="space-y-5">
          <div className="rounded-md border border-[#E3DDD4] bg-[#FAF8F5] p-3.5 text-xs text-[#4A453F]">
            <strong>Medical Screening Notice:</strong> Creating a donor profile does not certify medical eligibility. You will always undergo standard health screening by licensed professionals before donating.
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Public Display Name
              </label>
              <Input
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Blood Group
              </label>
              <Select
                required
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value)}
              >
                <option value="">Select blood group</option>
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Phone / WhatsApp (Private, consented)
              </label>
              <Input
                type="tel"
                placeholder="+91 98XXXXXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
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
            idPrefix="donor-profile"
          />

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Locality (Optional, never public)
              </label>
              <Input value={locality} onChange={(e) => setLocality(e.target.value)} />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Last Donation Date (Optional)
              </label>
              <Input
                type="date"
                value={lastDonationDate}
                onChange={(e) => setLastDonationDate(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Availability Status
              </label>
              <Select
                value={availability}
                onChange={(e) => setAvailability(e.target.value as DonorAvailability)}
              >
                <option value="available">Available</option>
                <option value="temporarily_unavailable">Temporarily Unavailable</option>
                <option value="hidden">Hidden (Not listed publicly)</option>
              </Select>
            </div>
          </div>

          <div className="space-y-2.5 border-t border-[#EFECE6] pt-4">
            <p className="text-xs font-bold uppercase tracking-wider text-[#59544E]">
              Privacy &amp; Consent Controls
            </p>
            <label className="flex items-start gap-2.5 text-sm text-[#3D3934]">
              <input
                type="checkbox"
                checked={publicListingConsent}
                onChange={(e) => setPublicListingConsent(e.target.checked)}
                className="mt-1 accent-[#8B1E2B]"
              />
              <span>
                Allow my non-sensitive donor card (display name, blood group, district, city, availability) to appear in public donor search.
              </span>
            </label>

            <label className="flex items-start gap-2.5 text-sm text-[#3D3934]">
              <input
                type="checkbox"
                checked={contactSharingConsent}
                onChange={(e) => setContactSharingConsent(e.target.checked)}
                className="mt-1 accent-[#8B1E2B]"
              />
              <span>
                Allow signed-in users to request my phone / WhatsApp contact (logged &amp; rate-limited). If unchecked, you can still respond to requests privately.
              </span>
            </label>

            <label className="flex items-start gap-2.5 text-sm text-[#3D3934]">
              <input
                type="checkbox"
                checked={showContributionCount}
                onChange={(e) => setShowContributionCount(e.target.checked)}
                className="mt-1 accent-[#8B1E2B]"
              />
              <span>Show my recorded donation count on my public donor profile.</span>
            </label>

            <label className="flex items-start gap-2.5 text-sm text-[#3D3934]">
              <input
                type="checkbox"
                checked={showDonationHistory}
                onChange={(e) => setShowDonationHistory(e.target.checked)}
                className="mt-1 accent-[#8B1E2B]"
              />
              <span>
                Show my non-sensitive contribution timeline (donation type &amp; date only — never recipient details).
              </span>
            </label>
          </div>

          {error && <p className="text-xs text-[#A61B2B]">{error}</p>}
          {message && (
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1F6E4A]">
              <CheckCircle2 className="h-4 w-4" />
              <span>{message}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {donorProfile ? 'Update Donor Profile' : 'Activate Donor Profile'}
            </Button>

            {donorProfile && donorProfile.public_listing_consent && donorProfile.availability !== 'hidden' && (
              <Link
                href={`/donors/${donorProfile.id}`}
                className="text-xs font-semibold text-[#8B1E2B] hover:underline"
              >
                Preview Public Donor Profile →
              </Link>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
