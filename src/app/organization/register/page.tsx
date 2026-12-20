import React from 'react';
import { redirect } from 'next/navigation';
import { getCurrentAuthContext } from '@/lib/auth/session';
import { getActiveLocations } from '@/services/location.service';
import { SiteHeader } from '@/components/navigation/SiteHeader';
import { SiteFooter } from '@/components/navigation/SiteFooter';
import { OrgRegistrationClient } from '@/components/organization/OrgRegistrationClient';

export const metadata = {
  title: 'Register Organization',
  description: 'Register a hospital, licensed blood bank, or blood donation organization on HERO.',
};

export default async function OrganizationRegisterPage() {
  const [ctx, { locations }] = await Promise.all([
    getCurrentAuthContext(),
    getActiveLocations(),
  ]);

  if (ctx.user && (!ctx.profile || !ctx.profile.profile_completed || !ctx.profile.phone)) {
    redirect('/complete-profile?next=/organization/register');
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5]">
      <SiteHeader
        userEmail={ctx.user?.email}
        displayName={ctx.profile?.display_name ?? ctx.user?.email}
        role={ctx.profile?.role ?? null}
      />
      <main id="main-content" className="flex-1 px-4 py-10 sm:px-6">
        <OrgRegistrationClient
          userId={ctx.user?.id ?? null}
          userEmail={ctx.user?.email ?? null}
          hasExistingOrg={Boolean(ctx.organization)}
          locations={locations}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
