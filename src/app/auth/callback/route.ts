import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { sanitizeNextPath } from '@/lib/utils/cn';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const cookieStore = await cookies();
  const cookieNext = cookieStore.get('hero_auth_next')?.value;
  const rawNext = searchParams.get('next') ?? cookieNext ?? '/dashboard';
  const next = sanitizeNextPath(rawNext, '/dashboard');

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      let targetPath = next;

      if (user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('id, phone, profile_completed')
          .eq('id', user.id)
          .maybeSingle();

        if (!profile) {
          const meta = user.user_metadata ?? {};
          const fullName =
            (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
            (typeof meta.name === 'string' && meta.name.trim()) ||
            (user.email ? user.email.split('@')[0] : 'HERO Member');

          await supabase.from('profiles').insert({
            id: user.id,
            full_name: fullName,
            display_name: fullName,
            email: user.email ?? '',
            profile_completed: false,
          });
          targetPath = `/complete-profile?next=${encodeURIComponent(next)}`;
        } else if (!profile.profile_completed || !profile.phone) {
          targetPath = `/complete-profile?next=${encodeURIComponent(next)}`;
        }
      }

      const response = NextResponse.redirect(`${origin}${targetPath}`);
      response.cookies.delete('hero_auth_next');
      return response;
    }
  }

  return NextResponse.redirect(`${origin}/login?error=oauth_callback_failed`);
}
