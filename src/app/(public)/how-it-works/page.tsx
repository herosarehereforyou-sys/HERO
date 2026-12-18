import React from 'react';
import Link from 'next/link';

export const metadata = { title: 'How HERO Works' };

export default function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wider text-[#8B1E2B]">Guide</p>
        <h1 className="font-editorial text-3xl font-bold text-[#1F1D1A]">How HERO Works</h1>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div className="rounded-lg border border-[#E3DDD4] bg-white p-5 space-y-2 text-sm text-[#3D3934]">
          <h2 className="font-editorial text-lg font-bold text-[#1F1D1A]">For Individuals</h2>
          <p>
            One unified account lets you both request blood (for yourself, family, or friends) and donate blood whenever you choose to enable your donor profile.
          </p>
          <p>
            You can donate to an individual request, visit a verified hospital or blood bank accepting voluntary donors, or register for a community donation camp.
          </p>
        </div>

        <div className="rounded-lg border border-[#E3DDD4] bg-white p-5 space-y-2 text-sm text-[#3D3934]">
          <h2 className="font-editorial text-lg font-bold text-[#1F1D1A]">For Hospitals &amp; Blood Banks</h2>
          <p>
            Organizations submit licensing and registration details for administrator review. Once approved, facilities can toggle voluntary donor acceptance even without posting an urgent blood requirement.
          </p>
          <p>
            Approved organizations can also publish specific blood requirements, manage donor appointments, host camps, and record verified donations.
          </p>
        </div>
      </div>

      <div className="rounded-lg border border-[#E3DDD4] bg-white p-6 space-y-2 text-sm text-[#3D3934]">
        <h2 className="font-editorial text-lg font-bold text-[#1F1D1A]">
          Transparent Donation Confirmation
        </h2>
        <p>
          Expressing interest in a request is never counted as a completed donation. After donation occurs at an authorized facility, recipients can confirm &ldquo;I received blood from this donor&rdquo; and send a thank-you note, donors can report their donation, and organizations record facility-verified donations.
        </p>
        <div className="pt-2">
          <Link href="/donate" className="font-semibold text-[#8B1E2B] hover:underline">
            Explore the 3 Donation Pathways →
          </Link>
        </div>
      </div>
    </div>
  );
}
