import React from 'react';
import { requireUser } from '@/lib/auth/session';
import { getDonorRequestResponses } from '@/services/request.service';
import { MyResponsesManager } from '@/components/donor/MyResponsesManager';

export default async function DashboardResponsesPage() {
  const ctx = await requireUser('/dashboard/responses');
  const responses = await getDonorRequestResponses(ctx.user.id);

  return <MyResponsesManager responses={responses} />;
}
