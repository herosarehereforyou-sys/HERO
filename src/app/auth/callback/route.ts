import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const rawNext = searchParams.get('next') ?? '/dashboard';
  const next = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/dashboard';

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('id, phone, profile_completed')
          .eq('id', user.id)
          .maybeSingle();

        // Only insert initial profile if trigger hasn't created it yet; NEVER overwrite existing profile fields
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

          return NextResponse.redirect(
            `${origin}/complete-profile?next=${encodeURIComponent(next)}`
          );
        }

        if (!profile.profile_completed || !profile.phone) {
          return NextResponse.redirect(
            `${origin}/complete-profile?next=${encodeURIComponent(next)}`
          );
        }
      }

      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=oauth_callback_failed`);
}
