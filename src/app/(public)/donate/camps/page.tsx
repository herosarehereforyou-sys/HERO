import React from 'react';
import { getActiveLocations } from '@/services/location.service';
import { listPublicCamps } from '@/services/camp.service';
import { CampsBrowser } from '@/components/camps/CampsBrowser';

export const metadata = {
  title: 'Donate at a Blood Donation Camp',
  description: 'Explore upcoming verified blood donation camps across Meghalaya.',
};

export default async function DonateCampsPage({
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
        <p className="text-xs font-bold uppercase tracking-wider text-[#2C4A63]">
          Option C · Donate at a Blood Donation Camp
        </p>
        <h1 className="font-editorial text-3xl font-bold text-[#1F1D1A]">
          Upcoming Blood Donation Camps
        </h1>
        <p className="max-w-2xl text-sm text-[#59544E]">
          Only approved hospitals and authorized organizations can publish donation camps on HERO.
        </p>
      </div>

      <CampsBrowser
        basePath="/donate/camps"
        locations={locations}
        initialFilters={initialFilters}
        camps={camps}
      />
    </div>
  );
}
