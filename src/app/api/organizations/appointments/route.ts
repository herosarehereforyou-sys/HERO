import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { orgAppointmentSchema } from '@/lib/validation/schemas';

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Please sign in to book or express donation interest' }, { status: 401 });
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
