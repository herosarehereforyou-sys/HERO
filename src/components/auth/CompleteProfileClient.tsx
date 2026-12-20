'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { completeProfileSchema } from '@/lib/validation/schemas';
import { sanitizeNextPath } from '@/lib/utils/cn';
import { BLOOD_GROUPS, type LocationOption } from '@/types/domain';
import type { AccountIntent, BloodGroup } from '@/types/database';
import type { ProfileRow } from '@/lib/auth/session';
import { LocationSelector } from '@/components/common/LocationSelector';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';

interface CompleteProfileClientProps {
  userId: string;
  email: string;
  googleName: string;
  existingProfile: ProfileRow | null;
  locations: LocationOption[];
  nextPath: string;
  isSuspended?: boolean;
}

export function CompleteProfileClient({
  userId,
  email,
  googleName,
  existingProfile,
  locations,
  nextPath,
  isSuspended = false,
}: CompleteProfileClientProps) {
  const router = useRouter();
  const [fullName, setFullName] = useState(
    existingProfile?.full_name || googleName || ''
  );
  const [displayName, setDisplayName] = useState(
    existingProfile?.display_name || googleName || ''
  );
  const [phone, setPhone] = useState(existingProfile?.phone ?? '');
  const [dob, setDob] = useState(existingProfile?.date_of_birth ?? '');
  const [accountIntent, setAccountIntent] = useState<AccountIntent>(
    existingProfile?.account_intent ?? 'both'
  );
  const [bloodGroup, setBloodGroup] = useState<string>('');
  const [contactSharingConsent, setContactSharingConsent] = useState(false);
  const [loc, setLoc] = useState({
    state: 'Meghalaya',
    district: existingProfile?.district ?? 'East Khasi Hills',
    city: existingProfile?.city ?? 'Shillong',
  });
  const [locality, setLocality] = useState(existingProfile?.locality ?? '');
  const [acceptTerms, setAcceptTerms] = useState(Boolean(existingProfile?.terms_accepted_at));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = completeProfileSchema.safeParse({
      full_name: fullName,
      display_name: displayName || fullName,
      phone,
      date_of_birth: dob,
      account_intent: accountIntent,
      blood_group: bloodGroup,
      contact_sharing_consent: contactSharingConsent,
      state: loc.state,
      district: loc.district,
      city: loc.city,
      locality,
      accept_terms: acceptTerms,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check the required fields.');
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const nowIso = new Date().toISOString();

      const { error: upsertErr } = await supabase.from('profiles').upsert({
        id: userId,
        email,
        full_name: parsed.data.full_name,
        display_name: parsed.data.display_name,
        phone: parsed.data.phone,
        date_of_birth: parsed.data.date_of_birth,
        account_intent: parsed.data.account_intent,
        state: parsed.data.state,
        district: parsed.data.district,
        city: parsed.data.city,
        locality: parsed.data.locality || null,
        profile_completed: true,
        terms_accepted_at: existingProfile?.terms_accepted_at ?? nowIso,
        privacy_accepted_at: existingProfile?.privacy_accepted_at ?? nowIso,
      });

      if (upsertErr) {
        setError(upsertErr.message);
        setSaving(false);
        return;
      }

      if (
        (parsed.data.account_intent === 'donor' || parsed.data.account_intent === 'both') &&
        parsed.data.blood_group
      ) {
        const { data: existingDonor } = await supabase
          .from('donor_profiles')
          .select('id')
          .eq('user_id', userId)
          .maybeSingle();

        if (existingDonor) {
          const { error: donorUpdateErr } = await supabase
            .from('donor_profiles')
            .update({
              display_name: parsed.data.display_name,
              blood_group: parsed.data.blood_group as BloodGroup,
              state: parsed.data.state,
              district: parsed.data.district,
              city: parsed.data.city,
              locality: parsed.data.locality || null,
            })
            .eq('user_id', userId);
          if (donorUpdateErr) {
            setError(donorUpdateErr.message);
            setSaving(false);
            return;
          }
        } else {
          const { error: donorInsertErr } = await supabase.from('donor_profiles').insert({
            user_id: userId,
            display_name: parsed.data.display_name,
            blood_group: parsed.data.blood_group as BloodGroup,
            state: parsed.data.state,
            district: parsed.data.district,
            city: parsed.data.city,
            locality: parsed.data.locality || null,
            availability: 'available',
            public_listing_consent: true,
            contact_sharing_consent: parsed.data.contact_sharing_consent,
          });
          if (donorInsertErr) {
            setError(donorInsertErr.message);
            setSaving(false);
            return;
          }
        }
      }

      router.push(sanitizeNextPath(nextPath, '/dashboard'));
      router.refresh();
    } catch {
      setError('Unexpected error saving your profile.');
      setSaving(false);
    }
  }

  return (
    <Card className="w-full max-w-xl">
      <CardContent className="p-6 space-y-5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 rounded bg-[#EAF4EE] px-2.5 py-1 text-xs font-semibold text-[#1F6E4A]">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Google Account Connected
          </div>
          <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">
            Complete Your HERO Profile
          </h1>
          <p className="text-sm text-[#59544E]">
            Confirm your role, mobile number, and Meghalaya location so you can donate, request blood, or coordinate safely.
          </p>
        </div>

        {isSuspended && (
          <div className="rounded-md border border-[#EBBBC1] bg-[#FDECEE] p-3 text-xs text-[#A61B2B]">
            <strong>Account Suspended:</strong> Your HERO account is currently suspended and profile changes are disabled. Contact an administrator if you believe this is an error.
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Full Name (Private)
              </label>
              <Input required value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Public Display Name
              </label>
              <Input required value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">Email</label>
              <Input disabled value={email} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Mobile Number
              </label>
              <Input
                type="tel"
                required
                placeholder="+91 98XXXXXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Date of Birth (18+)
              </label>
              <Input
                type="date"
                required
                value={dob}
                onChange={(e) => setDob(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Account Role
              </label>
              <Select
                value={accountIntent}
                onChange={(e) => setAccountIntent(e.target.value as AccountIntent)}
              >
                <option value="both">Both Donor and Seeker</option>
                <option value="donor">Donor</option>
                <option value="seeker">Blood Seeker</option>
              </Select>
            </div>

            {(accountIntent === 'donor' || accountIntent === 'both') && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                  Blood Group (Optional now, enables donor card)
                </label>
                <Select value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)}>
                  <option value="">Select later in Dashboard</option>
                  {BLOOD_GROUPS.map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </Select>
              </div>
            )}
          </div>

          <LocationSelector
            locations={locations}
            stateValue={loc.state}
            districtValue={loc.district}
            cityValue={loc.city}
            onChange={setLoc}
            required
            idPrefix="complete-profile"
          />

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#59544E]">
              Locality / Area (Optional, kept private)
            </label>
            <Input
              value={locality}
              onChange={(e) => setLocality(e.target.value)}
              placeholder="e.g. Laitumkhrah"
            />
          </div>

          {(accountIntent === 'donor' || accountIntent === 'both') && bloodGroup && (
            <label className="flex items-start gap-2 rounded-md border border-[#E3DDD4] bg-[#FAF8F5] p-3 text-xs text-[#3D3934]">
              <input
                type="checkbox"
                checked={contactSharingConsent}
                onChange={(e) => setContactSharingConsent(e.target.checked)}
                className="mt-0.5 accent-[#8B1E2B]"
              />
              <span>
                Allow signed-in HERO users to view my phone / WhatsApp contact when coordinating an urgent blood need (you can change this anytime in Donor Profile).
              </span>
            </label>
          )}

          <label className="flex items-start gap-2 text-xs text-[#3D3934]">
            <input
              type="checkbox"
              checked={acceptTerms}
              onChange={(e) => setAcceptTerms(e.target.checked)}
              className="mt-0.5 accent-[#8B1E2B]"
            />
            <span>
              I accept the{' '}
              <Link href="/privacy" className="text-[#8B1E2B] underline">
                Privacy Policy
              </Link>{' '}
              and{' '}
              <Link href="/terms" className="text-[#8B1E2B] underline">
                Terms of Use
              </Link>
              , and understand HERO is a coordination platform, not a medical authority.
            </span>
          </label>

          {error && <p className="text-xs text-[#A61B2B]">{error}</p>}

          <Button type="submit" className="w-full" disabled={saving || isSuspended}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Save Profile &amp; Continue to Dashboard
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
