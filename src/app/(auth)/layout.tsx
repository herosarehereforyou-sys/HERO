import React from 'react';
import Link from 'next/link';
import { Droplet } from 'lucide-react';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5]">
      <header className="border-b border-[#E3DDD4] bg-white px-4 py-4 sm:px-6">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#8B1E2B] text-white">
              <Droplet className="h-4 w-4" />
            </span>
            <span className="font-editorial text-lg font-bold text-[#1F1D1A]">HERO</span>
          </Link>
          <Link href="/" className="text-xs font-semibold text-[#59544E] hover:text-[#1F1D1A]">
            Back to Public Website
          </Link>
        </div>
      </header>
      <main id="main-content" className="flex-1 flex items-center justify-center px-4 py-10">
        {children}
      </main>
    </div>
  );
}
