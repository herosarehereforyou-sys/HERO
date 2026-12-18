'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Droplet, Menu, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import type { UserRole } from '@/types/database';

interface SiteHeaderProps {
  userEmail?: string | null;
  displayName?: string | null;
  role?: UserRole | null;
}

const PUBLIC_LINKS = [
  { href: '/find-donors', label: 'Find Donors' },
  { href: '/donate', label: 'Donate Blood' },
  { href: '/organizations', label: 'Hospitals & Blood Banks' },
  { href: '/camps', label: 'Donation Camps' },
  { href: '/blood-requests', label: 'Blood Requests' },
  { href: '/how-it-works', label: 'How It Works' },
];

export function SiteHeader({ userEmail, displayName, role }: SiteHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/');
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[#E3DDD4] bg-white">
      <div className="border-b border-[#EFECE6] bg-[#F3EFE8] px-4 py-1.5 text-center text-xs text-[#4A453F]">
        HERO is a community coordination network in Meghalaya — not a blood bank or emergency medical service. In emergencies, contact local hospitals or 108 directly.
      </div>
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <span className="flex h-9 w-9 items-center justify-center rounded-md bg-[#8B1E2B] text-white">
            <Droplet className="h-5 w-5" />
          </span>
          <span className="flex flex-col leading-tight">
            <span className="font-editorial text-lg font-bold tracking-tight text-[#1F1D1A]">
              HERO
            </span>
            <span className="text-[11px] font-medium text-[#59544E]">
              Be Someone&apos;s Hero
            </span>
          </span>
        </Link>

        <nav className="hidden lg:flex items-center gap-1" aria-label="Primary navigation">
          {PUBLIC_LINKS.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#F9ECEE] text-[#8B1E2B]'
                    : 'text-[#3D3934] hover:bg-[#F3EFE8] hover:text-[#1F1D1A]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden lg:flex items-center gap-2.5">
          {userEmail ? (
            <>
              {role === 'super_admin' && (
                <Link
                  href="/admin"
                  className="rounded-md border border-[#DFBFC4] bg-[#F9ECEE] px-3 py-1.5 text-xs font-semibold text-[#8B1E2B] hover:bg-[#F3DCE0]"
                >
                  Admin Panel
                </Link>
              )}
              {role === 'organization' && (
                <Link
                  href="/organization"
                  className="rounded-md border border-[#C9C1B6] bg-white px-3 py-1.5 text-xs font-semibold text-[#1F1D1A] hover:bg-[#F3EFE8]"
                >
                  Org Portal
                </Link>
              )}
              <Link
                href="/dashboard"
                className="rounded-md bg-[#8B1E2B] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#701621]"
              >
                {displayName ? `${displayName.split(' ')[0]}'s Dashboard` : 'Dashboard'}
              </Link>
              <Button variant="ghost" size="sm" onClick={handleSignOut}>
                Sign out
              </Button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-md px-3 py-2 text-sm font-semibold text-[#1F1D1A] hover:bg-[#F3EFE8]"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="rounded-md bg-[#8B1E2B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#701621]"
              >
                Join HERO
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="lg:hidden rounded-md p-2 text-[#1F1D1A] hover:bg-[#F3EFE8]"
          aria-label="Toggle navigation menu"
          onClick={() => setMobileOpen((v) => !v)}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#E3DDD4] bg-white px-4 py-4 lg:hidden">
          <nav className="flex flex-col space-y-1">
            {PUBLIC_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-md px-3 py-2 text-sm font-medium text-[#1F1D1A] hover:bg-[#F3EFE8]"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="mt-4 flex flex-col gap-2 border-t border-[#EFECE6] pt-4">
            {userEmail ? (
              <>
                <Link
                  href="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-md bg-[#8B1E2B] px-4 py-2 text-center text-sm font-semibold text-white"
                >
                  Individual Dashboard
                </Link>
                {role === 'organization' && (
                  <Link
                    href="/organization"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-md border border-[#C9C1B6] px-4 py-2 text-center text-sm font-semibold text-[#1F1D1A]"
                  >
                    Organization Dashboard
                  </Link>
                )}
                {role === 'super_admin' && (
                  <Link
                    href="/admin"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-md border border-[#DFBFC4] bg-[#F9ECEE] px-4 py-2 text-center text-sm font-semibold text-[#8B1E2B]"
                  >
                    Admin Panel
                  </Link>
                )}
                <Button variant="secondary" onClick={handleSignOut}>
                  Sign out
                </Button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-md border border-[#C9C1B6] px-4 py-2 text-center text-sm font-semibold text-[#1F1D1A]"
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-md bg-[#8B1E2B] px-4 py-2 text-center text-sm font-semibold text-white"
                >
                  Join HERO
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
