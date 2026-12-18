import { createClient } from '@/lib/supabase/server';

export interface PublicDonorFilters {
  blood_group?: string;
  state?: string;
  district?: string;
  city?: string;
  availability?: string;
}

export async function searchPublicDonors(filters: PublicDonorFilters = {}) {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc('search_public_donors', {
      p_blood_group: filters.blood_group || null,
      p_state: filters.state || 'Meghalaya',
      p_district: filters.district || null,
      p_city: filters.city || null,
      p_availability: filters.availability || null,
    });

    if (error) {
      return { donors: [], error: error.message };
    }
    return { donors: data ?? [], error: null };
  } catch (err) {
    return { donors: [], error: err instanceof Error ? err.message : 'Failed to load donors' };
  }
}

export async function getPublicDonorProfile(donorId: string) {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc('get_public_donor_profile', {
      p_donor_id: donorId,
    });

    if (error || !data || data.length === 0) {
      return { donor: null, error: error?.message ?? 'Donor profile not found' };
    }
    return { donor: data[0], error: null };
  } catch (err) {
    return { donor: null, error: err instanceof Error ? err.message : 'Failed to load donor profile' };
  }
}
