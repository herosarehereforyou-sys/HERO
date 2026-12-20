import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { bloodRequestSchema } from '@/lib/validation/schemas';
import { checkRateLimit } from '@/lib/utils/rate-limit';
import type { BloodGroup } from '@/types/database';

export async function POST(request: Request) {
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
      return NextResponse.json({ error: 'Active account required to create blood requests' }, { status: 403 });
    }

    const { data: dbAllowed, error: rateErr } = await supabase.rpc('consume_rate_limit', {
      p_key: `blood-req:${user.id}`,
      p_limit: 8,
      p_window_seconds: 3600,
    });
    if (rateErr) {
      const rate = checkRateLimit(`blood-req:${user.id}`, 8, 60 * 60 * 1000);
      if (!rate.allowed) {
        return NextResponse.json({ error: 'Rate limit exceeded for creating blood requests' }, { status: 429 });
      }
    } else if (dbAllowed === false) {
      return NextResponse.json({ error: 'Rate limit exceeded for creating blood requests' }, { status: 429 });
    }

    const body = await request.json();
    const parsed = bloodRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid blood request data' },
        { status: 400 }
      );
    }

    const d = parsed.data;
    // Duplicate active request guard
    const { data: existing } = await supabase
      .from('blood_requests')
      .select('id')
      .eq('requester_id', user.id)
      .eq('blood_group', d.blood_group as BloodGroup)
      .eq('hospital_name', d.hospital_name)
      .in('status', ['active', 'partially_fulfilled'])
      .limit(1);

    if (existing && existing.length > 0) {
      return NextResponse.json(
        { error: 'You already have an active request for this blood group at this hospital.' },
        { status: 409 }
      );
    }

    const { data: inserted, error } = await supabase
      .from('blood_requests')
      .insert({
        requester_id: user.id,
        blood_group: d.blood_group as BloodGroup,
        units_required: d.units_required,
        patient_reference: d.patient_reference || null,
        relationship_to_patient: d.relationship_to_patient,
        hospital_name: d.hospital_name,
        hospital_address: d.hospital_address,
        landmark: d.landmark || null,
        postal_code: d.postal_code || null,
        state: d.state,
        district: d.district,
        city: d.city,
        required_by: new Date(d.required_by).toISOString(),
        urgency: d.urgency,
        contact_number: d.contact_number,
        additional_info: d.additional_info || null,
      })
      .select('id')
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ id: inserted.id }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Failed to create blood request' }, { status: 500 });
  }
}
