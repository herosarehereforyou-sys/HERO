import React from 'react';
import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth/session';
import { getUserNotifications } from '@/services/notification.service';
import { DashboardShell, type NavItem } from '@/components/navigation/DashboardShell';

export default async function IndividualDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await requireUser('/dashboard');

  if (!ctx.profile || !ctx.profile.profile_completed || !ctx.profile.phone) {
    redirect('/complete-profile?next=/dashboard');
  }

  const { unreadCount } = await getUserNotifications(ctx.user.id, 20);

  const navItems: NavItem[] = [
    { href: '/dashboard', label: 'Overview' },
    { href: '/dashboard/donate', label: 'Donate Blood Hub' },
    { href: '/donate/person', label: 'Donate to an Individual' },
    { href: '/donate/organizations', label: 'Donate to an Organization' },
    { href: '/donate/camps', label: 'Donate at a Camp' },
    { href: '/find-donors', label: 'Find Donors' },
    { href: '/dashboard/donor', label: 'Donor Profile' },
    { href: '/dashboard/requests', label: 'Request Blood & My Requests' },
    { href: '/dashboard/responses', label: 'My Donor Responses' },
    { href: '/dashboard/organizations', label: 'Organization Visits' },
    { href: '/dashboard/camps', label: 'My Registered Camps' },
    { href: '/dashboard/donations', label: 'My Donations & History' },
    { href: '/dashboard/appreciation', label: 'Appreciation' },
    { href: '/dashboard/notifications', label: 'Notifications', badge: unreadCount },
    { href: '/dashboard/profile', label: 'Profile Settings' },
    { href: '/dashboard/settings', label: 'Account & Privacy' },
  ];

  if (ctx.organization) {
    navItems.push({ href: '/organization', label: '→ Organization Portal' });
  }
  if (ctx.profile?.role === 'super_admin') {
    navItems.push({ href: '/admin', label: '→ Admin Panel' });
  }

  return (
    <DashboardShell
      title="Individual Dashboard"
      subtitle="Donate blood, manage requests, track confirmations, and control your privacy."
      navItems={navItems}
      userDisplayName={ctx.profile?.display_name ?? ctx.user.email ?? 'Member'}
      userEmail={ctx.user.email ?? ''}
    >
      {ctx.profile?.account_status === 'suspended' && (
        <div className="mb-6 rounded-md border border-[#EBBBC1] bg-[#FDECEE] p-4 text-sm text-[#A61B2B]">
          Your account is currently suspended. Public donor visibility and new requests are disabled. Contact platform administrators for review.
        </div>
      )}
      {children}
    </DashboardShell>
  );
}
