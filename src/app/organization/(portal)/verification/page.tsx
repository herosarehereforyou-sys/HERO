import React from 'react';
import { requireOrganizationAccount } from '@/lib/auth/session';
import { OrgVerificationClient } from '@/components/organization/OrgVerificationClient';

export default async function OrganizationVerificationPage() {
  const ctx = await requireOrganizationAccount();
  if (!ctx.organization) return null;

  return <OrgVerificationClient userId={ctx.user.id} org={ctx.organization} />;
}
