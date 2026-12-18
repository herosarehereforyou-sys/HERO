'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Droplet, Menu, X, LogOut, ArrowLeft } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export interface NavItem {
  href: string;
  label: string;
  badge?: string | number;
}

interface DashboardShellProps {
  title: string;
  subtitle: string;
  navItems: NavItem[];
  userDisplayName: string;
  userEmail: string;
  children: React.ReactNode;
}

export function DashboardShell({
  title,
  subtitle,
  navItems,
  userDisplayName,
  userEmail,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/');
    router.refresh();
  }

  const navContent = (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="border-b border-[#EFECE6] px-4 py-4">
          <Link href="/" className="flex items-center gap-2 text-[#1F1D1A]">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#8B1E2B] text-white">
              <Droplet className="h-4 w-4" />
            </span>
            <div>
              <p className="font-editorial text-sm font-bold leading-none">HERO</p>
              <p className="mt-0.5 text-[11px] text-[#59544E]">{title}</p>
            </div>
          </Link>
        </div>

        <nav className="space-y-0.5 px-3 py-3" aria-label={`${title} navigation`}>
          {navItems.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== '/dashboard' &&
                item.href !== '/organization' &&
                item.href !== '/admin' &&
                pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setDrawerOpen(false)}
                className={`flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#F9ECEE] text-[#8B1E2B] font-semibold'
                    : 'text-[#3D3934] hover:bg-[#F3EFE8] hover:text-[#1F1D1A]'
                }`}
              >
                <span>{item.label}</span>
                {item.badge !== undefined && item.badge !== 0 && (
                  <span className="rounded bg-[#8B1E2B] px-1.5 py-0.5 text-[11px] font-semibold text-white">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-[#EFECE6] p-4 space-y-3">
        <div className="text-xs">
          <p className="font-semibold text-[#1F1D1A] truncate">{userDisplayName}</p>
          <p className="text-[#59544E] truncate">{userEmail}</p>
        </div>
        <div className="flex flex-col gap-1.5">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E3DDD4] px-2.5 py-1.5 text-xs font-medium text-[#3D3934] hover:bg-[#F3EFE8]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Public Website
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#8B1E2B] hover:bg-[#F9ECEE] cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex flex-col lg:flex-row">
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 border-r border-[#E3DDD4] bg-white">
        <div className="sticky top-0 h-screen overflow-y-auto">{navContent}</div>
      </aside>

      <header className="flex items-center justify-between border-b border-[#E3DDD4] bg-white px-4 py-3 lg:hidden">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded bg-[#8B1E2B] text-white">
            <Droplet className="h-4 w-4" />
          </span>
          <div>
            <p className="text-sm font-bold text-[#1F1D1A]">{title}</p>
            <p className="text-[11px] text-[#59544E]">{subtitle}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setDrawerOpen((v) => !v)}
          className="rounded-md p-2 text-[#1F1D1A] hover:bg-[#F3EFE8]"
          aria-label="Toggle dashboard menu"
        >
          {drawerOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>

      {drawerOpen && (
        <div className="border-b border-[#E3DDD4] bg-white lg:hidden">{navContent}</div>
      )}

      <main id="main-content" className="flex-1 min-w-0">
        <div className="border-b border-[#E3DDD4] bg-white px-4 py-4 sm:px-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#8B1E2B]">
            {title}
          </p>
          <p className="text-sm text-[#59544E]">{subtitle}</p>
        </div>
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-8">{children}</div>
      </main>
    </div>
  );
}
