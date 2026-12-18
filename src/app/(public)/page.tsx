import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  HeartHandshake,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { listPublicBloodRequests } from '@/services/request.service';
import { listPublicOrganizations } from '@/services/organization.service';
import { listPublicCamps } from '@/services/camp.service';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { ORGANIZATION_TYPE_LABELS, ORG_DONATION_STATUS_LABELS, URGENCY_LABELS } from '@/types/domain';
import { formatDate } from '@/lib/utils/cn';

export default async function HomePage() {
  const [{ requests }, { organizations }, { camps }] = await Promise.all([
    listPublicBloodRequests({ state: 'Meghalaya' }),
    listPublicOrganizations({ state: 'Meghalaya', only_accepting: true }),
    listPublicCamps({ state: 'Meghalaya' }),
  ]);

  return (
    <div>
      {/* Editorial Civic Hero */}
      <section className="border-b border-[#E3DDD4] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 rounded border border-[#DFBFC4] bg-[#F9ECEE] px-3 py-1 text-xs font-semibold text-[#8B1E2B]">
                Meghalaya Community Blood Coordination Network
              </div>
              <h1 className="font-editorial text-4xl font-bold tracking-tight text-[#1F1D1A] sm:text-5xl">
                Be Someone&apos;s Hero.
              </h1>
              <p className="text-lg font-medium text-[#3D3934]">
                One Donation. One Connection. A Difference That Matters.
              </p>
              <p className="max-w-2xl text-base leading-relaxed text-[#59544E]">
                HERO connects individuals in need of blood, voluntary donors, verified hospitals, licensed blood banks, and community donation camps across all 12 districts of Meghalaya — built with strict contact privacy and transparent donation confirmation.
              </p>

              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  href="/find-donors"
                  className="inline-flex items-center gap-2 rounded-md bg-[#8B1E2B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#701621]"
                >
                  <Search className="h-4 w-4" />
                  Find Blood Donors
                </Link>
                <Link
                  href="/donate"
                  className="inline-flex items-center gap-2 rounded-md border border-[#8B1E2B] bg-white px-5 py-2.5 text-sm font-semibold text-[#8B1E2B] hover:bg-[#F9ECEE]"
                >
                  Donate Blood
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/dashboard/requests"
                  className="inline-flex items-center gap-2 rounded-md border border-[#C9C1B6] bg-[#FAF8F5] px-5 py-2.5 text-sm font-semibold text-[#1F1D1A] hover:bg-[#F3EFE8]"
                >
                  Request Blood
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-lg border border-[#E3DDD4] bg-[#FAF8F5] p-6 space-y-4">
                <h2 className="font-editorial text-lg font-semibold text-[#1F1D1A]">
                  How HERO Keeps Communities Safe
                </h2>
                <ul className="space-y-3 text-sm text-[#3D3934]">
                  <li className="flex items-start gap-2.5">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#8B1E2B]" />
                    <span>
                      <strong>Privacy by default:</strong> Phone numbers and patient references are never exposed in public search.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1F6E4A]" />
                    <span>
                      <strong>Verified facilities only:</strong> Only admin-reviewed hospitals and licensed blood banks appear as verified collection centers.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <HeartHandshake className="mt-0.5 h-4 w-4 shrink-0 text-[#8B1E2B]" />
                    <span>
                      <strong>Honest donation records:</strong> Self-reported donations stay distinct from organization-verified facility donations.
                    </span>
                  </li>
                </ul>
                <div className="border-t border-[#E3DDD4] pt-3 text-xs text-[#59544E]">
                  Medical eligibility, compatibility testing, and collection remain solely the responsibility of licensed healthcare professionals.
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Three Donation Pathways */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#8B1E2B]">
              Three Ways to Give
            </p>
            <h2 className="font-editorial mt-1 text-2xl font-bold text-[#1F1D1A]">
              Choose How You Want to Donate Blood
            </h2>
          </div>
          <Link href="/donate" className="text-sm font-semibold text-[#8B1E2B] hover:underline">
            Explore all pathways →
          </Link>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          <Card>
            <CardContent className="p-6 space-y-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[#F9ECEE] text-[#8B1E2B]">
                <Users className="h-5 w-5" />
              </div>
              <h3 className="font-editorial text-lg font-semibold text-[#1F1D1A]">
                1. Donate to an Individual
              </h3>
              <p className="text-sm leading-relaxed text-[#59544E]">
                Browse active blood requests in your district, express interest safely, coordinate with the family at the hospital, and receive confirmation.
              </p>
              <Link
                href="/donate/person"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#8B1E2B] hover:underline"
              >
                View active requests <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6 space-y-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[#EAF4EE] text-[#1F6E4A]">
                <Building2 className="h-5 w-5" />
              </div>
              <h3 className="font-editorial text-lg font-semibold text-[#1F1D1A]">
                2. Donate to a Hospital or Blood Bank
              </h3>
              <p className="text-sm leading-relaxed text-[#59544E]">
                Discover approved hospitals and licensed blood banks accepting voluntary donors — even when no emergency request is posted.
              </p>
              <Link
                href="/donate/organizations"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#8B1E2B] hover:underline"
              >
                Browse accepting centers <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6 space-y-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[#EDF3F7] text-[#2C4A63]">
                <CalendarDays className="h-5 w-5" />
              </div>
              <h3 className="font-editorial text-lg font-semibold text-[#1F1D1A]">
                3. Donate at a Blood Donation Camp
              </h3>
              <p className="text-sm leading-relaxed text-[#59544E]">
                Find upcoming verified blood donation drives across Meghalaya, register your attendance, and have your donation recorded on site.
              </p>
              <Link
                href="/donate/camps"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#8B1E2B] hover:underline"
              >
                Explore upcoming camps <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Live Snapshot Columns */}
      <section className="border-t border-[#E3DDD4] bg-white py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-8 lg:grid-cols-3">
          {/* Active Blood Requests */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-xl font-bold text-[#1F1D1A]">
                Active Blood Requests
              </h2>
              <Link href="/blood-requests" className="text-xs font-semibold text-[#8B1E2B] hover:underline">
                View all
              </Link>
            </div>
            {requests.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#C9C1B6] bg-[#FAF8F5] p-5 text-sm text-[#59544E]">
                No active blood requests right now. Registered members can post a request from their dashboard.
              </div>
            ) : (
              <div className="space-y-3">
                {requests.slice(0, 3).map((req) => (
                  <Link key={req.id} href={`/blood-requests/${req.id}`} className="block">
                    <Card className="hover:border-[#8B1E2B] transition-colors">
                      <CardContent className="p-4 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <Badge variant="brand">{req.blood_group}</Badge>
                          <Badge variant={req.urgency === 'critical' ? 'danger' : 'warning'}>
                            {URGENCY_LABELS[req.urgency]}
                          </Badge>
                        </div>
                        <p className="text-sm font-semibold text-[#1F1D1A]">{req.hospital_name}</p>
                        <p className="text-xs text-[#59544E]">
                          {req.city}, {req.district} · {req.units_required - req.units_fulfilled} unit(s) still needed
                        </p>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Hospitals & Blood Banks Accepting Donors */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-xl font-bold text-[#1F1D1A]">
                Accepting Voluntary Donors
              </h2>
              <Link href="/organizations" className="text-xs font-semibold text-[#8B1E2B] hover:underline">
                Directory
              </Link>
            </div>
            {organizations.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#C9C1B6] bg-[#FAF8F5] p-5 text-sm text-[#59544E]">
                Verified hospitals and blood banks enabling voluntary donations appear here once approved.{' '}
                <Link href="/organization/register" className="font-semibold text-[#8B1E2B] underline">
                  Register a facility
                </Link>
                .
              </div>
            ) : (
              <div className="space-y-3">
                {organizations.slice(0, 3).map((org) => (
                  <Link key={org.id} href={`/organizations/${org.id}`} className="block">
                    <Card className="hover:border-[#8B1E2B] transition-colors">
                      <CardContent className="p-4 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant="success">Verified</Badge>
                          <span className="text-[11px] font-medium text-[#59544E]">
                            {ORGANIZATION_TYPE_LABELS[org.organization_type]}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-[#1F1D1A]">{org.name}</p>
                        <p className="text-xs text-[#59544E]">
                          {org.city}, {org.district} · {ORG_DONATION_STATUS_LABELS[org.donation_status]}
                        </p>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Upcoming Camps */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-xl font-bold text-[#1F1D1A]">
                Upcoming Donation Camps
              </h2>
              <Link href="/camps" className="text-xs font-semibold text-[#8B1E2B] hover:underline">
                View all
              </Link>
            </div>
            {camps.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#C9C1B6] bg-[#FAF8F5] p-5 text-sm text-[#59544E]">
                No upcoming donation camps scheduled yet. Approved organizations can publish camps from their portal.
              </div>
            ) : (
              <div className="space-y-3">
                {camps.slice(0, 3).map((camp) => (
                  <Link key={camp.id} href={`/camps/${camp.id}`} className="block">
                    <Card className="hover:border-[#8B1E2B] transition-colors">
                      <CardContent className="p-4 space-y-1.5">
                        <Badge variant="info">{formatDate(camp.event_date)}</Badge>
                        <p className="text-sm font-semibold text-[#1F1D1A]">{camp.event_name}</p>
                        <p className="text-xs text-[#59544E]">
                          {camp.venue} · {camp.city}, {camp.district}
                        </p>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Dual Registration Callout */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-lg border border-[#E3DDD4] bg-white p-6 space-y-3">
            <h2 className="font-editorial text-xl font-bold text-[#1F1D1A]">
              One Account for Individuals
            </h2>
            <p className="text-sm text-[#59544E]">
              Register once with Google or email to request blood for yourself or family, activate your donor profile whenever ready, register for camps, and receive verified appreciation.
            </p>
            <div className="pt-1">
              <Link
                href="/register"
                className="inline-flex items-center rounded-md bg-[#8B1E2B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#701621]"
              >
                Create Individual Account
              </Link>
            </div>
          </div>

          <div className="rounded-lg border border-[#E3DDD4] bg-white p-6 space-y-3">
            <h2 className="font-editorial text-xl font-bold text-[#1F1D1A]">
              For Hospitals, Blood Banks &amp; Organizers
            </h2>
            <p className="text-sm text-[#59544E]">
              Submit your facility details and licensing documents for admin verification. Once approved, accept voluntary walk-in or scheduled donors, publish blood requirements, and host donation camps.
            </p>
            <div className="pt-1">
              <Link
                href="/organization/register"
                className="inline-flex items-center rounded-md border border-[#8B1E2B] bg-white px-4 py-2 text-sm font-semibold text-[#8B1E2B] hover:bg-[#F9ECEE]"
              >
                Register an Organization
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
