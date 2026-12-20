import { createClient } from '@/lib/supabase/server';

export interface PublicCampFilters {
  state?: string;
  district?: string;
  city?: string;
  from_date?: string;
}

export async function listPublicCamps(filters: PublicCampFilters = {}) {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc('list_public_camps', {
      p_state: filters.state || 'Meghalaya',
      p_district: filters.district || null,
      p_from_date: filters.from_date || null,
      p_city: filters.city || null,
    });

    if (error) {
      return { camps: [], error: error.message };
    }
    return { camps: data ?? [], error: null };
  } catch (err) {
    return { camps: [], error: err instanceof Error ? err.message : 'Failed to load camps' };
  }
}

export async function getPublicCamp(campId: string) {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc('get_public_camp', {
      p_camp_id: campId,
    });

    if (error || !data || data.length === 0) {
      return { camp: null, error: error?.message ?? 'Donation camp not found' };
    }
    return { camp: data[0], error: null };
  } catch (err) {
    return { camp: null, error: err instanceof Error ? err.message : 'Failed to load camp' };
  }
}

export async function getUserCampRegistrations() {
  const supabase = await createClient();
  const { data } = await supabase.rpc('get_my_camp_registrations');
  return data ?? [];
}
