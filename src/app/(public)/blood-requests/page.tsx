import React from 'react';
import Link from 'next/link';
import { getActiveLocations } from '@/services/location.service';
import { listPublicBloodRequests } from '@/services/request.service';
import { BloodRequestsBrowser } from '@/components/recipient/BloodRequestsBrowser';

export const metadata = {
  title: 'Active Blood Requests',
  description: 'View active blood requirements in Meghalaya with privacy protection.',
};

export default async function BloodRequestsPage({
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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-wider text-[#8B1E2B]">
            Community Requests
          </p>
          <h1 className="font-editorial text-3xl font-bold text-[#1F1D1A]">
            Active Blood Requests
          </h1>
          <p className="max-w-2xl text-sm text-[#59544E]">
            Public listings display only hospital and requirement details. Private patient references and direct contact numbers are protected.
          </p>
        </div>
        <Link
          href="/dashboard/requests"
          className="rounded-md bg-[#8B1E2B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#701621]"
        >
          Request Blood
        </Link>
      </div>

      <BloodRequestsBrowser
        basePath="/blood-requests"
        locations={locations}
        initialFilters={initialFilters}
        requests={requests}
      />
    </div>
  );
}
