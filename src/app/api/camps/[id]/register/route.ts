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
    const action = body.action === 'cancel' ? 'cancel' : 'register';

    const { data, error } = await supabase.rpc('register_for_camp_atomic', {
      p_camp_id: campId,
      p_action: action,
      p_notes: body.notes ?? null,
    });

    if (error) {
      const msg = error.message ?? 'Could not process camp registration';
      const status = msg.toLowerCase().includes('already') || msg.toLowerCase().includes('full') ? 409 : 400;
      return NextResponse.json({ error: msg }, { status });
    }

    return NextResponse.json({ status: data ?? action });
  } catch {
    return NextResponse.json({ error: 'Failed to process camp registration' }, { status: 500 });
  }
}
