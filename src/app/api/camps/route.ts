import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { donationCampSchema } from '@/lib/validation/schemas';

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
      return NextResponse.json({ error: 'Active account required to publish camps' }, { status: 403 });
    }

    const { data: org } = await supabase
      .from('organizations')
      .select('id, verification_status')
      .eq('owner_user_id', user.id)
      .maybeSingle();

    if (!org || org.verification_status !== 'approved') {
      return NextResponse.json(
        { error: 'Only approved organizations can publish blood donation camps.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = donationCampSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid camp details' },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const { data: camp, error } = await supabase
      .from('donation_camps')
      .insert({
        organization_id: org.id,
        event_name: d.event_name,
        event_date: d.event_date,
        start_time: d.start_time,
        end_time: d.end_time,
        venue: d.venue,
        state: d.state,
        district: d.district,
        city: d.city,
        address: d.address,
        landmark: d.landmark || null,
        postal_code: d.postal_code || null,
        description: d.description,
        registration_requirements: d.registration_requirements || null,
        contact_info: d.contact_info,
        max_slots: d.max_slots ?? null,
        registration_deadline: d.registration_deadline
          ? new Date(d.registration_deadline).toISOString()
          : null,
      })
      .select('id')
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ id: camp.id }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Failed to publish camp' }, { status: 500 });
  }
}
