import React from 'react';
import { requireUser } from '@/lib/auth/session';
import { getActiveLocations } from '@/services/location.service';
import { DonorProfileForm } from '@/components/donor/DonorProfileForm';

export default async function DashboardDonorPage() {
  const [ctx, { locations }] = await Promise.all([
    requireUser('/dashboard/donor'),
    getActiveLocations(),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">
          Donor Profile &amp; Availability
        </h1>
        <p className="text-sm text-[#59544E]">
          Activate your donor profile whenever you are ready, control public listing visibility, and manage contact consent.
        </p>
      </div>

      <DonorProfileForm
        userId={ctx.user.id}
        profile={ctx.profile}
        donorProfile={ctx.donorProfile}
        locations={locations}
      />
    </div>
  );
}
