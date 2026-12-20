import React from 'react';
import { requireOrganizationAccount } from '@/lib/auth/session';
import { getActiveLocations } from '@/services/location.service';
import { OrgProfileEditorClient } from '@/components/organization/OrgProfileEditorClient';

export default async function OrganizationProfilePage() {
  const [ctx, { locations }] = await Promise.all([
    requireOrganizationAccount(),
    getActiveLocations(),
  ]);
  if (!ctx.organization) return null;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">Organization Profile</h1>
        <p className="text-sm text-[#59544E]">
          Maintain accurate facility contact details, license references, and full Meghalaya address.
        </p>
      </div>
      <OrgProfileEditorClient org={ctx.organization} locations={locations} />
    </div>
  );
}
