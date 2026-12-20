import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { organizationRegistrationSchema } from '@/lib/validation/schemas';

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
      .select('role, account_status, profile_completed, phone')
      .eq('id', user.id)
      .maybeSingle();

    if (!profile || profile.account_status !== 'active') {
      return NextResponse.json({ error: 'Active account required to register an organization' }, { status: 403 });
    }
    if (!profile.profile_completed || !profile.phone) {
      return NextResponse.json(
        { error: 'Please complete your individual profile before registering an organization.' },
        { status: 400 }
      );
    }

    const body = await request.json();
    const parsed = organizationRegistrationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid organization fields' },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const validDocPaths = d.verification_document_paths.every(
      (p) => p.startsWith(`${user.id}/`) && !p.includes('..')
    );
    if (!validDocPaths) {
      return NextResponse.json(
        { error: 'Invalid verification document reference.' },
        { status: 400 }
      );
    }

    const { data: existing } = await supabase
      .from('organizations')
      .select('id')
      .eq('owner_user_id', user.id)
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        { error: 'An organization profile is already registered for this account.' },
        { status: 409 }
      );
    }

    const { data: org, error } = await supabase
      .from('organizations')
      .insert({
        owner_user_id: user.id,
        name: d.name,
        organization_type: d.organization_type,
        official_email: d.official_email,
        official_phone: d.official_phone,
        authorized_rep_name: d.authorized_rep_name,
        state: d.state,
        district: d.district,
        city: d.city,
        address: d.address,
        landmark: d.landmark || null,
        postal_code: d.postal_code || null,
        website: d.website || null,
        registration_number: d.registration_number,
        license_number: d.license_number || null,
        verification_document_paths: d.verification_document_paths,
        verification_status: 'pending',
        accepting_voluntary_donors: false,
      })
      .select('id')
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    // Create default donation_centers row & switch individual profile role to organization (never demote super_admin)
    const { error: centerErr } = await supabase.from('donation_centers').insert({
      organization_id: org.id,
      facility_address: d.address,
    });
    if (centerErr) {
      return NextResponse.json({ error: centerErr.message }, { status: 500 });
    }

    if (profile.role === 'individual') {
      const { error: roleErr } = await supabase
        .from('profiles')
        .update({ role: 'organization' })
        .eq('id', user.id);
      if (roleErr) {
        return NextResponse.json({ error: roleErr.message }, { status: 500 });
      }
    }

    return NextResponse.json({ id: org.id }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Failed to register organization' }, { status: 500 });
  }
}
