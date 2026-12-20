import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { orgAppointmentSchema } from '@/lib/validation/schemas';
import { checkRateLimit } from '@/lib/utils/rate-limit';

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Please sign in to book or express donation interest' }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('account_status')
      .eq('id', user.id)
      .maybeSingle();

    if (!profile || profile.account_status !== 'active') {
      return NextResponse.json(
        { error: 'An active HERO account is required to book a facility visit.' },
        { status: 403 }
      );
    }

    const { data: dbAllowed, error: rateErr } = await supabase.rpc('consume_rate_limit', {
      p_key: `org-appt:${user.id}`,
      p_limit: 10,
      p_window_seconds: 3600,
    });
    if (rateErr) {
      const rate = checkRateLimit(`org-appt:${user.id}`, 10, 60 * 60 * 1000);
      if (!rate.allowed) {
        return NextResponse.json(
          { error: 'Rate limit exceeded for facility visit requests.' },
          { status: 429 }
        );
      }
    } else if (dbAllowed === false) {
      return NextResponse.json(
        { error: 'Rate limit exceeded for facility visit requests.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = orgAppointmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid appointment data' },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const { data: orgPublic } = await supabase.rpc('get_public_organization', {
      p_org_id: d.organization_id,
    });
    const org = orgPublic?.[0];
    if (!org || !org.accepting_voluntary_donors) {
      return NextResponse.json(
        { error: 'This organization is not currently accepting voluntary donor visits.' },
        { status: 400 }
      );
    }

    if (d.visit_type === 'walk_in' && !org.walk_in_allowed) {
      return NextResponse.json(
        { error: 'Walk-in visits are not enabled for this facility. Please choose appointment.' },
        { status: 400 }
      );
    }

    const { data: existing } = await supabase
      .from('organization_appointments')
      .select('id')
      .eq('organization_id', d.organization_id)
      .eq('donor_user_id', user.id)
      .eq('preferred_date', d.preferred_date)
      .in('status', ['pending', 'confirmed'])
      .limit(1);

    if (existing && existing.length > 0) {
      return NextResponse.json(
        { error: 'You already have an active visit request at this facility for that date.' },
        { status: 409 }
      );
    }

    const { error } = await supabase.from('organization_appointments').insert({
      organization_id: d.organization_id,
      donor_user_id: user.id,
      preferred_date: d.preferred_date,
      preferred_slot: d.preferred_slot || null,
      visit_type: d.visit_type,
      notes: d.notes || null,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Failed to submit donation appointment' }, { status: 500 });
  }
}
