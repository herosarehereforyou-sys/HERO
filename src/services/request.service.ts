import { createClient } from '@/lib/supabase/server';

export interface PublicRequestFilters {
  blood_group?: string;
  state?: string;
  district?: string;
  city?: string;
}

export async function listPublicBloodRequests(filters: PublicRequestFilters = {}) {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc('list_public_blood_requests', {
      p_blood_group: filters.blood_group || null,
      p_state: filters.state || 'Meghalaya',
      p_district: filters.district || null,
      p_city: filters.city || null,
    });

    if (error) {
      return { requests: [], error: error.message };
    }
    return { requests: data ?? [], error: null };
  } catch (err) {
    return { requests: [], error: err instanceof Error ? err.message : 'Failed to load blood requests' };
  }
}

export async function getPublicBloodRequest(requestId: string) {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc('get_public_blood_request', {
      p_request_id: requestId,
    });

    if (error || !data || data.length === 0) {
      return { request: null, error: error?.message ?? 'Blood request not found' };
    }
    return { request: data[0], error: null };
  } catch (err) {
    return { request: null, error: err instanceof Error ? err.message : 'Failed to load blood request' };
  }
}

export async function getUserBloodRequests(userId: string) {
  const supabase = await createClient();
  const { data: requests, error } = await supabase
    .from('blood_requests')
    .select('*')
    .eq('requester_id', userId)
    .order('created_at', { ascending: false });

  if (error || !requests) return [];

  const reqIds = requests.map((r) => r.id);
  if (reqIds.length === 0) return [];

  const [{ data: responses }, { data: donations }] = await Promise.all([
    supabase.rpc('get_requester_responses_enriched', { p_request_id: null }),
    supabase
      .from('donations')
      .select('*')
      .in('request_id', reqIds),
  ]);

  const normalizedResponses = (responses ?? []).map((r) => ({
    id: r.response_id,
    request_id: r.request_id,
    donor_user_id: r.donor_user_id,
    status: r.status,
    message: r.message,
    share_contact_consent: r.share_contact_consent,
    created_at: r.created_at,
    donor_display_name: r.donor_display_name,
    donor_blood_group: r.donor_blood_group,
    donor_city: r.donor_city,
    donor_district: r.donor_district,
  }));

  return requests.map((req) => ({
    ...req,
    responses: normalizedResponses.filter((res) => res.request_id === req.id),
    donations: (donations ?? []).filter((don) => don.request_id === req.id),
  }));
}

export async function getDonorRequestResponses(userId: string) {
  const supabase = await createClient();
  const { data: responses } = await supabase
    .from('request_responses')
    .select('*')
    .eq('donor_user_id', userId)
    .order('created_at', { ascending: false });

  if (!responses || responses.length === 0) return [];

  const reqIds = responses.map((r) => r.request_id);
  const [{ data: requests }, { data: donations }] = await Promise.all([
    supabase
      .from('blood_requests')
      .select('id, blood_group, units_required, units_fulfilled, hospital_name, hospital_address, district, city, required_by, urgency, status')
      .in('id', reqIds),
    supabase
      .from('donations')
      .select('id, request_id, verification_status, thank_you_message, donation_date')
      .eq('donor_user_id', userId),
  ]);

  const requestMap = new Map((requests ?? []).map((r) => [r.id, r]));
  const donationMap = new Map((donations ?? []).filter((d) => d.request_id).map((d) => [d.request_id, d]));

  return responses.map((resp) => ({
    ...resp,
    request: requestMap.get(resp.request_id) ?? null,
    donation: donationMap.get(resp.request_id) ?? null,
  }));
}
