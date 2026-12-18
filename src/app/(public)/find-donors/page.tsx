import React from 'react';
import { getCurrentAuthContext } from '@/lib/auth/session';
import { getActiveLocations } from '@/services/location.service';
import { searchPublicDonors } from '@/services/donor.service';
import { PublicDonorSearchClient } from '@/components/donor/PublicDonorSearchClient';

export const metadata = {
  title: 'Find Blood Donors',
  description: 'Search consented blood donors by blood group, district, and city across Meghalaya.',
};

export default async function FindDonorsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const initialFilters = {
    blood_group: sp.blood_group ?? '',
    state: sp.state ?? 'Meghalaya',
    district: sp.district ?? '',
    city: sp.city ?? '',
    availability: sp.availability ?? '',
  };

  const [ctx, { locations }, { donors, error }] = await Promise.all([
    getCurrentAuthContext(),
    getActiveLocations(),
    searchPublicDonors(initialFilters),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="space-y-1">
        <p className="text-xs font-bold uppercase tracking-wider text-[#8B1E2B]">
          Public Donor Directory
        </p>
        <h1 className="font-editorial text-3xl font-bold text-[#1F1D1A]">
          Find Blood Donors in {initialFilters.state}
        </h1>
        <p className="max-w-2xl text-sm text-[#59544E]">
          Filter by exact blood group, city, or browse across your district. Donors undergo medical screening by licensed professionals prior to donation.
        </p>
      </div>

      <PublicDonorSearchClient
        locations={locations}
        initialFilters={initialFilters}
        donors={donors}
        isAuthenticated={Boolean(ctx.user)}
        schemaError={error}
      />
    </div>
  );
}
