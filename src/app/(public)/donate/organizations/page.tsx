import React from 'react';
import { getActiveLocations } from '@/services/location.service';
import { listPublicOrganizations } from '@/services/organization.service';
import { OrganizationsBrowser } from '@/components/organization/OrganizationsBrowser';

export const metadata = {
  title: 'Donate to a Hospital or Blood Bank',
  description:
    'Discover verified hospitals and licensed blood banks in Meghalaya currently accepting voluntary blood donors.',
};

export default async function DonateOrganizationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const initialFilters = {
    state: sp.state ?? 'Meghalaya',
    district: sp.district ?? '',
    city: sp.city ?? '',
    org_type: sp.org_type ?? '',
    only_accepting: sp.accepting === '0' ? false : true,
  };

  const [{ locations }, { organizations }] = await Promise.all([
    getActiveLocations(),
    listPublicOrganizations(initialFilters),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="space-y-1">
        <p className="text-xs font-bold uppercase tracking-wider text-[#1F6E4A]">
          Option B · Donate to a Hospital or Blood Bank
        </p>
        <h1 className="font-editorial text-3xl font-bold text-[#1F1D1A]">
          Verified Facilities Accepting Voluntary Donors
        </h1>
        <p className="max-w-3xl text-sm text-[#59544E]">
          All verified hospitals and licensed blood banks that have enabled voluntary blood donation appear below — even when they have not posted a specific emergency blood requirement.
        </p>
      </div>

      <OrganizationsBrowser
        basePath="/donate/organizations"
        locations={locations}
        initialFilters={initialFilters}
        organizations={organizations}
      />
    </div>
  );
}
