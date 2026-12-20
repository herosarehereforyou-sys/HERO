import React from 'react';
import Link from 'next/link';
import { getActiveLocations } from '@/services/location.service';
import { listActiveOrgRequirements, listPublicOrganizations } from '@/services/organization.service';
import { OrganizationsBrowser } from '@/components/organization/OrganizationsBrowser';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { URGENCY_LABELS } from '@/types/domain';
import { formatDate } from '@/lib/utils/cn';

export const metadata = {
  title: 'Hospitals, Licensed Blood Banks & Organizations',
  description: 'Verified hospitals, licensed blood banks, and active facility blood requirements.',
};

export default async function OrganizationsDirectoryPage({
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
    only_accepting: sp.accepting === '1',
  };

  const [{ locations }, { organizations }, requirements] = await Promise.all([
    getActiveLocations(),
    listPublicOrganizations(initialFilters),
    listActiveOrgRequirements({
      state: initialFilters.state || undefined,
      district: initialFilters.district || undefined,
      city: initialFilters.city || undefined,
    }),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-wider text-[#8B1E2B]">
            Verified Facility Directory
          </p>
          <h1 className="font-editorial text-3xl font-bold text-[#1F1D1A]">
            Hospitals &amp; Licensed Blood Banks
          </h1>
          <p className="max-w-2xl text-sm text-[#59544E]">
            Only administrator-approved facilities are listed as verified organizations. Hospitals, licensed blood banks, and donation organizations are clearly distinguished.
          </p>
        </div>
        <Link
          href="/organization/register"
          className="rounded-md border border-[#8B1E2B] bg-white px-4 py-2 text-sm font-semibold text-[#8B1E2B] hover:bg-[#F9ECEE]"
        >
          Register an Organization
        </Link>
      </div>

      <OrganizationsBrowser
        basePath="/organizations"
        locations={locations}
        initialFilters={initialFilters}
        organizations={organizations}
      />

      {/* Separate section for Organization Blood Requirements */}
      <section className="space-y-4 border-t border-[#E3DDD4] pt-8">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#8B1E2B]">
            Facility Blood Requirements
          </p>
          <h2 className="font-editorial text-2xl font-bold text-[#1F1D1A]">
            Specific Blood Requirements Published by Approved Organizations
          </h2>
          <p className="text-sm text-[#59544E]">
            Kept separate from the general voluntary donor directory above.
          </p>
        </div>

        {requirements.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#C9C1B6] bg-white p-6 text-sm text-[#59544E]">
            No specific facility blood requirements currently active. You can still donate voluntarily at any accepting center listed above.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {requirements.map((req) => (
              <Card key={req.id}>
                <CardContent className="p-5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <Badge variant="brand">{req.blood_group}</Badge>
                    <Badge variant={req.urgency === 'critical' ? 'danger' : 'warning'}>
                      {URGENCY_LABELS[req.urgency]}
                    </Badge>
                  </div>
                  <p className="font-editorial text-base font-bold text-[#1F1D1A]">
                    {req.facility_name}
                  </p>
                  <p className="text-xs text-[#59544E]">
                    {req.city}, {req.district} · Needed by {formatDate(req.required_date)}
                  </p>
                  <p className="text-xs text-[#3D3934]">
                    Remaining units: {Math.max(0, req.units_required - req.units_fulfilled)} of{' '}
                    {req.units_required}
                  </p>
                  <p className="text-xs text-[#59544E]">{req.contact_instructions}</p>
                  <Link
                    href={`/organizations/${req.organization_id}`}
                    className="inline-block text-xs font-semibold text-[#8B1E2B] hover:underline"
                  >
                    View facility &amp; schedule visit →
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
