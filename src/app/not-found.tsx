import React from 'react';
import Link from 'next/link';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center px-4">
      <div className="max-w-md w-full rounded-lg border border-[#E3DDD4] bg-white p-6 space-y-4 text-center">
        <p className="text-xs font-bold uppercase tracking-wider text-[#8B1E2B]">404 · Not Found</p>
        <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">
          Page Not Available
        </h1>
        <p className="text-sm text-[#59544E]">
          The requested donor profile, blood request, organization, or camp could not be found or is no longer active.
        </p>
        <div className="flex justify-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center rounded-md bg-[#8B1E2B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#701621]"
          >
            Back to HERO
          </Link>
          <Link
            href="/donate"
            className="inline-flex items-center rounded-md border border-[#C9C1B6] px-4 py-2 text-sm font-semibold text-[#1F1D1A] hover:bg-[#F3EFE8]"
          >
            Donate Blood
          </Link>
        </div>
      </div>
    </div>
  );
}
