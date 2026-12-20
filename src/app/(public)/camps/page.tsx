import React from 'react';
import { getActiveLocations } from '@/services/location.service';
import { listPublicCamps } from '@/services/camp.service';
import { CampsBrowser } from '@/components/camps/CampsBrowser';

export const metadata = {
  title: 'Blood Donation Camps',
  description: 'Discover and register for upcoming blood donation camps in Meghalaya.',
};

export default async function CampsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const initialFilters = {
    state: sp.state ?? 'Meghalaya',
    district: sp.district ?? '',
    city: sp.city ?? '',
    from_date: sp.from_date ?? '',
  };

  const [{ locations }, { camps }] = await Promise.all([
    getActiveLocations(),
    listPublicCamps(initialFilters),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="space-y-1">
        <p className="text-xs font-bold uppercase tracking-wider text-[#8B1E2B]">
          Community Drives
        </p>
        <h1 className="font-editorial text-3xl font-bold text-[#1F1D1A]">
          Blood Donation Camps
        </h1>
        <p className="max-w-2xl text-sm text-[#59544E]">
          Filter by district or date, review requirements, and register to attend a verified camp.
        </p>
      </div>

      <CampsBrowser
        basePath="/camps"
        locations={locations}
        initialFilters={initialFilters}
        camps={camps}
      />
    </div>
  );
}
