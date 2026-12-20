import React from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { requireUser } from '@/lib/auth/session';
import { DonorAppointmentCancelButton } from '@/components/common/DonorAppointmentCancelButton';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { formatDate } from '@/lib/utils/cn';

export default async function DashboardOrganizationsPage() {
  await requireUser('/dashboard/organizations');
  const supabase = await createClient();

  const { data: appointments } = await supabase.rpc('get_my_org_appointments');
  const items = appointments ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">
            Hospital &amp; Blood Bank Visits
          </h1>
          <p className="text-sm text-[#59544E]">
            Track your voluntary donation visits and appointments at verified facilities.
          </p>
        </div>
        <Link
          href="/donate/organizations"
          className="rounded-md bg-[#8B1E2B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#701621]"
        >
          Browse Accepting Centers
        </Link>
      </div>

      {items.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-sm text-[#59544E]">
            You have not scheduled any hospital or blood bank visits yet.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((appt) => (
            <Card key={appt.id}>
              <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <Link
                    href={`/organizations/${appt.organization_id}`}
                    className="font-editorial text-base font-bold text-[#1F1D1A] hover:text-[#8B1E2B]"
                  >
                    {appt.organization_name}
                  </Link>
                  <p className="text-xs text-[#59544E]">
                    {appt.organization_city}, {appt.organization_district} · Preferred date:{' '}
                    {formatDate(appt.preferred_date)}{' '}
                    {appt.preferred_slot ? `(${appt.preferred_slot})` : ''} ·{' '}
                    <span className="capitalize">{appt.visit_type.replace('_', '-')}</span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant={
                      appt.status === 'completed' || appt.status === 'confirmed'
                        ? 'success'
                        : appt.status === 'cancelled'
                        ? 'neutral'
                        : 'warning'
                    }
                  >
                    {appt.status}
                  </Badge>
                  {['pending', 'confirmed'].includes(appt.status) && (
                    <DonorAppointmentCancelButton appointmentId={appt.id} />
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
