import React from 'react';
import { requireUser } from '@/lib/auth/session';
import { getUserNotifications } from '@/services/notification.service';
import { NotificationsListClient } from '@/components/dashboard/NotificationsListClient';

export default async function DashboardNotificationsPage() {
  const ctx = await requireUser('/dashboard/notifications');
  const { notifications } = await getUserNotifications(ctx.user.id, 50);

  return <NotificationsListClient userId={ctx.user.id} notifications={notifications} />;
}
