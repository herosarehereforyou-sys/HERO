import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { bloodRequestUpdateSchema } from '@/lib/validation/schemas';

export async function PATCH(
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
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const body = await request.json();
    const parsed = bloodRequestUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid blood request update' },
        { status: 400 }
      );
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('account_status')
      .eq('id', user.id)
      .maybeSingle();

    if (!profile || profile.account_status !== 'active') {
      return NextResponse.json(
        { error: 'An active HERO account is required to update blood requests.' },
        { status: 403 }
      );
    }

    const { data: existing } = await supabase
      .from('blood_requests')
      .select('id, requester_id, units_fulfilled, status')
      .eq('id', requestId)
      .maybeSingle();

    if (!existing || existing.requester_id !== user.id) {
      return NextResponse.json({ error: 'Blood request not found' }, { status: 404 });
    }

    if (!['active', 'partially_fulfilled'].includes(existing.status)) {
      return NextResponse.json(
        { error: 'Only active or partially fulfilled requests can be edited.' },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (d.units_required < existing.units_fulfilled) {
      return NextResponse.json(
        { error: `Units required cannot be less than already fulfilled units (${existing.units_fulfilled}).` },
        { status: 400 }
      );
    }

    const nextStatus =
      d.units_required === existing.units_fulfilled
        ? 'fulfilled'
        : existing.units_fulfilled > 0
          ? 'partially_fulfilled'
          : 'active';

    const { data: updated, error } = await supabase
      .from('blood_requests')
      .update({
        units_required: d.units_required,
        hospital_name: d.hospital_name,
        hospital_address: d.hospital_address,
        landmark: d.landmark || null,
        postal_code: d.postal_code || null,
        district: d.district,
        city: d.city,
        required_by: new Date(d.required_by).toISOString(),
        urgency: d.urgency,
        contact_number: d.contact_number,
        additional_info: d.additional_info || null,
        status: nextStatus,
      })
      .eq('id', requestId)
      .eq('requester_id', user.id)
      .select('id')
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    if (!updated) {
      return NextResponse.json(
        { error: 'Blood request update could not be applied.' },
        { status: 403 }
      );
    }

    return NextResponse.json({ ok: true, status: nextStatus });
  } catch {
    return NextResponse.json({ error: 'Failed to update blood request' }, { status: 500 });
  }
}
