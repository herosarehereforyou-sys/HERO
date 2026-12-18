import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { requestResponseSchema } from '@/lib/validation/schemas';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: requestId } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Please sign in to express interest' }, { status: 401 });
    }

    const body = await request.json();
    const parsed = requestResponseSchema.safeParse({ ...body, request_id: requestId });
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid response payload' },
        { status: 400 }
      );
    }

    const { data: existing } = await supabase
      .from('request_responses')
      .select('id, status')
      .eq('request_id', requestId)
      .eq('donor_user_id', user.id)
      .maybeSingle();

    if (existing && existing.status !== 'withdrawn') {
      return NextResponse.json(
        { error: 'You have already expressed interest in this request.' },
        { status: 409 }
      );
    }

    if (existing && existing.status === 'withdrawn') {
      const { error } = await supabase
        .from('request_responses')
        .update({
          status: 'interested',
          message: parsed.data.message || null,
          share_contact_consent: parsed.data.share_contact_consent,
        })
        .eq('id', existing.id);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    } else {
      const { error } = await supabase.from('request_responses').insert({
        request_id: requestId,
        donor_user_id: user.id,
        message: parsed.data.message || null,
        share_contact_consent: parsed.data.share_contact_consent,
      });
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Failed to submit response' }, { status: 500 });
  }
}
