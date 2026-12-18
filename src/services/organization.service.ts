import { createClient } from '@/lib/supabase/server';
import type { BloodGroup } from '@/types/database';

export interface PublicOrgFilters {
  state?: string;
  district?: string;
  city?: string;
  only_accepting?: boolean;
  org_type?: string;
}

export async function listPublicOrganizations(filters: PublicOrgFilters = {}) {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc('list_public_organizations', {
      p_state: filters.state || 'Meghalaya',
      p_district: filters.district || null,
      p_city: filters.city || null,
      p_only_accepting: Boolean(filters.only_accepting),
      p_org_type: filters.org_type || null,
    });

    if (error) {
      return { organizations: [], error: error.message };
    }
    return { organizations: data ?? [], error: null };
  } catch (err) {
    return { organizations: [], error: err instanceof Error ? err.message : 'Failed to load organizations' };
  }
}

export async function getPublicOrganization(orgId: string) {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc('get_public_organization', {
      p_org_id: orgId,
    });

    if (error || !data || data.length === 0) {
      return { organization: null, requirements: [], camps: [], error: error?.message ?? 'Organization not found' };
    }

    const [{ data: requirements }, { data: camps }] = await Promise.all([
      supabase
        .from('organization_requests')
        .select('*')
        .eq('organization_id', orgId)
        .in('status', ['active', 'partially_fulfilled'])
        .order('required_date', { ascending: true }),
      supabase
        .from('donation_camps')
        .select('*')
        .eq('organization_id', orgId)
        .in('status', ['upcoming', 'ongoing'])
        .order('event_date', { ascending: true }),
    ]);

    return {
      organization: data[0],
      requirements: requirements ?? [],
      camps: camps ?? [],
      error: null,
    };
  } catch (err) {
    return {
      organization: null,
      requirements: [],
      camps: [],
      error: err instanceof Error ? err.message : 'Failed to load organization',
    };
  }
}

export async function listActiveOrgRequirements(filters: { district?: string; blood_group?: BloodGroup } = {}) {
  try {
    const supabase = await createClient();
    let query = supabase
      .from('organization_requests')
      .select('*, organizations!inner(id, name, organization_type, verification_status)')
      .in('status', ['active', 'partially_fulfilled'])
      .eq('organizations.verification_status', 'approved')
      .order('required_date', { ascending: true });

    if (filters.district) query = query.eq('district', filters.district);
    if (filters.blood_group) query = query.eq('blood_group', filters.blood_group);

    const { data, error } = await query;
    if (error) return [];
    return data ?? [];
  } catch {
    return [];
  }
}
