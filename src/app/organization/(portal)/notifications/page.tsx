import React from 'react';
import { requireOrganizationAccount } from '@/lib/auth/session';
import { getUserNotifications } from '@/services/notification.service';
import { NotificationsListClient } from '@/components/dashboard/NotificationsListClient';

export default async function OrganizationNotificationsPage() {
  const ctx = await requireOrganizationAccount();
  const { notifications } = await getUserNotifications(ctx.user.id, 100);

  return <NotificationsListClient userId={ctx.user.id} notifications={notifications} />;
}
