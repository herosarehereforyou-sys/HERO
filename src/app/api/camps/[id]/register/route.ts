import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: campId } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Please sign in to register for this camp' }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      action?: 'register' | 'cancel';
      notes?: string;
    };
    const action = body.action ?? 'register';

    if (action === 'cancel') {
      const { error } = await supabase
        .from('camp_registrations')
        .update({ status: 'cancelled' })
        .eq('camp_id', campId)
        .eq('user_id', user.id);

      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ status: 'cancelled' });
    }

    // Check camp slots if configured
    const { data: camp } = await supabase
      .from('donation_camps')
      .select('id, max_slots, event_name, status')
      .eq('id', campId)
      .maybeSingle();

    if (!camp || !['upcoming', 'ongoing'].includes(camp.status)) {
      return NextResponse.json({ error: 'This camp is not open for registration.' }, { status: 400 });
    }

    if (camp.max_slots !== null) {
      const { count } = await supabase
        .from('camp_registrations')
        .select('id', { count: 'exact', head: true })
        .eq('camp_id', campId)
        .neq('status', 'cancelled');

      if ((count ?? 0) >= camp.max_slots) {
        return NextResponse.json({ error: 'All configured registration slots are full.' }, { status: 409 });
      }
    }

    const { data: existing } = await supabase
      .from('camp_registrations')
      .select('id, status')
      .eq('camp_id', campId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (existing && existing.status !== 'cancelled') {
      return NextResponse.json({ error: 'You are already registered for this camp.' }, { status: 409 });
    }

    if (existing && existing.status === 'cancelled') {
      const { error } = await supabase
        .from('camp_registrations')
        .update({ status: 'registered', notes: body.notes || null })
        .eq('id', existing.id);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    } else {
      const { error } = await supabase.from('camp_registrations').insert({
        camp_id: campId,
        user_id: user.id,
        notes: body.notes || null,
      });
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ status: 'registered' });
  } catch {
    return NextResponse.json({ error: 'Failed to process camp registration' }, { status: 500 });
  }
}
