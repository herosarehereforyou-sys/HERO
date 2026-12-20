import test from 'node:test';
import assert from 'node:assert/strict';
import {
  registerIndividualSchema,
  completeProfileSchema,
  donorProfileSchema,
  bloodRequestSchema,
  bloodRequestUpdateSchema,
  organizationRegistrationSchema,
  organizationProfileUpdateSchema,
  voluntaryDonationSettingsSchema,
  orgBloodRequirementSchema,
  orgAppointmentSchema,
  donationConfirmationSchema,
  contactRevealSchema,
  donationCampSchema,
  todayIstDateString,
} from '../src/lib/validation/schemas.ts';
import { getOptionalSupabasePublicConfig } from '../src/lib/supabase/env.ts';
import { checkRateLimit } from '../src/lib/utils/rate-limit.ts';
import {
  buildContextualWhatsappUrl,
  formatDate,
  formatDateTime,
  formatIndiaPhoneForWhatsapp,
  formatIndiaTelHref,
  futureIsoDate,
  futureIsoDateTime,
  localDateTimeToIso,
  sanitizeHttpUrl,
  sanitizeNextPath,
  toLocalDateTimeInput,
} from '../src/lib/utils/cn.ts';
import { MEGHALAYA_LOCATIONS_FALLBACK } from '../src/types/domain.ts';

test('Meghalaya fallback seed covers all 12 official districts', () => {
  const districts = new Set(MEGHALAYA_LOCATIONS_FALLBACK.map((l) => l.district));
  assert.equal(districts.size, 12);
  assert.ok(districts.has('East Khasi Hills'));
  assert.ok(districts.has('Eastern West Khasi Hills'));
  assert.ok(districts.has('South West Garo Hills'));
});

test('registerIndividualSchema enforces 18+ age, Meghalaya state, and terms acceptance', () => {
  const valid = registerIndividualSchema.safeParse({
    full_name: 'Amit Sharma',
    display_name: 'Amit S.',
    email: 'amit@example.com',
    password: 'Password123!',
    phone: '+919876543210',
    date_of_birth: '1998-05-10',
    state: 'Meghalaya',
    district: 'East Khasi Hills',
    city: 'Shillong',
    locality: 'Laitumkhrah',
    accept_terms: true,
  });
  assert.equal(valid.success, true);

  const outsideMeghalaya = registerIndividualSchema.safeParse({
    full_name: 'Amit Sharma',
    display_name: 'Amit S.',
    email: 'amit@example.com',
    password: 'Password123!',
    phone: '9876543210',
    date_of_birth: '1998-05-10',
    state: 'Assam',
    district: 'Kamrup',
    city: 'Guwahati',
    accept_terms: true,
  });
  assert.equal(outsideMeghalaya.success, false);

  const underage = registerIndividualSchema.safeParse({
    full_name: 'Minor User',
    display_name: 'Minor',
    email: 'minor@example.com',
    password: 'Password123!',
    phone: '9876543210',
    date_of_birth: '2015-01-01',
    state: 'Meghalaya',
    district: 'East Khasi Hills',
    city: 'Shillong',
    accept_terms: true,
  });
  assert.equal(underage.success, false);
});

test('donorProfileSchema validates blood groups, Meghalaya state, and consent flags', () => {
  const invalidBg = donorProfileSchema.safeParse({
    display_name: 'Donor',
    blood_group: 'X+',
    state: 'Meghalaya',
    district: 'East Khasi Hills',
    city: 'Shillong',
    availability: 'available',
    public_listing_consent: true,
    contact_sharing_consent: false,
    show_contribution_count: true,
    show_donation_history: true,
  });
  assert.equal(invalidBg.success, false);
});

