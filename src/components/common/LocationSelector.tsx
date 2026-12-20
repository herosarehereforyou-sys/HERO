'use client';

import React, { useMemo } from 'react';
import { Input, Select } from '@/components/ui/input';
import type { LocationOption } from '@/types/domain';

interface LocationSelectorProps {
  locations: LocationOption[];
  stateValue: string;
  districtValue: string;
  cityValue: string;
  onChange: (next: { state: string; district: string; city: string }) => void;
  allowAllDistricts?: boolean;
  allowAllCities?: boolean;
  showState?: boolean;
  required?: boolean;
  idPrefix?: string;
}

export function LocationSelector({
  locations,
  districtValue,
  cityValue,
  onChange,
  allowAllDistricts = false,
  allowAllCities = false,
  showState = true,
  required = false,
  idPrefix = 'loc',
}: LocationSelectorProps) {
  const fixedState = 'Meghalaya';

  const districts = useMemo(() => {
    const filtered = locations.filter((l) => l.state === fixedState);
    return Array.from(new Set(filtered.map((l) => l.district))).sort();
  }, [locations, fixedState]);

  const districtInactive =
    Boolean(districtValue) && districts.length > 0 && !districts.includes(districtValue);

  const suggestedCities = useMemo(() => {
    const filtered = locations.filter(
      (l) =>
        l.state === fixedState &&
        (!districtValue || l.district === districtValue)
    );
    return Array.from(new Set(filtered.map((l) => l.city))).sort();
  }, [locations, fixedState, districtValue]);

  const datalistId = `${idPrefix}-city-suggestions`;

  return (
    <div className={showState ? 'grid gap-3 sm:grid-cols-3' : 'grid gap-3 sm:grid-cols-2'}>
      {showState && (
        <div>
          <label
            htmlFor={`${idPrefix}-state`}
            className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#59544E]"
          >
            State
          </label>
          <Input
            id={`${idPrefix}-state`}
            name="state"
            value="Meghalaya"
            readOnly
            aria-readonly="true"
            className="bg-[#F3EFE8] font-medium text-[#3D3934]"
          />
        </div>
      )}

      <div>
        <label
          htmlFor={`${idPrefix}-district`}
          className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#59544E]"
        >
          District
        </label>
        <Select
          id={`${idPrefix}-district`}
          name="district"
          required={required && !allowAllDistricts}
          value={districtValue}
          onChange={(e) => {
            const nextDistrict = e.target.value;
            const cityBelongsToNextDistrict = locations.some(
              (l) =>
                l.state === fixedState &&
                l.district === nextDistrict &&
                l.city.toLowerCase() === cityValue.trim().toLowerCase()
            );
            onChange({
              state: fixedState,
              district: nextDistrict,
              city:
                !nextDistrict || allowAllCities || !cityBelongsToNextDistrict ? '' : cityValue,
            });
          }}
        >
          {allowAllDistricts && <option value="">All {fixedState} Districts</option>}
          {districtInactive && (
            <option value={districtValue}>{districtValue} (inactive)</option>
          )}
          {districts.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </Select>
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-city`}
          className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#59544E]"
        >
          City / Town
        </label>
        <Input
          id={`${idPrefix}-city`}
          name="city"
          list={datalistId}
          required={required && !allowAllCities}
          value={cityValue}
          placeholder={allowAllCities ? 'Any city or town' : 'Enter city or town'}
          onChange={(e) =>
            onChange({
              state: fixedState,
              district: districtValue,
              city: e.target.value,
            })
          }
        />
        <datalist id={datalistId}>
          {suggestedCities.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </div>
    </div>
  );
}
