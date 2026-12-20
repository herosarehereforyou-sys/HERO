import React from 'react';
import Link from 'next/link';
import { requireOrganizationAccount } from '@/lib/auth/session';
import { getUserNotifications } from '@/services/notification.service';
import { DashboardShell, type NavItem } from '@/components/navigation/DashboardShell';
import { Card, CardContent } from '@/components/ui/card';

export default async function OrganizationPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await requireOrganizationAccount();
  const { unreadCount } = await getUserNotifications(ctx.user.id, 1);

  const navItems: NavItem[] = [
    { href: '/organization', label: 'Overview' },
    { href: '/organization/profile', label: 'Organization Profile' },
    { href: '/organization/verification', label: 'Verification Status' },
    { href: '/organization/donations', label: 'Voluntary Donor Acceptance' },
    { href: '/organization/requests', label: 'Blood Requirements' },
    { href: '/organization/camps', label: 'Donation Camps' },
    { href: '/organization/donors', label: 'Donor Interest' },
    { href: '/organization/records', label: 'Donation Records' },
    { href: '/organization/notifications', label: 'Notifications', badge: unreadCount },
    { href: '/organization/settings', label: 'Settings' },
    { href: '/dashboard', label: '→ Individual Dashboard' },
  ];

  return (
    <DashboardShell
      title="Organization Portal"
      subtitle={ctx.organization ? ctx.organization.name : 'Hospital & Blood Bank Workspace'}
      navItems={navItems}
      userDisplayName={ctx.organization?.name ?? ctx.profile?.display_name ?? 'Organization'}
      userEmail={ctx.user.email ?? ''}
    >
      {ctx.profile?.account_status === 'suspended' && (
        <div className="mb-6 rounded-md border border-[#EBBBC1] bg-[#FDECEE] p-4 text-sm text-[#A61B2B]">
          This account is currently suspended. Public donor listings, blood requirements, and camp actions are disabled. Contact platform administrators for review.
        </div>
      )}
      {!ctx.organization ? (
        <Card>
          <CardContent className="p-6 space-y-3">
            <h1 className="font-editorial text-xl font-bold text-[#1F1D1A]">
              No Organization Profile Linked
            </h1>
            <p className="text-sm text-[#59544E]">
              Register your hospital, licensed blood bank, or donation organization to access the organization portal.
            </p>
            <Link
              href="/organization/register"
              className="inline-flex rounded-md bg-[#8B1E2B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#701621]"
            >
              Register Organization
            </Link>
          </CardContent>
        </Card>
      ) : (
        <>
          {ctx.organization.verification_status !== 'approved' && (
            <div className="mb-6 rounded-md border border-[#EBD2AC] bg-[#FDF4E6] p-4 text-sm text-[#9A5B13]">
              <strong>Verification Status: {ctx.organization.verification_status.toUpperCase()}</strong>
              {' — '}
              Only administrator-approved facilities can appear in public directories, accept voluntary donors publicly, publish blood requirements, or host donation camps.
              {ctx.organization.verification_notes && (
                <p className="mt-1 text-xs">Admin note: {ctx.organization.verification_notes}</p>
              )}
            </div>
          )}
          {children}
        </>
      )}
    </DashboardShell>
  );
}