test('bloodRequestSchema enforces unit bounds, Meghalaya state, and accepts landmark/postal_code', () => {
  const valid = bloodRequestSchema.safeParse({
    blood_group: 'O+',
    units_required: 3,
    relationship_to_patient: 'family',
    hospital_name: 'NEIGRIHMS',
    hospital_address: 'Mawdiangdiang, Shillong',
    landmark: 'Near Mawdiangdiang Gate',
    postal_code: '793018',
    state: 'Meghalaya',
    district: 'East Khasi Hills',
    city: 'Shillong',
    required_by: futureIsoDateTime(24),
    urgency: 'urgent',
    contact_number: '9876543210',
  });
  assert.equal(valid.success, true);

  const invalidDate = bloodRequestSchema.safeParse({
    blood_group: 'O+',
    units_required: 2,
    relationship_to_patient: 'family',
    hospital_name: 'NEIGRIHMS',
    hospital_address: 'Mawdiangdiang, Shillong',
    state: 'Meghalaya',
    district: 'East Khasi Hills',
    city: 'Shillong',
    required_by: 'not-a-valid-date',
    urgency: 'urgent',
    contact_number: '9876543210',
  });
  assert.equal(invalidDate.success, false);

  const tooManyUnits = bloodRequestSchema.safeParse({
    blood_group: 'O+',
    units_required: 50,
    relationship_to_patient: 'family',
    hospital_name: 'NEIGRIHMS',
    hospital_address: 'Mawdiangdiang, Shillong',
    state: 'Meghalaya',
    district: 'East Khasi Hills',
    city: 'Shillong',
    required_by: futureIsoDateTime(24),
    urgency: 'urgent',
    contact_number: '9876543210',
  });
  assert.equal(tooManyUnits.success, false);
});

test('organizationRegistrationSchema & donationCampSchema validate inputs without maps fields', () => {
  const orgValid = organizationRegistrationSchema.safeParse({
    name: 'Shillong Civil Hospital Blood Bank',
    organization_type: 'licensed_blood_bank',
    official_email: 'bloodbank@example.org',
    official_phone: '03642224100',
    authorized_rep_name: 'Dr. R. Lyngdoh',
    state: 'Meghalaya',
    district: 'East Khasi Hills',
    city: 'Shillong',
    address: 'Red Cross Road, Shillong',
    landmark: 'Near Police Bazar',
    postal_code: '793001',
    registration_number: 'REG-ML-2026-01',
    license_number: 'LIC-BB-009',
  });
  assert.equal(orgValid.success, true);

  const campValid = donationCampSchema.safeParse({
    event_name: 'Winter Community Blood Drive',
    event_date: futureIsoDate(7),
    start_time: '09:30',
    end_time: '15:30',
    venue: 'State Central Library Hall',
    state: 'Meghalaya',
    district: 'East Khasi Hills',
    city: 'Shillong',
    address: 'Igp, Shillong',
    landmark: 'Opposite Secretariat',
    postal_code: '793001',
    description: 'Voluntary blood donation camp organized by licensed blood bank.',
    contact_info: '0364-2224100',
    max_slots: '',
  });
  assert.equal(campValid.success, true);
  if (campValid.success) {
    assert.equal(campValid.data.max_slots, null);
  }
});

test('donationConfirmationSchema & contactRevealSchema validate payloads', () => {
  const conf = donationConfirmationSchema.safeParse({
    action: 'recipient_confirm',
    request_id: '550e8400-e29b-41d4-a716-446655440000',
    donor_user_id: '550e8400-e29b-41d4-a716-446655440001',
    units: 1,
    thank_you_message: "Thank you for being someone's HERO. Your contribution made a difference.",
  });
  assert.equal(conf.success, true);

  const reveal = contactRevealSchema.safeParse({
    context_type: 'donor_profile',
    context_id: '550e8400-e29b-41d4-a716-446655440000',
    channel: 'whatsapp',
  });
  assert.equal(reveal.success, true);
});

test('rate limiter enforces max calls within window', () => {
  const key = `test-key-${Date.now()}`;
  assert.equal(checkRateLimit(key, 2, 60000).allowed, true);
  assert.equal(checkRateLimit(key, 2, 60000).allowed, true);
  assert.equal(checkRateLimit(key, 2, 60000).allowed, false);
});

