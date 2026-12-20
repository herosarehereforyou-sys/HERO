import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { userReportSchema } from '@/lib/validation/schemas';
import { checkRateLimit } from '@/lib/utils/rate-limit';

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Please sign in to submit a report' }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('account_status')
      .eq('id', user.id)
      .maybeSingle();

    if (!profile || profile.account_status !== 'active') {
      return NextResponse.json(
        { error: 'An active HERO account is required to submit a report.' },
        { status: 403 }
      );
    }

    const { data: dbAllowed, error: rateErr } = await supabase.rpc('consume_rate_limit', {
      p_key: `report:${user.id}`,
      p_limit: 10,
      p_window_seconds: 3600,
    });
    if (rateErr) {
      const rate = checkRateLimit(`report:${user.id}`, 10, 60 * 60 * 1000);
      if (!rate.allowed) {
        return NextResponse.json({ error: 'Too many reports submitted recently' }, { status: 429 });
      }
    } else if (dbAllowed === false) {
      return NextResponse.json({ error: 'Too many reports submitted recently' }, { status: 429 });
    }

    const body = await request.json();
    const parsed = userReportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid report fields' },
        { status: 400 }
      );
    }

    const { error } = await supabase.from('user_reports').insert({
      reporter_user_id: user.id,
      target_type: parsed.data.target_type,
      target_id: parsed.data.target_id,
      reason: parsed.data.reason,
      details: parsed.data.details || null,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Failed to submit report' }, { status: 500 });
  }
}
