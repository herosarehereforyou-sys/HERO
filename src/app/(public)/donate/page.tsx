import React from 'react';
import Link from 'next/link';
import { ArrowRight, Building2, CalendarDays, Users } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

export const metadata = {
  title: 'Donate Blood — Three Pathways',
  description: 'Choose how you want to donate blood: to an individual, to a verified hospital/blood bank, or at a donation camp.',
};

export default function DonateHubPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="max-w-2xl space-y-2">
        <p className="text-xs font-bold uppercase tracking-wider text-[#8B1E2B]">
          Donate Blood
        </p>
        <h1 className="font-editorial text-3xl font-bold text-[#1F1D1A]">
          Three Ways You Can Donate Through HERO
        </h1>
        <p className="text-sm leading-relaxed text-[#59544E]">
          Every donation takes place at a licensed healthcare facility or authorized camp after standard medical screening. Choose the pathway that fits how you want to help today.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card className="flex flex-col">
          <CardContent className="p-6 flex-1 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-md bg-[#F9ECEE] text-[#8B1E2B]">
                <Users className="h-5 w-5" />
              </div>
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-[#8B1E2B]">Option A</p>
                <h2 className="font-editorial text-xl font-bold text-[#1F1D1A]">
                  Donate to an Individual
                </h2>
                <p className="text-sm text-[#59544E]">
                  View active blood requests posted by families and coordinators. Filter by blood group and district, express interest, and coordinate at the listed hospital.
                </p>
              </div>
            </div>
            <Link
              href="/donate/person"
              className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#8B1E2B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#701621]"
            >
              Browse Active Requests <ArrowRight className="h-4 w-4" />
            </Link>
          </CardContent>
        </Card>

        <Card className="flex flex-col">
          <CardContent className="p-6 flex-1 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-md bg-[#EAF4EE] text-[#1F6E4A]">
                <Building2 className="h-5 w-5" />
              </div>
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-[#1F6E4A]">Option B</p>
                <h2 className="font-editorial text-xl font-bold text-[#1F1D1A]">
                  Donate to a Hospital or Blood Bank
                </h2>
                <p className="text-sm text-[#59544E]">
                  Discover approved hospitals and licensed blood banks that are accepting voluntary donors — even if they have not posted an urgent blood requirement.
                </p>
              </div>
            </div>
            <Link
              href="/donate/organizations"
              className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-[#8B1E2B] bg-white px-4 py-2.5 text-sm font-semibold text-[#8B1E2B] hover:bg-[#F9ECEE]"
            >
              Find Accepting Centers <ArrowRight className="h-4 w-4" />
            </Link>
          </CardContent>
        </Card>

        <Card className="flex flex-col">
          <CardContent className="p-6 flex-1 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-md bg-[#EDF3F7] text-[#2C4A63]">
                <CalendarDays className="h-5 w-5" />
              </div>
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-[#2C4A63]">Option C</p>
                <h2 className="font-editorial text-xl font-bold text-[#1F1D1A]">
                  Donate at a Blood Donation Camp
                </h2>
                <p className="text-sm text-[#59544E]">
                  Explore verified community blood donation camps scheduled across Meghalaya, reserve your spot, and have your donation recorded by the organizing facility.
                </p>
              </div>
            </div>
            <Link
              href="/donate/camps"
              className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-[#C9C1B6] bg-[#FAF8F5] px-4 py-2.5 text-sm font-semibold text-[#1F1D1A] hover:bg-[#F3EFE8]"
            >
              Explore Camps <ArrowRight className="h-4 w-4" />
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
