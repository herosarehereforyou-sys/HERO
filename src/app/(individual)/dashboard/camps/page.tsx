import React from 'react';
import Link from 'next/link';
import { requireUser } from '@/lib/auth/session';
import { getUserCampRegistrations } from '@/services/camp.service';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { formatDate } from '@/lib/utils/cn';

export default async function DashboardCampsPage() {
  await requireUser('/dashboard/camps');
  const registrations = await getUserCampRegistrations();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">
            My Registered Donation Camps
          </h1>
          <p className="text-sm text-[#59544E]">
            View your camp registrations or discover upcoming drives across Meghalaya.
          </p>
        </div>
        <Link
          href="/donate/camps"
          className="rounded-md bg-[#8B1E2B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#701621]"
        >
          Explore Camps
        </Link>
      </div>

      {registrations.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-sm text-[#59544E]">
            You have not registered for any blood donation camps yet.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {registrations.map((reg) => (
            <Card key={reg.id}>
              <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <Link
                    href={`/camps/${reg.camp_id}`}
                    className="font-editorial text-base font-bold text-[#1F1D1A] hover:text-[#8B1E2B]"
                  >
                    {reg.event_name}
                  </Link>
                  <p className="text-xs text-[#59544E]">
                    {reg.organization_name} · {formatDate(reg.event_date)} · {reg.venue},{' '}
                    {reg.city}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant={
                      reg.status === 'donation_recorded' || reg.status === 'attended'
                        ? 'success'
                        : reg.status === 'cancelled'
                        ? 'neutral'
                        : 'info'
                    }
                  >
                    {reg.status.replace('_', ' ')}
                  </Badge>
                  <Link
                    href={`/camps/${reg.camp_id}`}
                    className="text-xs font-semibold text-[#8B1E2B] hover:underline"
                  >
                    Details
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