test('WhatsApp +91 formatting and contextual click-to-chat URLs work cleanly', () => {
  assert.equal(formatIndiaPhoneForWhatsapp('9876543210'), '919876543210');
  assert.equal(formatIndiaPhoneForWhatsapp('09876543210'), '919876543210');
  assert.equal(formatIndiaPhoneForWhatsapp('+91 98765-43210'), '919876543210');
  assert.equal(formatIndiaTelHref('9876543210'), 'tel:+919876543210');

  const reqUrl = buildContextualWhatsappUrl('9876543210', {
    kind: 'blood_request_to_coordinator',
    bloodGroup: 'O+',
    hospitalName: 'NEIGRIHMS',
    city: 'Shillong',
    district: 'East Khasi Hills',
  });
  assert.ok(reqUrl?.startsWith('https://wa.me/919876543210?text='));
  assert.ok(reqUrl?.includes(encodeURIComponent('NEIGRIHMS')));

  const orgUrl = buildContextualWhatsappUrl('+91 9876543210', {
    kind: 'organization_donation',
    organizationName: 'Civil Hospital Shillong',
    city: 'Shillong',
  });
  assert.ok(orgUrl?.startsWith('https://wa.me/919876543210?text='));
  assert.ok(orgUrl?.includes(encodeURIComponent('Civil Hospital Shillong')));
});

test('completeProfileSchema validates OAuth completion fields and account_intent', () => {
  const valid = completeProfileSchema.safeParse({
    full_name: 'Google User',
    display_name: 'Google User',
    phone: '9876543210',
    date_of_birth: '1997-08-15',
    account_intent: 'donor',
    blood_group: 'O+',
    state: 'Meghalaya',
    district: 'East Khasi Hills',
    city: 'Shillong',
    accept_terms: true,
  });
  assert.equal(valid.success, true);

  const invalidIntent = completeProfileSchema.safeParse({
    full_name: 'Google User',
    display_name: 'Google User',
    phone: '9876543210',
    date_of_birth: '1997-08-15',
    account_intent: 'super_admin',
    state: 'Meghalaya',
    district: 'East Khasi Hills',
    city: 'Shillong',
    accept_terms: true,
  });
  assert.equal(invalidIntent.success, false);
});

test('getOptionalSupabasePublicConfig supports publishable key and legacy anon fallback', () => {
  const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const prevPub = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const prevAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  assert.equal(getOptionalSupabasePublicConfig()?.key, 'sb_publishable_test');

  delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'legacy_anon_test';
  assert.equal(getOptionalSupabasePublicConfig()?.key, 'legacy_anon_test');

  if (prevUrl !== undefined) process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
  else delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (prevPub !== undefined) process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = prevPub;
  else delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (prevAnon !== undefined) process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = prevAnon;
  else delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
});

test('sanitizeNextPath blocks external/protocol-relative open redirects', () => {
  assert.equal(sanitizeNextPath('/dashboard'), '/dashboard');
  assert.equal(sanitizeNextPath('/organizations/123?tab=book'), '/organizations/123?tab=book');
  assert.equal(sanitizeNextPath('//evil.com'), '/dashboard');
  assert.equal(sanitizeNextPath('/\\evil.com'), '/dashboard');
  assert.equal(sanitizeNextPath('https://evil.com'), '/dashboard');
  assert.equal(sanitizeNextPath(undefined, '/organization'), '/organization');
});

test('security schemas validate bloodRequestUpdateSchema, camp time ordering, org appointment contact, and donation status allowlist', () => {
  const upd = bloodRequestUpdateSchema.safeParse({
    units_required: 2,
    hospital_name: 'NEIGRIHMS',
    hospital_address: 'Mawdiangdiang, Shillong',
    district: 'East Khasi Hills',
    city: 'Shillong',
    required_by: futureIsoDateTime(12),
    urgency: 'critical',
    contact_number: '9876543210',
  });
  assert.equal(upd.success, true);

  const badCampTime = donationCampSchema.safeParse({
    event_name: 'Camp Time Ordering Check',
    event_date: futureIsoDate(7),
    start_time: '16:00',
    end_time: '10:00',
    venue: 'Hall',
    state: 'Meghalaya',
    district: 'East Khasi Hills',
    city: 'Shillong',
    address: 'Shillong Main Road',
    description: 'Valid description for camp validation.',
    contact_info: '0364-2224100',
    max_slots: '',
  });
  assert.equal(badCampTime.success, false);

  const badResolvedStatus = donationConfirmationSchema.safeParse({
    action: 'admin_resolve',
    donation_id: '550e8400-e29b-41d4-a716-446655440000',
    resolved_status: 'invalid_status',
  });
  assert.equal(badResolvedStatus.success, false);

  const orgApptReveal = contactRevealSchema.safeParse({
    context_type: 'organization_appointment',
    context_id: '550e8400-e29b-41d4-a716-446655440000',
    channel: 'phone',
  });
  assert.equal(orgApptReveal.success, true);
});

