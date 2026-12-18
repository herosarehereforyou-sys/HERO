import { createClient } from '@/lib/supabase/server';

export async function getAdminOverviewStats() {
  const supabase = await createClient();

  const [
    usersCount,
    donorsCount,
    orgsCount,
    pendingOrgsCount,
    approvedOrgsCount,
    activeRequestsCount,
    campsCount,
    donationsCount,
    openReportsCount,
  ] = await Promise.all([
    supabase.from('profiles').select('id', { count: 'exact', head: true }),
    supabase.from('donor_profiles').select('id', { count: 'exact', head: true }),
    supabase.from('organizations').select('id', { count: 'exact', head: true }),
    supabase
      .from('organizations')
      .select('id', { count: 'exact', head: true })
      .eq('verification_status', 'pending'),
    supabase
      .from('organizations')
      .select('id', { count: 'exact', head: true })
      .eq('verification_status', 'approved'),
    supabase
      .from('blood_requests')
      .select('id', { count: 'exact', head: true })
      .in('status', ['active', 'partially_fulfilled']),
    supabase.from('donation_camps').select('id', { count: 'exact', head: true }),
    supabase.from('donations').select('id', { count: 'exact', head: true }),
    supabase
      .from('user_reports')
      .select('id', { count: 'exact', head: true })
      .in('status', ['open', 'under_review']),
  ]);

  return {
    totalUsers: usersCount.count ?? 0,
    totalDonors: donorsCount.count ?? 0,
    totalOrganizations: orgsCount.count ?? 0,
    pendingOrganizations: pendingOrgsCount.count ?? 0,
    approvedOrganizations: approvedOrgsCount.count ?? 0,
    activeRequests: activeRequestsCount.count ?? 0,
    registeredCamps: campsCount.count ?? 0,
    recordedDonations: donationsCount.count ?? 0,
    openReports: openReportsCount.count ?? 0,
  };
}
