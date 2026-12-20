'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { profileUpdateSchema } from '@/lib/validation/schemas';
import type { ProfileRow } from '@/lib/auth/session';
import type { LocationOption } from '@/types/domain';
import { LocationSelector } from '@/components/common/LocationSelector';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';

export function ProfileEditorClient({
  userId,
  email,
  profile,
  locations,
}: {
  userId: string;
  email: string;
  profile: ProfileRow | null;
  locations: LocationOption[];
}) {
  const router = useRouter();
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [displayName, setDisplayName] = useState(profile?.display_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [dob, setDob] = useState(profile?.date_of_birth ?? '');
  const [loc, setLoc] = useState({
    state: profile?.state ?? 'Meghalaya',
    district: profile?.district ?? 'East Khasi Hills',
    city: profile?.city ?? 'Shillong',
  });
  const [locality, setLocality] = useState(profile?.locality ?? '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaved(false);
    setError(null);

    const parsed = profileUpdateSchema.safeParse({
      full_name: fullName,
      display_name: displayName,
      phone,
      date_of_birth: dob,
      state: loc.state,
      district: loc.district,
      city: loc.city,
      locality,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check the profile fields.');
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const { error: updErr } = await supabase
        .from('profiles')
        .upsert({
          id: userId,
          email,
          full_name: parsed.data.full_name,
          display_name: parsed.data.display_name,
          phone: parsed.data.phone,
          date_of_birth: parsed.data.date_of_birth || null,
          state: parsed.data.state,
          district: parsed.data.district,
          city: parsed.data.city,
          locality: parsed.data.locality || null,
        });

      if (updErr) {
        setError(updErr.message);
      } else {
        setSaved(true);
        router.refresh();
      }
    } catch {
      setError('Failed to save profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardContent className="p-6">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Full Name
              </label>
              <Input required value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Display Name
              </label>
              <Input required value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">Email</label>
              <Input disabled value={email} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Phone Number
              </label>
              <Input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Date of Birth
              </label>
              <Input type="date" value={dob} onChange={(e) => setDob(e.target.value)} />
            </div>
          </div>

          <LocationSelector
            locations={locations}
            stateValue={loc.state}
            districtValue={loc.district}
            cityValue={loc.city}
            onChange={setLoc}
            required
            idPrefix="personal-profile"
          />

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#59544E]">
              Locality / Area (Optional, private)
            </label>
            <Input value={locality} onChange={(e) => setLocality(e.target.value)} />
          </div>

          {error && <p className="text-xs text-[#A61B2B]">{error}</p>}
          {saved && (
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1F6E4A]">
              <CheckCircle2 className="h-4 w-4" />
              Profile updated.
            </div>
          )}

          <Button type="submit" disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Save Profile
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
