import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { requestResponseSchema } from '@/lib/validation/schemas';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: requestId } = await context.params;
    if (!z.string().uuid().safeParse(requestId).success) {
      return NextResponse.json({ error: 'Invalid blood request ID' }, { status: 400 });
    }
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Please sign in to express interest' }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('account_status')
      .eq('id', user.id)
      .maybeSingle();

    if (!profile || profile.account_status !== 'active') {
      return NextResponse.json(
        { error: 'An active HERO account is required to respond to blood requests.' },
        { status: 403 }
      );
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
      const { data: updatedResp, error } = await supabase
        .from('request_responses')
        .update({
          status: 'interested',
          message: parsed.data.message || null,
          share_contact_consent: parsed.data.share_contact_consent,
        })
        .eq('id', existing.id)
        .select('id')
        .maybeSingle();
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      if (!updatedResp) {
        return NextResponse.json(
          { error: 'Could not re-submit response (request may be closed or account suspended).' },
          { status: 403 }
        );
      }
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
