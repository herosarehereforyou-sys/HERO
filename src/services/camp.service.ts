import { createClient } from '@/lib/supabase/server';

export interface PublicCampFilters {
  state?: string;
  district?: string;
  from_date?: string;
}

export async function listPublicCamps(filters: PublicCampFilters = {}) {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc('list_public_camps', {
      p_state: filters.state || 'Meghalaya',
      p_district: filters.district || null,
      p_from_date: filters.from_date || null,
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
    const { camps } = await listPublicCamps({ state: '' });
    const camp = camps.find((c) => c.id === campId) ?? null;
    if (!camp) {
      // Check direct query in case it's completed/past
      const supabase = await createClient();
      const { data } = await supabase
        .from('donation_camps')
        .select('*, organizations!inner(id, name, organization_type, verification_status)')
        .eq('id', campId)
        .eq('organizations.verification_status', 'approved')
        .maybeSingle();

      if (!data) return { camp: null, error: 'Donation camp not found' };
      const org = data.organizations as unknown as {
        name: string;
        organization_type: 'hospital' | 'licensed_blood_bank' | 'donation_organization';
      };
      return {
        camp: {
          ...data,
          organization_name: org.name,
          organization_type: org.organization_type,
          registered_count: 0,
        },
        error: null,
      };
    }
    return { camp, error: null };
  } catch (err) {
    return { camp: null, error: err instanceof Error ? err.message : 'Failed to load camp' };
  }
}

export async function getUserCampRegistrations(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from('camp_registrations')
    .select('*, donation_camps(*, organizations(name, organization_type))')
    .eq('user_id', userId)
    .order('registered_at', { ascending: false });

  return data ?? [];
}
