import React from 'react';
import { requireUser } from '@/lib/auth/session';
import { AccountSettingsClient } from '@/components/dashboard/AccountSettingsClient';

export default async function DashboardSettingsPage() {
  const ctx = await requireUser('/dashboard/settings');
  return <AccountSettingsClient email={ctx.user.email ?? ''} />;
}
