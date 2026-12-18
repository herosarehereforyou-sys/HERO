import React from 'react';
import Link from 'next/link';
import { ArrowRight, Building2, CalendarDays, Users } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

export default function DashboardDonatePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">
          Donate Blood — Select a Pathway
        </h1>
        <p className="text-sm text-[#59544E]">
          Choose whether you want to respond to an individual request, visit a verified hospital/blood bank, or attend a camp.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-3">
        <Card>
          <CardContent className="p-5 space-y-3">
            <Users className="h-6 w-6 text-[#8B1E2B]" />
            <h2 className="font-editorial text-lg font-bold text-[#1F1D1A]">
              Donate to an Individual
            </h2>
            <p className="text-xs leading-relaxed text-[#59544E]">
              Filter active requests by blood group and district, express interest, and confirm after donating at the hospital.
            </p>
            <Link
              href="/donate/person"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#8B1E2B] hover:underline"
            >
              Browse active requests <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 space-y-3">
            <Building2 className="h-6 w-6 text-[#1F6E4A]" />
            <h2 className="font-editorial text-lg font-bold text-[#1F1D1A]">
              Donate to a Hospital or Blood Bank
            </h2>
            <p className="text-xs leading-relaxed text-[#59544E]">
              Browse verified hospitals and licensed blood banks accepting voluntary donors across Meghalaya.
            </p>
            <Link
              href="/donate/organizations"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#8B1E2B] hover:underline"
            >
              View accepting centers <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 space-y-3">
            <CalendarDays className="h-6 w-6 text-[#2C4A63]" />
            <h2 className="font-editorial text-lg font-bold text-[#1F1D1A]">
              Donate at a Donation Camp
            </h2>
            <p className="text-xs leading-relaxed text-[#59544E]">
              Register for upcoming verified community blood donation drives near you.
            </p>
            <Link
              href="/donate/camps"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#8B1E2B] hover:underline"
            >
              Find upcoming camps <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
