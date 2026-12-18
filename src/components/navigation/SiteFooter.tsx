import React from 'react';
import Link from 'next/link';
import { Droplet } from 'lucide-react';

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-[#E3DDD4] bg-white">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#8B1E2B] text-white">
                <Droplet className="h-4 w-4" />
              </span>
              <span className="font-editorial text-base font-bold text-[#1F1D1A]">HERO</span>
            </div>
            <p className="text-sm font-medium text-[#1F1D1A]">Be Someone&apos;s Hero.</p>
            <p className="text-xs leading-relaxed text-[#59544E]">
              One Donation. One Connection. A Difference That Matters. Community blood coordination network starting in Meghalaya, India.
            </p>
          </div>

          <div>
            <h3 className="font-sans text-xs font-bold uppercase tracking-wider text-[#59544E]">
              Donate &amp; Discover
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[#3D3934]">
              <li><Link href="/find-donors" className="hover:text-[#8B1E2B]">Find Donors</Link></li>
              <li><Link href="/donate" className="hover:text-[#8B1E2B]">Donate Blood (3 Pathways)</Link></li>
              <li><Link href="/organizations" className="hover:text-[#8B1E2B]">Hospitals &amp; Blood Banks</Link></li>
              <li><Link href="/camps" className="hover:text-[#8B1E2B]">Blood Donation Camps</Link></li>
              <li><Link href="/blood-requests" className="hover:text-[#8B1E2B]">Active Blood Requests</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-sans text-xs font-bold uppercase tracking-wider text-[#59544E]">
              Participation
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[#3D3934]">
              <li><Link href="/register" className="hover:text-[#8B1E2B]">Individual Registration</Link></li>
              <li><Link href="/organization/register" className="hover:text-[#8B1E2B]">Hospital / Blood Bank Registration</Link></li>
              <li><Link href="/how-it-works" className="hover:text-[#8B1E2B]">How HERO Works</Link></li>
              <li><Link href="/about" className="hover:text-[#8B1E2B]">About HERO</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-sans text-xs font-bold uppercase tracking-wider text-[#59544E]">
              Safety &amp; Governance
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[#3D3934]">
              <li><Link href="/safety" className="hover:text-[#8B1E2B]">Medical &amp; Screening Notice</Link></li>
              <li><Link href="/privacy" className="hover:text-[#8B1E2B]">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-[#8B1E2B]">Terms of Use</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-8 border-t border-[#EFECE6] pt-6 text-xs leading-relaxed text-[#59544E]">
          HERO connects community members and licensed healthcare facilities. Medical eligibility, compatibility testing, collection, and blood safety remain solely the responsibility of licensed healthcare professionals and authorized facilities.
        </div>
      </div>
    </footer>
  );
}
