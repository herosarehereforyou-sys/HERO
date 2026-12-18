import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { contactRevealSchema } from '@/lib/validation/schemas';
import { checkRateLimit } from '@/lib/utils/rate-limit';

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const rate = checkRateLimit(`contact:${user.id}`, 20, 60 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many contact requests. Please wait before trying again.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = contactRevealSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid request payload' },
        { status: 400 }
      );
    }

    const { data, error } = await supabase.rpc('reveal_authorized_contact', {
      p_context_type: parsed.data.context_type,
      p_context_id: parsed.data.context_id,
      p_channel: parsed.data.channel,
    });

    if (error || !data || data.length === 0) {
      return NextResponse.json(
        { error: error?.message ?? 'Contact details are not authorized for this record.' },
        { status: 403 }
      );
    }

    return NextResponse.json({
      phone: data[0].phone,
      display_name: data[0].display_name,
    });
  } catch {
    return NextResponse.json({ error: 'Unexpected error revealing contact' }, { status: 500 });
  }
}
