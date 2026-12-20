'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Search, Shield } from 'lucide-react';
import { BLOOD_GROUPS, DONOR_AVAILABILITY_LABELS, type LocationOption } from '@/types/domain';
import type { BloodGroup, DonorAvailability } from '@/types/database';
import { LocationSelector } from '@/components/common/LocationSelector';
import { ContactRevealButton } from '@/components/common/ContactRevealButton';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';

export interface PublicDonorCard {
  donor_id: string;
  display_name: string;
  blood_group: BloodGroup;
  state: string;
  district: string;
  city: string;
  availability: DonorAvailability;
  show_contribution_count: boolean;
  recorded_donations_count: number | null;
  contact_sharing_consent: boolean;
}

interface PublicDonorSearchClientProps {
  locations: LocationOption[];
  initialFilters: {
    blood_group: string;
    state: string;
    district: string;
    city: string;
    availability: string;
  };
  donors: PublicDonorCard[];
  isAuthenticated: boolean;
  schemaError: string | null;
}

export function PublicDonorSearchClient(props: PublicDonorSearchClientProps) {
  return <PublicDonorSearchInner key={JSON.stringify(props.initialFilters)} {...props} />;
}

function PublicDonorSearchInner({
  locations,
  initialFilters,
  donors,
  isAuthenticated,
  schemaError,
}: PublicDonorSearchClientProps) {
  const router = useRouter();
  const [bloodGroup, setBloodGroup] = useState(initialFilters.blood_group);
  const [loc, setLoc] = useState({
    state: initialFilters.state || 'Meghalaya',
    district: initialFilters.district,
    city: initialFilters.city,
  });
  const [availability, setAvailability] = useState(initialFilters.availability);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (bloodGroup) params.set('blood_group', bloodGroup);
    if (loc.state) params.set('state', loc.state);
    if (loc.district) params.set('district', loc.district);
    if (loc.city) params.set('city', loc.city);
    if (availability) params.set('availability', availability);
    router.push(`/find-donors?${params.toString()}`);
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="p-5">
          <form onSubmit={handleSearch} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label
                  htmlFor="filter-blood-group"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#59544E]"
                >
                  Blood Group
                </label>
                <Select
                  id="filter-blood-group"
                  value={bloodGroup}
                  onChange={(e) => setBloodGroup(e.target.value)}
                >
                  <option value="">All Blood Groups</option>
                  {BLOOD_GROUPS.map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <label
                  htmlFor="filter-availability"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#59544E]"
                >
                  Availability
                </label>
                <Select
                  id="filter-availability"
                  value={availability}
                  onChange={(e) => setAvailability(e.target.value)}
                >
                  <option value="">Available &amp; Temporary</option>
                  <option value="available">Available Only</option>
                  <option value="temporarily_unavailable">Temporarily Unavailable</option>
                </Select>
              </div>

              <div className="sm:col-span-2">
                <LocationSelector
                  locations={locations}
                  stateValue={loc.state}
                  districtValue={loc.district}
                  cityValue={loc.city}
                  onChange={setLoc}
                  allowAllDistricts
                  allowAllCities
                  idPrefix="donor-search"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-1.5 text-xs text-[#59544E]">
                <Shield className="h-3.5 w-3.5 text-[#8B1E2B]" />
                Public listings show consented non-sensitive information only. Contact requires sign-in &amp; donor consent.
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setBloodGroup('');
                    setAvailability('');
                    setLoc({ state: 'Meghalaya', district: '', city: '' });
                    router.push('/find-donors');
                  }}
                >
                  Reset
                </Button>
                <Button type="submit" size="sm">
                  <Search className="h-3.5 w-3.5" />
                  Search Donors
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {schemaError && (
        <div className="rounded-md border border-[#EBD2AC] bg-[#FDF4E6] p-4 text-sm text-[#9A5B13]">
          Donor search is waiting for the Supabase database migrations to be pushed to your project (`supabase db push`).
        </div>
      )}

      {donors.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#C9C1B6] bg-white p-8 text-center space-y-2">
          <p className="font-editorial text-lg font-semibold text-[#1F1D1A]">
            No matching donors found
          </p>
          <p className="text-sm text-[#59544E]">
            Try broadening your filter to district-level browsing, or check verified hospitals and licensed blood banks accepting donations.
          </p>
          <div className="pt-2 flex justify-center gap-3">
            <Link
              href="/organizations"
              className="rounded-md border border-[#C9C1B6] bg-[#FAF8F5] px-4 py-2 text-xs font-semibold text-[#1F1D1A] hover:bg-[#F3EFE8]"
            >
              Browse Hospitals &amp; Blood Banks
            </Link>
            <Link
              href="/dashboard/requests"
              className="rounded-md bg-[#8B1E2B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#701621]"
            >
              Post a Blood Request
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {donors.map((donor) => (
            <Card key={donor.donor_id}>
              <CardContent className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Link
                      href={`/donors/${donor.donor_id}`}
                      className="font-editorial text-lg font-bold text-[#1F1D1A] hover:text-[#8B1E2B]"
                    >
                      {donor.display_name}
                    </Link>
                    <p className="text-xs text-[#59544E]">
                      {donor.city}, {donor.district}, {donor.state}
                    </p>
                  </div>
                  <Badge variant="brand" className="text-sm px-2.5 py-1">
                    {donor.blood_group}
                  </Badge>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={donor.availability === 'available' ? 'success' : 'warning'}>
                    {DONOR_AVAILABILITY_LABELS[donor.availability]}
                  </Badge>
                  {donor.show_contribution_count && donor.recorded_donations_count !== null && (
                    <Badge variant="neutral">
                      Recorded donations: {donor.recorded_donations_count}
                    </Badge>
                  )}
                </div>

                <div className="border-t border-[#EFECE6] pt-3 space-y-2">
                  <ContactRevealButton
                    contextType="donor_profile"
                    contextId={donor.donor_id}
                    isAuthenticated={isAuthenticated}
                    consentEnabled={donor.contact_sharing_consent}
                    loginNextPath={`/donors/${donor.donor_id}`}
                    whatsappContext={{
                      kind: 'donor_profile',
                      bloodGroup: donor.blood_group,
                    }}
                  />
                  <div>
                    <Link
                      href={`/donors/${donor.donor_id}`}
                      className="text-xs font-semibold text-[#8B1E2B] hover:underline"
                    >
                      View public contribution profile →
                    </Link>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
