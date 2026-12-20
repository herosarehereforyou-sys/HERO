'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { BLOOD_GROUPS, URGENCY_LABELS, type LocationOption } from '@/types/domain';
import type { BloodGroup, BloodRequestStatus, RequestUrgency } from '@/types/database';
import { LocationSelector } from '@/components/common/LocationSelector';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { formatDateTime } from '@/lib/utils/cn';

export interface PublicBloodRequestCard {
  id: string;
  blood_group: BloodGroup;
  units_required: number;
  units_fulfilled: number;
  hospital_name: string;
  hospital_address: string;
  state: string;
  district: string;
  city: string;
  required_by: string;
  urgency: RequestUrgency;
  additional_info: string | null;
  status: BloodRequestStatus;
  created_at: string;
  responses_count: number;
}

interface BloodRequestsBrowserProps {
  basePath: string;
  locations: LocationOption[];
  initialFilters: {
    blood_group: string;
    state: string;
    district: string;
    city: string;
  };
  requests: PublicBloodRequestCard[];
}

export function BloodRequestsBrowser(props: BloodRequestsBrowserProps) {
  return <BloodRequestsBrowserInner key={JSON.stringify(props.initialFilters)} {...props} />;
}

function BloodRequestsBrowserInner({
  basePath,
  locations,
  initialFilters,
  requests,
}: BloodRequestsBrowserProps) {
  const router = useRouter();
  const [bloodGroup, setBloodGroup] = useState(initialFilters.blood_group);
  const [loc, setLoc] = useState({
    state: initialFilters.state || 'Meghalaya',
    district: initialFilters.district,
    city: initialFilters.city,
  });

  function handleFilter(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (bloodGroup) params.set('blood_group', bloodGroup);
    if (loc.state) params.set('state', loc.state);
    if (loc.district) params.set('district', loc.district);
    if (loc.city) params.set('city', loc.city);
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
                  Blood Group
                </label>
                <Select value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)}>
                  <option value="">All Blood Groups</option>
                  {BLOOD_GROUPS.map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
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
                  idPrefix="req-browser"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setBloodGroup('');
                  setLoc({ state: 'Meghalaya', district: '', city: '' });
                  router.push(basePath);
                }}
              >
                Reset
              </Button>
              <Button type="submit" size="sm">
                <Search className="h-3.5 w-3.5" />
                Filter Requests
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {requests.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#C9C1B6] bg-white p-8 text-center space-y-2">
          <p className="font-editorial text-lg font-semibold text-[#1F1D1A]">
            No active blood requests matching your filter
          </p>
          <p className="text-sm text-[#59544E]">
            You can still donate voluntarily at verified hospitals and blood banks across Meghalaya.
          </p>
          <div className="pt-2">
            <Link
              href="/donate/organizations"
              className="inline-flex rounded-md bg-[#8B1E2B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#701621]"
            >
              Donate to a Hospital or Blood Bank
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {requests.map((req) => {
            const remainingUnits = Math.max(0, req.units_required - req.units_fulfilled);
            return (
              <Card key={req.id}>
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="brand" className="text-sm px-2.5 py-0.5">
                        {req.blood_group}
                      </Badge>
                      <Badge
                        variant={
                          req.urgency === 'critical'
                            ? 'danger'
                            : req.urgency === 'urgent'
                            ? 'warning'
                            : 'neutral'
                        }
                      >
                        {URGENCY_LABELS[req.urgency]}
                      </Badge>
                      {req.status === 'partially_fulfilled' && (
                        <Badge variant="info">Partially Fulfilled</Badge>
                      )}
                    </div>
                    <span className="text-xs font-semibold text-[#1F1D1A]">
                      {remainingUnits} of {req.units_required} unit(s) needed
                    </span>
                  </div>

                  <div>
                    <h2 className="font-editorial text-lg font-bold text-[#1F1D1A]">
                      {req.hospital_name}
                    </h2>
                    <p className="text-xs text-[#59544E]">
                      {req.hospital_address} · {req.city}, {req.district}
                    </p>
                  </div>

                  <div className="text-xs text-[#4A453F] space-y-1">
                    <p>Required by: {formatDateTime(req.required_by)}</p>
                    <p>Interested donors so far: {req.responses_count}</p>
                    {req.additional_info && (
                      <p className="line-clamp-2 text-[#59544E]">{req.additional_info}</p>
                    )}
                  </div>

                  <div className="pt-1 flex items-center justify-between border-t border-[#EFECE6]">
                    <span className="text-[11px] text-[#78726B]">
                      Private patient details protected
                    </span>
                    <Link
                      href={`/blood-requests/${req.id}`}
                      className="rounded-md bg-[#8B1E2B] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#701621]"
                    >
                      View &amp; Offer to Donate
                    </Link>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
