import { createClient } from '@/lib/supabase/server';
import { MEGHALAYA_LOCATIONS_FALLBACK, type LocationOption } from '@/types/domain';

export async function getActiveLocations(): Promise<{
  locations: LocationOption[];
  schemaReady: boolean;
}> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('locations')
      .select('id, state, district, city, is_active')
      .eq('is_active', true)
      .order('state')
      .order('district')
      .order('city');

    if (error || !data || data.length === 0) {
      return { locations: MEGHALAYA_LOCATIONS_FALLBACK, schemaReady: !error };
    }
    return { locations: data, schemaReady: true };
  } catch {
    return { locations: MEGHALAYA_LOCATIONS_FALLBACK, schemaReady: false };
  }
}

export function groupLocations(locations: LocationOption[]) {
  const states = Array.from(new Set(locations.map((l) => l.state))).sort();
  const districtsByState: Record<string, string[]> = {};
  const citiesByDistrict: Record<string, string[]> = {};

  for (const loc of locations) {
    if (!districtsByState[loc.state]) districtsByState[loc.state] = [];
    if (!districtsByState[loc.state].includes(loc.district)) {
      districtsByState[loc.state].push(loc.district);
    }

    const key = `${loc.state}::${loc.district}`;
    if (!citiesByDistrict[key]) citiesByDistrict[key] = [];
    if (!citiesByDistrict[key].includes(loc.city)) {
      citiesByDistrict[key].push(loc.city);
    }
  }

  return { states, districtsByState, citiesByDistrict };
}
