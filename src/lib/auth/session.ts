import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getOptionalSupabasePublicConfig } from '@/lib/supabase/env';
import type { Database } from '@/types/database';

export type ProfileRow = Database['public']['Tables']['profiles']['Row'];
export type DonorProfileRow = Database['public']['Tables']['donor_profiles']['Row'];
export type OrganizationRow = Database['public']['Tables']['organizations']['Row'];

export const getCurrentAuthContext = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { user: null, profile: null, donorProfile: null, organization: null };
  }

  const [{ data: profile }, { data: donorProfile }, { data: organization }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
    supabase.from('donor_profiles').select('*').eq('user_id', user.id).maybeSingle(),
    supabase.from('organizations').select('*').eq('owner_user_id', user.id).maybeSingle(),
  ]);

  return {
    user,
    profile: profile ?? null,
    donorProfile: donorProfile ?? null,
    organization: organization ?? null,
  };
});

export async function requireUser(nextPath = '/dashboard') {
  const ctx = await getCurrentAuthContext();
  if (!ctx.user) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  return ctx;
}

export async function requireSuperAdmin() {
  const ctx = await requireUser('/admin');
  if (!ctx.profile || ctx.profile.role !== 'super_admin' || ctx.profile.account_status !== 'active') {
    redirect('/dashboard?error=admin_required');
  }
  return ctx;
}

export async function requireOrganizationAccount() {
  const ctx = await requireUser('/organization');
  if (!ctx.profile || !ctx.profile.profile_completed) {
    redirect('/complete-profile?next=/organization');
  }
  return ctx;
}

export async function checkAuthProvidersAvailability(): Promise<{
  googleEnabled: boolean;
  emailEnabled: boolean;
  supabaseConfigured: boolean;
}> {
  const cfg = getOptionalSupabasePublicConfig();

  if (!cfg) {
    return { googleEnabled: false, emailEnabled: false, supabaseConfigured: false };
  }

  try {
    const res = await fetch(`${cfg.url}/auth/v1/settings`, {
      headers: { apikey: cfg.key },
      next: { revalidate: 60 },
    });
    if (!res.ok) {
      return { googleEnabled: false, emailEnabled: true, supabaseConfigured: true };
    }
    const json = (await res.json()) as {
      external?: { google?: boolean; email?: boolean };
    };
    return {
      googleEnabled: Boolean(json?.external?.google),
      emailEnabled: json?.external?.email !== false,
      supabaseConfigured: true,
    };
  } catch {
    return { googleEnabled: false, emailEnabled: true, supabaseConfigured: true };
  }
}
