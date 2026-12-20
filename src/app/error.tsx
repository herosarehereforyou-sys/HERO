'use client';

import React from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center px-4">
      <div className="max-w-md w-full rounded-lg border border-[#E3DDD4] bg-white p-6 space-y-4 text-center">
        <p className="text-xs font-bold uppercase tracking-wider text-[#8B1E2B]">HERO Network</p>
        <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">
          Something went wrong
        </h1>
        <p className="text-sm text-[#59544E]">
          We could not complete this request right now. Please try again or return to the homepage.
        </p>
        <div className="flex justify-center gap-3">
          <Button type="button" onClick={reset}>
            Try Again
          </Button>
          <Link
            href="/"
            className="inline-flex items-center rounded-md border border-[#C9C1B6] px-4 py-2 text-sm font-semibold text-[#1F1D1A] hover:bg-[#F3EFE8]"
          >
            Go Home
          </Link>
        </div>
      </div>
    </div>
  );
}
