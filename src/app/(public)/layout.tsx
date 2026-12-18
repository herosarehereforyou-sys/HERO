import React from 'react';
import { getCurrentAuthContext } from '@/lib/auth/session';
import { SiteHeader } from '@/components/navigation/SiteHeader';
import { SiteFooter } from '@/components/navigation/SiteFooter';

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getCurrentAuthContext();

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5]">
      <SiteHeader
        userEmail={ctx.user?.email}
        displayName={ctx.profile?.display_name ?? ctx.user?.email}
        role={ctx.profile?.role ?? null}
      />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
