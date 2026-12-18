import React from 'react';
import { requireSuperAdmin } from '@/lib/auth/session';
import { DashboardShell, type NavItem } from '@/components/navigation/DashboardShell';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireSuperAdmin();

  const navItems: NavItem[] = [
    { href: '/admin', label: 'Overview' },
    { href: '/admin/organizations', label: 'Organizations' },
    { href: '/admin/users', label: 'Users' },
    { href: '/admin/donors', label: 'Donors' },
    { href: '/admin/requests', label: 'Blood Requests' },
    { href: '/admin/camps', label: 'Donation Camps' },
    { href: '/admin/donations', label: 'Donation Records' },
    { href: '/admin/reports', label: 'Reports' },
    { href: '/admin/locations', label: 'Locations' },
    { href: '/admin/settings', label: 'Audit Logs & Settings' },
    { href: '/dashboard', label: '→ Individual Dashboard' },
  ];

  return (
    <DashboardShell
      title="Admin Panel"
      subtitle="Central governance, organization verification, disputes, and location management."
      navItems={navItems}
      userDisplayName={ctx.profile?.display_name ?? 'Super Admin'}
      userEmail={ctx.user.email ?? ''}
    >
      {children}
    </DashboardShell>
  );
}
