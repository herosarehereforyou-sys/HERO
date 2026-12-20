import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { donationConfirmationSchema, todayIstDateString } from '@/lib/validation/schemas';

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const body = await request.json();
    const parsed = donationConfirmationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid confirmation data' },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const { data, error } = await supabase.rpc('record_donation_event', {
      p_action: d.action,
      p_donation_id: d.donation_id ?? null,
      p_request_id: d.request_id ?? null,
      p_donor_user_id: d.donor_user_id ?? null,
      p_organization_id: d.organization_id ?? null,
      p_camp_id: d.camp_id ?? null,
      p_units: d.units ?? 1,
      p_donation_date: d.donation_date ?? todayIstDateString(),
      p_thank_you_message: d.thank_you_message ?? null,
      p_notes: d.notes ?? null,
      p_resolved_status: d.resolved_status ?? null,
      p_blood_group: d.blood_group ?? null,
      p_appointment_id: d.appointment_id ?? null,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ donation_id: data });
  } catch {
    return NextResponse.json({ error: 'Failed to record donation confirmation' }, { status: 500 });
  }
}
