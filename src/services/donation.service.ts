import { createClient } from '@/lib/supabase/server';

export async function getUserDonationHistory(userId: string) {
  const supabase = await createClient();
  const [{ data: donations }, { data: history }] = await Promise.all([
    supabase
      .from('donations')
      .select('*, organizations(name, organization_type), donation_camps(event_name)')
      .eq('donor_user_id', userId)
      .order('donation_date', { ascending: false }),
    supabase
      .from('donation_history')
      .select('*')
      .eq('donor_user_id', userId)
      .order('donation_date', { ascending: false }),
  ]);

  return {
    donations: donations ?? [],
    history: history ?? [],
  };
}

export async function getUserAppreciation(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from('donations')
    .select('id, pathway, blood_group, units, donation_date, facility_name, verification_status, thank_you_message, thank_you_sent_at')
    .eq('donor_user_id', userId)
    .order('donation_date', { ascending: false });

  return data ?? [];
}
