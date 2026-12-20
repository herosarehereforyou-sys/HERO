'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { OrganizationRow } from '@/lib/auth/session';
import type { LocationOption } from '@/types/domain';
import { LocationSelector } from '@/components/common/LocationSelector';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';

export function OrgProfileEditorClient({
  org,
  locations,
}: {
  org: OrganizationRow;
  locations: LocationOption[];
}) {
  const router = useRouter();
  const [name, setName] = useState(org.name);
  const [officialEmail, setOfficialEmail] = useState(org.official_email);
  const [officialPhone, setOfficialPhone] = useState(org.official_phone);
  const [repName, setRepName] = useState(org.authorized_rep_name);
  const [loc, setLoc] = useState({
    state: org.state,
    district: org.district,
    city: org.city,
  });
  const [address, setAddress] = useState(org.address);
  const [landmark, setLandmark] = useState(org.landmark ?? '');
  const [postalCode, setPostalCode] = useState(org.postal_code ?? '');
  const [website, setWebsite] = useState(org.website ?? '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length < 3 || officialPhone.trim().length < 10 || address.trim().length < 5) {
      setError('Please enter a valid organization name, 10+ digit official phone, and full address.');
      return;
    }
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      const supabase = createClient();
      const { error: updErr } = await supabase
        .from('organizations')
        .update({
          name: name.trim(),
          official_email: officialEmail.trim(),
          official_phone: officialPhone.trim(),
          authorized_rep_name: repName.trim(),
          state: loc.state,
          district: loc.district,
          city: loc.city,
          address: address.trim(),
          landmark: landmark.trim() || null,
          postal_code: postalCode.trim() || null,
          website: website.trim() || null,
        })
        .eq('id', org.id);

      if (updErr) setError(updErr.message);
      else {
        setSaved(true);
        router.refresh();
      }
    } catch {
      setError('Failed to save organization profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardContent className="p-6">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Organization Name
              </label>
              <Input required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Authorized Representative
              </label>
              <Input required value={repName} onChange={(e) => setRepName(e.target.value)} />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Official Email
              </label>
              <Input
                type="email"
                required
                value={officialEmail}
                onChange={(e) => setOfficialEmail(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Official Phone
              </label>
              <Input
                type="tel"
                required
                value={officialPhone}
                onChange={(e) => setOfficialPhone(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">Website</label>
              <Input type="url" value={website} onChange={(e) => setWebsite(e.target.value)} />
            </div>
          </div>

          <LocationSelector
            locations={locations}
            stateValue={loc.state}
            districtValue={loc.district}
            cityValue={loc.city}
            onChange={setLoc}
            required
            idPrefix="org-profile"
          />

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#59544E]">
              Full Address
            </label>
            <Textarea required value={address} onChange={(e) => setAddress(e.target.value)} />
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

          {error && <p className="text-xs text-[#A61B2B]">{error}</p>}
          {saved && (
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1F6E4A]">
              <CheckCircle2 className="h-4 w-4" />
              Organization profile updated.
            </div>
          )}

          <Button type="submit" disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Save Organization Profile
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
