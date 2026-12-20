'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, Search } from 'lucide-react';
import {
  ORGANIZATION_TYPE_LABELS,
  ORG_DONATION_STATUS_LABELS,
  type LocationOption,
} from '@/types/domain';
import type { OrgDonationStatus, OrganizationType, VerificationStatus } from '@/types/database';
import { LocationSelector } from '@/components/common/LocationSelector';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';

export interface PublicOrgCard {
  id: string;
  name: string;
  organization_type: OrganizationType;
  verification_status: VerificationStatus;
  state: string;
  district: string;
  city: string;
  address: string;
  website: string | null;
  official_phone: string | null;
  accepting_voluntary_donors: boolean;
  donation_status: OrgDonationStatus;
  walk_in_allowed: boolean;
  appointment_required: boolean;
  available_days: string[];
  opening_hours: string | null;
  active_requirements_count: number;
}

interface OrganizationsBrowserProps {
  basePath: string;
  locations: LocationOption[];
  initialFilters: {
    state: string;
    district: string;
    city: string;
    org_type: string;
    only_accepting: boolean;
  };
  organizations: PublicOrgCard[];
}

export function OrganizationsBrowser(props: OrganizationsBrowserProps) {
  return <OrganizationsBrowserInner key={JSON.stringify(props.initialFilters)} {...props} />;
}

function OrganizationsBrowserInner({
  basePath,
  locations,
  initialFilters,
  organizations,
}: OrganizationsBrowserProps) {
  const router = useRouter();
  const [loc, setLoc] = useState({
    state: initialFilters.state || 'Meghalaya',
    district: initialFilters.district,
    city: initialFilters.city,
  });
  const [orgType, setOrgType] = useState(initialFilters.org_type);
  const [onlyAccepting, setOnlyAccepting] = useState(initialFilters.only_accepting);

  function handleFilter(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (loc.state) params.set('state', loc.state);
    if (loc.district) params.set('district', loc.district);
    if (loc.city) params.set('city', loc.city);
    if (orgType) params.set('org_type', orgType);
    params.set('accepting', onlyAccepting ? '1' : '0');
    router.push(`${basePath}?${params.toString()}`);
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="p-5">
          <form onSubmit={handleFilter} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#59544E]">
                  Facility Type
                </label>
                <Select value={orgType} onChange={(e) => setOrgType(e.target.value)}>
                  <option value="">All Approved Facilities</option>
                  <option value="licensed_blood_bank">Licensed Blood Bank</option>
                  <option value="hospital">Hospital</option>
                  <option value="donation_organization">Donation Organization</option>
                </Select>
              </div>
              <div className="sm:col-span-3">
                <LocationSelector
                  locations={locations}
                  stateValue={loc.state}
                  districtValue={loc.district}
                  cityValue={loc.city}
                  onChange={setLoc}
                  allowAllDistricts
                  allowAllCities
                  idPrefix="org-browser"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-sm text-[#3D3934]">
                <input
                  type="checkbox"
                  checked={onlyAccepting}
                  onChange={(e) => setOnlyAccepting(e.target.checked)}
                  className="accent-[#8B1E2B]"
                />
                Show only facilities currently accepting voluntary donors
              </label>

              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setOrgType('');
                    setOnlyAccepting(basePath === '/donate/organizations');
                    setLoc({ state: 'Meghalaya', district: '', city: '' });
                    router.push(basePath);
                  }}
                >
                  Reset
                </Button>
                <Button type="submit" size="sm">
                  <Search className="h-3.5 w-3.5" />
                  Filter Directory
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {organizations.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#C9C1B6] bg-white p-8 text-center space-y-2">
          <p className="font-editorial text-lg font-semibold text-[#1F1D1A]">
            No verified organizations match this filter
          </p>
          <p className="text-sm text-[#59544E]">
            Only admin-approved organizations appear in the verified directory. Hospitals and licensed blood banks can apply for verification anytime.
          </p>
          <div className="pt-2">
            <Link
              href="/organization/register"
              className="inline-flex rounded-md border border-[#8B1E2B] px-4 py-2 text-xs font-semibold text-[#8B1E2B] hover:bg-[#F9ECEE]"
            >
              Register a Hospital or Blood Bank
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {organizations.map((org) => (
            <Card key={org.id}>
              <CardContent className="p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="success">
                      <CheckCircle2 className="h-3 w-3" />
                      Verified
                    </Badge>
                    <Badge
                      variant={
                        org.organization_type === 'licensed_blood_bank' ? 'brand' : 'info'
                      }
                    >
                      {ORGANIZATION_TYPE_LABELS[org.organization_type]}
                    </Badge>
                  </div>
                  {org.accepting_voluntary_donors ? (
                    <Badge variant="success">Accepting Voluntary Donors</Badge>
                  ) : (
                    <Badge variant="neutral">Not Accepting Walk-ins</Badge>
                  )}
                </div>

                <div>
                  <Link
                    href={`/organizations/${org.id}`}
                    className="font-editorial text-lg font-bold text-[#1F1D1A] hover:text-[#8B1E2B]"
                  >
                    {org.name}
                  </Link>
                  <p className="text-xs text-[#59544E]">
                    {org.address} · {org.city}, {org.district}, {org.state}
                  </p>
                </div>

                <div className="text-xs text-[#4A453F] space-y-1">
                  <p>
                    Donation status:{' '}
                    <strong>{ORG_DONATION_STATUS_LABELS[org.donation_status]}</strong>
                  </p>
                  {org.opening_hours && <p>Hours: {org.opening_hours}</p>}
                  {org.active_requirements_count > 0 && (
                    <p className="text-[#8B1E2B] font-semibold">
                      {org.active_requirements_count} active blood requirement(s) published
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-[#EFECE6] pt-3">
                  <span className="text-xs text-[#59544E]">
                    {org.official_phone ? `Tel: ${org.official_phone}` : 'See details for contact'}
                  </span>
                  <Link
                    href={`/organizations/${org.id}`}
                    className="rounded-md bg-[#8B1E2B] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#701621]"
                  >
                    View &amp; Donate
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
