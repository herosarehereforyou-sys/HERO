import { NextResponse } from 'next/server';
import { createClient, createServiceRoleClient } from '@/lib/supabase/server';

export async function POST() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    // Hide donor listing and cancel active requests first
    await supabase
      .from('donor_profiles')
      .update({ availability: 'hidden', public_listing_consent: false, contact_sharing_consent: false })
      .eq('user_id', user.id);

    await supabase
      .from('blood_requests')
      .update({ status: 'cancelled' })
      .eq('requester_id', user.id)
      .in('status', ['active', 'partially_fulfilled']);

    const serviceClient = createServiceRoleClient();
    if (serviceClient) {
      const { error } = await serviceClient.auth.admin.deleteUser(user.id);
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      await supabase.auth.signOut();
      return NextResponse.json({ deleted: true, mode: 'permanent' });
    }

    // If SUPABASE_SERVICE_ROLE_KEY is not configured in this environment, deactivate & sign out safely
    await supabase.auth.signOut();
    return NextResponse.json({
      deleted: true,
      mode: 'deactivated',
      message:
        'Your public donor profile has been hidden, active requests cancelled, and you have been signed out. Configure SUPABASE_SERVICE_ROLE_KEY on the server to enable permanent Auth record deletion.',
    });
  } catch {
    return NextResponse.json({ error: 'Failed to process account deletion' }, { status: 500 });
  }
}
