import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { checkRateLimit } from '@/lib/utils/rate-limit';

const lookupQuerySchema = z.object({
  organization_id: z.string().uuid('Invalid organization ID'),
  q: z
    .string()
    .trim()
    .min(3, 'Enter an exact donor email, 10-digit mobile number, or User UUID')
    .max(160),
});

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('account_status')
      .eq('id', user.id)
      .maybeSingle();

    if (!profile || profile.account_status !== 'active') {
      return NextResponse.json(
        { error: 'An active HERO account is required to look up donors.' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const parsed = lookupQuerySchema.safeParse({
      organization_id: searchParams.get('organization_id') ?? '',
      q: searchParams.get('q') ?? '',
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid lookup parameters' },
        { status: 400 }
      );
    }

    const { data: dbAllowed, error: rateErr } = await supabase.rpc('consume_rate_limit', {
      p_key: `org-donor-lookup:${user.id}`,
      p_limit: 30,
      p_window_seconds: 3600,
    });
    if (rateErr) {
      const rate = checkRateLimit(`org-donor-lookup:${user.id}`, 30, 60 * 60 * 1000);
      if (!rate.allowed) {
        return NextResponse.json(
          { error: 'Too many donor lookup requests. Please try again later.' },
          { status: 429 }
        );
      }
    } else if (dbAllowed === false) {
      return NextResponse.json(
        { error: 'Too many donor lookup requests. Please try again later.' },
        { status: 429 }
      );
    }

    const { data, error } = await supabase.rpc('lookup_donor_for_verified_org', {
      p_organization_id: parsed.data.organization_id,
      p_query: parsed.data.q,
    });

    if (error) {
      const msg = error.message ?? 'Could not search registered donors';
      const status = msg.toLowerCase().includes('approved') ? 403 : 400;
      return NextResponse.json({ error: msg }, { status });
    }

    return NextResponse.json({ donors: data ?? [] });
  } catch {
    return NextResponse.json({ error: 'Failed to search registered donors' }, { status: 500 });
  }
}
