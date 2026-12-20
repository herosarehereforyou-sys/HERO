import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

const campIdSchema = z.string().uuid('Invalid camp identifier');
const campRegistrationBodySchema = z.object({
  action: z.enum(['register', 'cancel']).default('register'),
  notes: z.string().trim().max(500, 'Notes must be 500 characters or fewer').optional().nullable(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: campId } = await context.params;
    const parsedId = campIdSchema.safeParse(campId);
    if (!parsedId.success) {
      return NextResponse.json({ error: 'Invalid camp identifier' }, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Please sign in to register for this camp' }, { status: 401 });
    }

    const rawBody = await request.json().catch(() => ({}));
    const parsedBody = campRegistrationBodySchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return NextResponse.json(
        { error: parsedBody.error.issues[0]?.message ?? 'Invalid registration payload' },
        { status: 400 }
      );
    }

    const { action, notes } = parsedBody.data;

    const { data, error } = await supabase.rpc('register_for_camp_atomic', {
      p_camp_id: parsedId.data,
      p_action: action,
      p_notes: notes && notes.length > 0 ? notes : null,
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
