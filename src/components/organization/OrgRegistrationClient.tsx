'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Loader2, Upload, CheckCircle2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { LocationOption } from '@/types/domain';
import type { OrganizationType } from '@/types/database';
import { LocationSelector } from '@/components/common/LocationSelector';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';

export function OrgRegistrationClient({
  userId,
  userEmail,
  hasExistingOrg,
  locations,
}: {
  userId: string | null;
  userEmail: string | null;
  hasExistingOrg: boolean;
  locations: LocationOption[];
}) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [orgType, setOrgType] = useState<OrganizationType>('hospital');
  const [officialEmail, setOfficialEmail] = useState(userEmail ?? '');
  const [officialPhone, setOfficialPhone] = useState('');
  const [repName, setRepName] = useState('');
  const [loc, setLoc] = useState({
    state: 'Meghalaya',
    district: 'East Khasi Hills',
    city: 'Shillong',
  });
  const [address, setAddress] = useState('');
  const [landmark, setLandmark] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [website, setWebsite] = useState('');
  const [regNumber, setRegNumber] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [uploadedPaths, setUploadedPaths] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!userId) {
    return (
      <Card className="mx-auto max-w-xl">
        <CardContent className="p-6 space-y-4">
          <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">
            Hospital, Blood Bank &amp; Organization Registration
          </h1>
          <p className="text-sm text-[#59544E]">
            Sign in or create an account first to submit your facility profile and verification documents. One authorized organization account per facility is supported.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/login?next=/organization/register"
              className="rounded-md bg-[#8B1E2B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#701621]"
            >
              Sign in to Continue
            </Link>
            <Link
              href="/register?next=/organization/register"
              className="rounded-md border border-[#C9C1B6] bg-white px-4 py-2 text-sm font-semibold text-[#1F1D1A] hover:bg-[#F3EFE8]"
            >
              Create Account First
            </Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (hasExistingOrg) {
    return (
      <Card className="mx-auto max-w-xl">
        <CardContent className="p-6 space-y-4">
          <div className="flex items-center gap-2 text-[#1F6E4A]">
            <CheckCircle2 className="h-5 w-5" />
            <h1 className="font-editorial text-xl font-bold">
              Organization Already Registered
            </h1>
          </div>
          <p className="text-sm text-[#59544E]">
            Your account is already linked to an organization profile. Manage verification documents, voluntary donor acceptance, and camps in the Organization Dashboard.
          </p>
          <Link
            href="/organization"
            className="inline-flex rounded-md bg-[#8B1E2B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#701621]"
          >
            Open Organization Dashboard
          </Link>
        </CardContent>
      </Card>
    );
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0 || !userId) return;
    setUploading(true);
    setError(null);
    try {
      const supabase = createClient();
      const newPaths: string[] = [];
      for (const file of Array.from(files)) {
        if (file.size > 5 * 1024 * 1024) {
          setError(`${file.name} exceeds the 5 MB file size limit.`);
          continue;
        }
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const path = `${userId}/${Date.now()}-${safeName}`;
        const { error: upErr } = await supabase.storage
          .from('verification-documents')
          .upload(path, file, { upsert: false });
        if (upErr) {
          setError(`Upload failed for ${file.name}: ${upErr.message}`);
        } else {
          newPaths.push(path);
        }
      }
      setUploadedPaths((prev) => [...prev, ...newPaths]);
    } catch {
      setError('Failed to upload supporting documents.');
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/organizations/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          organization_type: orgType,
          official_email: officialEmail,
          official_phone: officialPhone,
          authorized_rep_name: repName,
          state: loc.state,
          district: loc.district,
          city: loc.city,
          address,
          landmark,
          postal_code: postalCode,
          website,
          registration_number: regNumber,
          license_number: licenseNumber,
          verification_document_paths: uploadedPaths,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || 'Could not register organization.');
        setSubmitting(false);
        return;
      }
      router.push('/organization');
      router.refresh();
    } catch {
      setError('Network error submitting organization registration.');
      setSubmitting(false);
    }
  }

  return (
    <Card className="mx-auto max-w-3xl">
      <CardContent className="p-6 space-y-5">
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-wider text-[#8B1E2B]">
            Organization Verification Application
          </p>
          <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">
            Register a Hospital, Licensed Blood Bank, or Donation Organization
          </h1>
          <p className="text-sm text-[#59544E]">
            Applications remain <strong>Pending</strong> until reviewed and approved by a platform administrator. Unapproved organizations are never displayed as verified facilities.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Organization Name
              </label>
              <Input required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Organization Type
              </label>
              <Select
                value={orgType}
                onChange={(e) => setOrgType(e.target.value as OrganizationType)}
              >
                <option value="hospital">Hospital</option>
                <option value="licensed_blood_bank">Licensed Blood Bank</option>
                <option value="donation_organization">Donation Organization</option>
              </Select>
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
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Authorized Representative
              </label>
              <Input
                required
                value={repName}
                onChange={(e) => setRepName(e.target.value)}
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
            idPrefix="org-reg"
          />

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#59544E]">
              Full Facility Address
            </label>
            <Textarea required value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Registration Number
              </label>
              <Input
                required
                value={regNumber}
                onChange={(e) => setRegNumber(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Blood Bank / Health License No.
              </label>
              <Input
                value={licenseNumber}
                onChange={(e) => setLicenseNumber(e.target.value)}
                placeholder="Required for blood banks"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Website (Optional)
              </label>
              <Input
                type="url"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://..."
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Landmark (Optional)
              </label>
              <Input
                placeholder="e.g. Near Police Bazar"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Postal Code (Optional)
              </label>
              <Input
                placeholder="e.g. 793001"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
              />
            </div>
          </div>

          <div className="rounded-md border border-[#E3DDD4] bg-[#FAF8F5] p-4 space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-[#59544E]">
              Supporting Verification Documents (PDF / JPG / PNG, max 5MB)
            </label>
            <p className="text-xs text-[#59544E]">
              Stored in a private bucket accessible only to your organization and authorized administrators.
            </p>
            <label className="inline-flex items-center gap-2 rounded-md border border-[#C9C1B6] bg-white px-3 py-2 text-xs font-semibold text-[#1F1D1A] hover:bg-[#F3EFE8] cursor-pointer">
              <Upload className="h-3.5 w-3.5" />
              {uploading ? 'Uploading...' : 'Select Document(s)'}
              <input
                type="file"
                multiple
                accept=".pdf,image/png,image/jpeg,image/webp"
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>
            {uploadedPaths.length > 0 && (
              <ul className="text-xs text-[#1F6E4A] space-y-1 pt-1">
                {uploadedPaths.map((p) => (
                  <li key={p}>Uploaded: {p.split('/').pop()}</li>
                ))}
              </ul>
            )}
          </div>

          {error && <p className="text-xs text-[#A61B2B]">{error}</p>}

          <Button type="submit" disabled={submitting || uploading}>
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Submit Application for Verification
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
