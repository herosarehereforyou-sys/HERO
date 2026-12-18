import React from 'react';
import { getActiveLocations } from '@/services/location.service';
import { listPublicBloodRequests } from '@/services/request.service';
import { BloodRequestsBrowser } from '@/components/recipient/BloodRequestsBrowser';

export const metadata = {
  title: 'Donate to an Individual — Active Blood Requests',
  description: 'Browse active blood requests across Meghalaya and offer to donate.',
};

export default async function DonatePersonPage({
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
  };

  const [{ locations }, { requests }] = await Promise.all([
    getActiveLocations(),
    listPublicBloodRequests(initialFilters),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="space-y-1">
        <p className="text-xs font-bold uppercase tracking-wider text-[#8B1E2B]">
          Option A · Donate to an Individual
        </p>
        <h1 className="font-editorial text-3xl font-bold text-[#1F1D1A]">
          Active Individual Blood Requests
        </h1>
        <p className="max-w-2xl text-sm text-[#59544E]">
          Select a request to view hospital coordination details, express interest, and connect safely after consent checks.
        </p>
      </div>

      <BloodRequestsBrowser
        basePath="/donate/person"
        locations={locations}
        initialFilters={initialFilters}
        requests={requests}
      />
    </div>
  );
}
