'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { CalendarDays, MapPin, Search } from 'lucide-react';
import type { LocationOption } from '@/types/domain';
import type { OrganizationType } from '@/types/database';
import { ORGANIZATION_TYPE_LABELS } from '@/types/domain';
import { LocationSelector } from '@/components/common/LocationSelector';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { formatDate } from '@/lib/utils/cn';

export interface PublicCampCard {
  id: string;
  organization_id: string;
  organization_name: string;
  organization_type: OrganizationType;
  event_name: string;
  event_date: string;
  start_time: string;
  end_time: string;
  venue: string;
  state: string;
  district: string;
  city: string;
  address: string;
  description: string;
  max_slots: number | null;
  registered_count: number;
  status: string;
}

interface CampsBrowserProps {
  basePath: string;
  locations: LocationOption[];
  initialFilters: {
    state: string;
    district: string;
    city?: string;
    from_date: string;
  };
  camps: PublicCampCard[];
}

export function CampsBrowser(props: CampsBrowserProps) {
  return <CampsBrowserInner key={JSON.stringify(props.initialFilters)} {...props} />;
}

function CampsBrowserInner({
  basePath,
  locations,
  initialFilters,
  camps,
}: CampsBrowserProps) {
  const router = useRouter();
  const [loc, setLoc] = useState({
    state: initialFilters.state || 'Meghalaya',
    district: initialFilters.district,
    city: initialFilters.city ?? '',
  });
  const [fromDate, setFromDate] = useState(initialFilters.from_date);

  function handleFilter(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (loc.state) params.set('state', loc.state);
    if (loc.district) params.set('district', loc.district);
    if (loc.city) params.set('city', loc.city);
    if (fromDate) params.set('from_date', fromDate);
    router.push(`${basePath}?${params.toString()}`);
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="p-5">
          <form onSubmit={handleFilter} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <LocationSelector
                  locations={locations}
                  stateValue={loc.state}
                  districtValue={loc.district}
                  cityValue={loc.city}
                  onChange={setLoc}
                  allowAllDistricts
                  allowAllCities
                  idPrefix="camps-browser"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#59544E]">
                  From Date
                </label>
                <Input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setFromDate('');
                  setLoc({ state: 'Meghalaya', district: '', city: '' });
                  router.push(basePath);
                }}
              >
                Reset
              </Button>
              <Button type="submit" size="sm">
                <Search className="h-3.5 w-3.5" />
                Filter Camps
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {camps.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#C9C1B6] bg-white p-8 text-center space-y-2">
          <p className="font-editorial text-lg font-semibold text-[#1F1D1A]">
            No upcoming blood donation camps found
          </p>
          <p className="text-sm text-[#59544E]">
            Only approved hospitals and organizations can publish blood donation camps. Check back soon or donate directly at an accepting hospital.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {camps.map((camp) => (
            <Card key={camp.id}>
              <CardContent className="p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant="info">
                    <CalendarDays className="h-3 w-3" />
                    {formatDate(camp.event_date)} · {camp.start_time.slice(0, 5)}–{camp.end_time.slice(0, 5)}
                  </Badge>
                  <span className="text-xs font-medium text-[#59544E]">
                    {ORGANIZATION_TYPE_LABELS[camp.organization_type]}
                  </span>
                </div>

                <div>
                  <Link
                    href={`/camps/${camp.id}`}
                    className="font-editorial text-lg font-bold text-[#1F1D1A] hover:text-[#8B1E2B]"
                  >
                    {camp.event_name}
                  </Link>
                  <p className="text-xs font-medium text-[#3D3934]">
                    Organized by {camp.organization_name}
                  </p>
                </div>

                <p className="flex items-start gap-1.5 text-xs text-[#59544E]">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8B1E2B]" />
                  <span>
                    {camp.venue}, {camp.city}, {camp.district}
                  </span>
                </p>

                <p className="text-xs text-[#4A453F] line-clamp-2">{camp.description}</p>

                <div className="flex items-center justify-between border-t border-[#EFECE6] pt-3">
                  <span className="text-xs text-[#59544E]">
                    {camp.max_slots
                      ? `${camp.registered_count} / ${camp.max_slots} registered`
                      : `${camp.registered_count} registered`}
                  </span>
                  <Link
                    href={`/camps/${camp.id}`}
                    className="rounded-md bg-[#8B1E2B] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#701621]"
                  >
                    View &amp; Register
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