test('sanitizeHttpUrl & organization schemas block javascript/data XSS URLs and validate dates', () => {
  assert.equal(sanitizeHttpUrl('https://hospital.example.org/blood-bank'), 'https://hospital.example.org/blood-bank');
  assert.equal(sanitizeHttpUrl('http://hospital.example.org'), 'http://hospital.example.org/');
  assert.equal(sanitizeHttpUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeHttpUrl('data:text/html,<script>alert(1)</script>'), null);

  const xssOrg = organizationProfileUpdateSchema.safeParse({
    name: 'Test Facility',
    official_email: 'org@example.org',
    official_phone: '9876543210',
    authorized_rep_name: 'Dr. R. Nongkynrih',
    state: 'Meghalaya',
    district: 'East Khasi Hills',
    city: 'Shillong',
    address: 'Police Bazar, Shillong',
    website: 'javascript:alert(document.domain)',
  });
  assert.equal(xssOrg.success, false);

  const pastReq = orgBloodRequirementSchema.safeParse({
    blood_group: 'O+',
    units_required: 2,
    facility_name: 'Civil Hospital',
    state: 'Meghalaya',
    district: 'East Khasi Hills',
    city: 'Shillong',
    required_date: '2020-01-01',
    urgency: 'urgent',
    contact_instructions: 'Contact blood bank desk',
  });
  assert.equal(pastReq.success, false);

  const pastAppt = orgAppointmentSchema.safeParse({
    organization_id: '550e8400-e29b-41d4-a716-446655440000',
    preferred_date: '2020-01-01',
    visit_type: 'appointment',
  });
  assert.equal(pastAppt.success, false);

  const roundTripLocal = toLocalDateTimeInput(new Date(2026, 11, 25, 14, 30).toISOString());
  assert.equal(roundTripLocal, '2026-12-25T14:30');

  const roundTripIso = localDateTimeToIso('2026-12-25T14:30');
  assert.equal(toLocalDateTimeInput(roundTripIso), '2026-12-25T14:30');
  assert.ok(roundTripIso.endsWith('Z'));
  assert.equal(localDateTimeToIso(''), '');

  assert.match(todayIstDateString(), /^\d{4}-\d{2}-\d{2}$/);

  const mismatchedVoluntary = voluntaryDonationSettingsSchema.safeParse({
    accepting_voluntary_donors: true,
    donation_status: 'closed',
    walk_in_allowed: false,
    appointment_required: false,
    available_days: ['Mon', 'Tue'],
    phone_public_authorized: true,
  });
  assert.equal(mismatchedVoluntary.success, false);

  const matchedVoluntary = voluntaryDonationSettingsSchema.safeParse({
    accepting_voluntary_donors: true,
    donation_status: 'accepting_walk_in',
    walk_in_allowed: true,
    appointment_required: false,
    available_days: ['Mon', 'Tue'],
    phone_public_authorized: true,
  });
  assert.equal(matchedVoluntary.success, true);

  assert.equal(
    sanitizeNextPath('/organization/register?tab=docs', '/dashboard'),
    '/organization/register?tab=docs'
  );
  assert.equal(sanitizeNextPath('//evil.com/phish', '/dashboard'), '/dashboard');

  // 2026-12-20T19:00:00Z is 2026-12-21 00:30 IST
  assert.ok(formatDate('2026-12-20T19:00:00.000Z').includes('21 Dec 2026'));
  assert.ok(formatDateTime('2026-12-20T19:00:00.000Z').includes('21 Dec 2026'));
  assert.equal(futureIsoDate(0), todayIstDateString());
  assert.match(futureIsoDateTime(1), /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
});
