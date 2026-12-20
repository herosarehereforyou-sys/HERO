import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient, createServiceRoleClient } from '@/lib/supabase/server';
import type { Database } from '@/types/database';

const adminActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('verify_organization'),
    organization_id: z.string().uuid(),
    status: z.enum(['approved', 'rejected', 'suspended', 'pending']),
    notes: z.string().max(500).optional().nullable(),
  }),
  z.object({
    action: z.literal('toggle_user_status'),
    user_id: z.string().uuid(),
    account_status: z.enum(['active', 'suspended']),
  }),
  z.object({
    action: z.literal('update_request_status'),
    request_id: z.string().uuid(),
    status: z.enum(['active', 'partially_fulfilled', 'fulfilled', 'cancelled', 'expired']),
  }),
  z.object({
    action: z.literal('update_camp_status'),
    camp_id: z.string().uuid(),
    status: z.enum(['upcoming', 'ongoing', 'completed', 'cancelled']),
  }),
  z.object({
    action: z.literal('resolve_report'),
    report_id: z.string().uuid(),
    status: z.enum(['open', 'under_review', 'resolved', 'dismissed']),
    admin_notes: z.string().max(500).optional().nullable(),
  }),
  z.object({
    action: z.literal('add_location'),
    state: z.string().trim().min(2).max(80),
    district: z.string().trim().min(2).max(80),
    city: z.string().trim().min(2).max(80),
  }),
  z.object({
    action: z.literal('toggle_location'),
    location_id: z.string().uuid(),
    is_active: z.boolean(),
  }),
]);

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
      .select('role, account_status')
      .eq('id', user.id)
      .maybeSingle();

    if (!profile || profile.role !== 'super_admin' || profile.account_status !== 'active') {
      return NextResponse.json({ error: 'Forbidden: Super Admin access required' }, { status: 403 });
    }

    const body = await request.json();
    const parsed = adminActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid admin action' },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const service = createServiceRoleClient();

    if (d.action === 'verify_organization') {
      const updatePayload: Database['public']['Tables']['organizations']['Update'] = {
        verification_status: d.status,
        verification_notes: d.notes || null,
        verified_by: user.id,
        verified_at: new Date().toISOString(),
      };
      if (d.status !== 'approved') {
        updatePayload.accepting_voluntary_donors = false;
      }

      const { data: org, error } = await supabase
        .from('organizations')
        .update(updatePayload)
        .eq('id', d.organization_id)
        .select('owner_user_id, name')
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 400 });

      await supabase.from('admin_audit_logs').insert({
        admin_user_id: user.id,
        action: `organization_${d.status}`,
        target_type: 'organization',
        target_id: d.organization_id,
        details: { notes: d.notes || null },
      });

      const notifyClient = service ?? supabase;
      if (org) {
        await notifyClient.from('notifications').insert({
          user_id: org.owner_user_id,
          type: 'organization_verification_update',
          title: `Organization status updated: ${d.status}`,
          body:
            d.status === 'approved'
              ? `${org.name} has been approved. You can now enable voluntary donor acceptance, publish requirements, and host donation camps.`
              : `${org.name} verification status is now ${d.status}. ${d.notes ?? ''}`,
          link_url: '/organization',
        });
      }

      return NextResponse.json({ ok: true });
    }

    if (d.action === 'toggle_user_status') {
      if (d.user_id === user.id) {
        return NextResponse.json({ error: 'Cannot suspend your own admin account' }, { status: 400 });
      }
      const { error } = await supabase
        .from('profiles')
        .update({ account_status: d.account_status })
        .eq('id', d.user_id);

      if (error) return NextResponse.json({ error: error.message }, { status: 400 });

      if (d.account_status === 'suspended') {
        await Promise.all([
          supabase
            .from('donor_profiles')
            .update({ availability: 'hidden', public_listing_consent: false })
            .eq('user_id', d.user_id),
          supabase
            .from('organizations')
            .update({ accepting_voluntary_donors: false, donation_status: 'closed' })
            .eq('owner_user_id', d.user_id),
        ]);
      }

      await supabase.from('admin_audit_logs').insert({
        admin_user_id: user.id,
        action: `user_${d.account_status}`,
        target_type: 'user',
        target_id: d.user_id,
        details: {},
      });
      return NextResponse.json({ ok: true });
    }

    if (d.action === 'update_request_status') {
      const { error } = await supabase
        .from('blood_requests')
        .update({ status: d.status })
        .eq('id', d.request_id);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });

      await supabase.from('admin_audit_logs').insert({
        admin_user_id: user.id,
        action: 'update_blood_request_status',
        target_type: 'blood_request',
        target_id: d.request_id,
        details: { status: d.status },
      });
      return NextResponse.json({ ok: true });
    }

    if (d.action === 'update_camp_status') {
      const { error } = await supabase
        .from('donation_camps')
        .update({ status: d.status })
        .eq('id', d.camp_id);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });

      await supabase.from('admin_audit_logs').insert({
        admin_user_id: user.id,
        action: 'update_camp_status',
        target_type: 'donation_camp',
        target_id: d.camp_id,
        details: { status: d.status },
      });
      return NextResponse.json({ ok: true });
    }

    if (d.action === 'resolve_report') {
      const { error } = await supabase
        .from('user_reports')
        .update({
          status: d.status,
          admin_notes: d.admin_notes || null,
          resolved_by: user.id,
          resolved_at: new Date().toISOString(),
        })
        .eq('id', d.report_id);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });

      await supabase.from('admin_audit_logs').insert({
        admin_user_id: user.id,
        action: 'resolve_user_report',
        target_type: 'user_report',
        target_id: d.report_id,
        details: { status: d.status },
      });
      return NextResponse.json({ ok: true });
    }

    if (d.action === 'add_location') {
      const { data: loc, error } = await supabase
        .from('locations')
        .insert({ state: d.state, district: d.district, city: d.city, is_active: true })
        .select('id')
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });

      await supabase.from('admin_audit_logs').insert({
        admin_user_id: user.id,
        action: 'add_location',
        target_type: 'location',
        target_id: loc.id,
        details: { state: d.state, district: d.district, city: d.city },
      });
      return NextResponse.json({ ok: true, id: loc.id });
    }

    if (d.action === 'toggle_location') {
      const { error } = await supabase
        .from('locations')
        .update({ is_active: d.is_active })
        .eq('id', d.location_id);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });

      await supabase.from('admin_audit_logs').insert({
        admin_user_id: user.id,
        action: 'toggle_location',
        target_type: 'location',
        target_id: d.location_id,
        details: { is_active: d.is_active },
      });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
  } catch {
    return NextResponse.json({ error: 'Admin action failed' }, { status: 500 });
  }
}
