import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import type { Database } from '@/types/database';
import { getOptionalSupabasePublicConfig } from './env';
import { sanitizeNextPath } from '@/lib/utils/cn';

const PROTECTED_PREFIXES = ['/dashboard', '/organization', '/admin', '/complete-profile'];

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const cfg = getOptionalSupabasePublicConfig();
  if (!cfg) {
    return supabaseResponse;
  }

  const supabase = createServerClient<Database>(cfg.url, cfg.key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;
  const isPublicOrgEntry = pathname === '/organization/register';
  const isProtected =
    !isPublicOrgEntry &&
    PROTECTED_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    );

  if (isProtected && !user) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    loginUrl.search = '';
    const requestedPath = sanitizeNextPath(`${pathname}${request.nextUrl.search}`, '/dashboard');
    loginUrl.searchParams.set('next', requestedPath);
    return NextResponse.redirect(loginUrl);
  }

  return supabaseResponse;
}
