import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { voluntaryDonationSettingsSchema } from '@/lib/validation/schemas';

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
      return NextResponse.json({ error: 'Active account required' }, { status: 403 });
    }

    const { data: org } = await supabase
      .from('organizations')
      .select('id, verification_status')
      .eq('owner_user_id', user.id)
      .maybeSingle();

    if (!org) {
      return NextResponse.json({ error: 'Organization record not found' }, { status: 404 });
    }

    const body = await request.json();
    const parsed = voluntaryDonationSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid settings' },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (d.accepting_voluntary_donors && org.verification_status !== 'approved') {
      return NextResponse.json(
        { error: 'Only admin-approved organizations can enable public voluntary donor acceptance.' },
        { status: 403 }
      );
    }

    const { error: orgErr } = await supabase
      .from('organizations')
      .update({
        accepting_voluntary_donors: d.accepting_voluntary_donors,
        donation_status: d.donation_status,
      })
      .eq('id', org.id);

    if (orgErr) {
      return NextResponse.json({ error: orgErr.message }, { status: 400 });
    }

    const { error: centerErr } = await supabase
      .from('donation_centers')
      .upsert(
        {
          organization_id: org.id,
          walk_in_allowed: d.walk_in_allowed,
          appointment_required: d.appointment_required,
          available_days: d.available_days,
          opening_hours: d.opening_hours || null,
          contact_instructions: d.contact_instructions || null,
          facility_address: d.facility_address || null,
          donation_instructions: d.donation_instructions || null,
          phone_public_authorized: d.phone_public_authorized,
        },
        { onConflict: 'organization_id' }
      );

    if (centerErr) {
      return NextResponse.json({ error: centerErr.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Failed to update voluntary donor settings' }, { status: 500 });
  }
}
