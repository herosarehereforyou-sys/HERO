import { z } from 'zod';
import { BLOOD_GROUPS } from '../../types/domain.ts';

const bloodGroupEnum = z.enum(BLOOD_GROUPS as [string, ...string[]]);
const meghalayaState = z.literal('Meghalaya', {
  message: 'HERO is currently operating only in Meghalaya, India.',
});

const validDateTimeString = (msg: string) =>
  z.string().refine((val) => {
    if (!val || val.trim().length < 4) return false;
    return !Number.isNaN(new Date(val).getTime());
  }, msg);

/** Returns YYYY-MM-DD in India Standard Time so UTC server boundaries never drift a day early/late. */
export function todayIstDateString(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

const isIsoDateOnOrAfterTodayIst = (val: string) => {
  const datePart = val.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) return false;
  return datePart >= todayIstDateString();
};

const hhmmRegex = /^\d{2}:\d{2}(:\d{2})?$/;

const safeHttpUrl = z
  .string()
  .trim()
  .refine((val) => {
    if (!val) return true;
    try {
      const u = new URL(val);
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'Enter a valid URL starting with https:// or http://')
  .optional()
  .or(z.literal(''));

export const registerIndividualSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
  display_name: z.string().trim().min(2, 'Display name must be at least 2 characters').max(80),
  email: z.string().trim().email('Valid email address is required'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  phone: z.string().trim().min(10, 'Valid mobile number is required').max(20),
  date_of_birth: z.string().refine((val) => {
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return false;
    const ageDiff = Date.now() - d.getTime();
    const ageYears = ageDiff / (1000 * 60 * 60 * 24 * 365.25);
    return ageYears >= 18 && ageYears <= 100;
  }, 'You must be at least 18 years old to register'),
  account_intent: z.enum(['donor', 'seeker', 'both']).default('both'),
  blood_group: bloodGroupEnum.optional().or(z.literal('')),
  contact_sharing_consent: z.boolean().default(false),
  state: meghalayaState,
  district: z.string().trim().min(2).max(80),
  city: z.string().trim().min(2, 'City or town is required').max(80),
  locality: z.string().trim().max(120).optional().or(z.literal('')),
  accept_terms: z.literal(true, {
    message: 'You must accept the Privacy Policy and Terms of Use',
  }),
});

export const completeProfileSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
  display_name: z.string().trim().min(2, 'Display name must be at least 2 characters').max(80),
  phone: z.string().trim().min(10, 'Valid mobile number is required').max(20),
  date_of_birth: z.string().refine((val) => {
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return false;
    const ageDiff = Date.now() - d.getTime();
    const ageYears = ageDiff / (1000 * 60 * 60 * 24 * 365.25);
    return ageYears >= 18 && ageYears <= 100;
  }, 'You must be at least 18 years old to register'),
  account_intent: z.enum(['donor', 'seeker', 'both']).default('both'),
  blood_group: bloodGroupEnum.optional().or(z.literal('')),
  contact_sharing_consent: z.boolean().default(false),
  state: meghalayaState,
  district: z.string().trim().min(2).max(80),
  city: z.string().trim().min(2, 'City or town is required').max(80),
  locality: z.string().trim().max(120).optional().or(z.literal('')),
  accept_terms: z.literal(true, {
    message: 'You must accept the Privacy Policy and Terms of Use',
  }),
});

export const profileUpdateSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
  display_name: z.string().trim().min(2, 'Display name must be at least 2 characters').max(80),
  phone: z.string().trim().min(10, 'Valid mobile number is required (minimum 10 digits)').max(20),
  date_of_birth: z
    .string()
    .optional()
    .or(z.literal(''))
    .refine((val) => {
      if (!val) return true;
      const d = new Date(val);
      if (Number.isNaN(d.getTime())) return false;
      const ageYears = (Date.now() - d.getTime()) / (1000 * 60 * 60 * 24 * 365.25);
      return ageYears >= 18 && ageYears <= 100;
    }, 'Age must be between 18 and 100 years'),
  state: meghalayaState,
  district: z.string().trim().min(2).max(80),
  city: z.string().trim().min(2, 'City or town is required').max(80),
  locality: z.string().trim().max(120).optional().or(z.literal('')),
});

export const donorProfileSchema = z.object({
  display_name: z.string().trim().min(2).max(80),
  blood_group: bloodGroupEnum,
  state: meghalayaState,
  district: z.string().trim().min(2).max(80),
  city: z.string().trim().min(2).max(80),
  locality: z.string().trim().max(120).optional().or(z.literal('')),
  last_donation_date: z.string().optional().or(z.literal('')),
  availability: z.enum(['available', 'temporarily_unavailable', 'hidden']),
  public_listing_consent: z.boolean(),
  contact_sharing_consent: z.boolean(),
  show_contribution_count: z.boolean(),
  show_donation_history: z.boolean(),
});

export const bloodRequestSchema = z
  .object({
    blood_group: bloodGroupEnum,
    units_required: z.coerce.number().int().min(1).max(20),
    patient_reference: z.string().trim().max(120).optional().or(z.literal('')),
    relationship_to_patient: z.enum(['self', 'family', 'friend', 'other']),
    hospital_name: z.string().trim().min(2, 'Hospital name is required').max(150),
    hospital_address: z.string().trim().min(5, 'Hospital address is required').max(300),
    landmark: z.string().trim().max(160).optional().or(z.literal('')),
    postal_code: z.string().trim().max(12).optional().or(z.literal('')),
    state: meghalayaState,
    district: z.string().trim().min(2).max(80),
    city: z.string().trim().min(2, 'City or town is required').max(80),
    required_by: validDateTimeString('Enter a valid required date and time'),
    urgency: z.enum(['critical', 'urgent', 'standard']),
    contact_number: z.string().trim().min(10, 'Valid contact number is required').max(20),
    additional_info: z.string().trim().max(1000).optional().or(z.literal('')),
  })
  .refine(
    (d) => new Date(d.required_by).getTime() > Date.now() - 15 * 60 * 1000,
    { message: 'Required date and time must be in the future', path: ['required_by'] }
  );

export const bloodRequestUpdateSchema = z
  .object({
    units_required: z.coerce.number().int().min(1).max(20),
    hospital_name: z.string().trim().min(2, 'Hospital name is required').max(150),
    hospital_address: z.string().trim().min(5, 'Hospital address is required').max(300),
    landmark: z.string().trim().max(160).optional().or(z.literal('')),
    postal_code: z.string().trim().max(12).optional().or(z.literal('')),
    district: z.string().trim().min(2).max(80),
    city: z.string().trim().min(2, 'City or town is required').max(80),
    required_by: validDateTimeString('Enter a valid required date and time'),
    urgency: z.enum(['critical', 'urgent', 'standard']),
    contact_number: z.string().trim().min(10, 'Valid contact number is required').max(20),
    additional_info: z.string().trim().max(1000).optional().or(z.literal('')),
  })
  .refine(
    (d) => new Date(d.required_by).getTime() > Date.now() - 15 * 60 * 1000,
    { message: 'Required date and time must be in the future', path: ['required_by'] }
  );

export const requestResponseSchema = z.object({
  request_id: z.string().uuid(),
  message: z.string().trim().max(500).optional().or(z.literal('')),
  share_contact_consent: z.boolean().default(true),
});

export const organizationRegistrationSchema = z.object({
  name: z.string().trim().min(3).max(160),
  organization_type: z.enum(['hospital', 'licensed_blood_bank', 'donation_organization']),
  official_email: z.string().trim().email(),
  official_phone: z.string().trim().min(10).max(20),
  authorized_rep_name: z.string().trim().min(2).max(120),
  state: meghalayaState,
  district: z.string().trim().min(2).max(80),
  city: z.string().trim().min(2).max(80),
  address: z.string().trim().min(5).max(300),
  landmark: z.string().trim().max(160).optional().or(z.literal('')),
  postal_code: z.string().trim().max(12).optional().or(z.literal('')),
  website: safeHttpUrl,
  registration_number: z.string().trim().min(2).max(100),
  license_number: z.string().trim().max(100).optional().or(z.literal('')),
  verification_document_paths: z.array(z.string().min(1)).default([]),
});

export const organizationProfileUpdateSchema = z.object({
  name: z.string().trim().min(3, 'Organization name must be at least 3 characters').max(160),
  official_email: z.string().trim().email('Valid official email is required'),
  official_phone: z.string().trim().min(10, 'Valid 10+ digit official phone is required').max(20),
  authorized_rep_name: z.string().trim().min(2, 'Authorized representative name is required').max(120),
  state: meghalayaState,
  district: z.string().trim().min(2).max(80),
  city: z.string().trim().min(2, 'City or town is required').max(80),
  address: z.string().trim().min(5, 'Full facility address is required').max(300),
  landmark: z.string().trim().max(160).optional().or(z.literal('')),
  postal_code: z.string().trim().max(12).optional().or(z.literal('')),
  website: safeHttpUrl,
});

export const voluntaryDonationSettingsSchema = z
  .object({
    accepting_voluntary_donors: z.boolean(),
    donation_status: z.enum([
      'accepting_walk_in',
      'appointment_required',
      'temporarily_not_accepting',
      'closed',
    ]),
    walk_in_allowed: z.boolean(),
    appointment_required: z.boolean(),
    available_days: z.array(z.string()),
    opening_hours: z.string().trim().max(150).optional().or(z.literal('')),
    contact_instructions: z.string().trim().max(500).optional().or(z.literal('')),
    facility_address: z.string().trim().max(300).optional().or(z.literal('')),
    donation_instructions: z.string().trim().max(1000).optional().or(z.literal('')),
    phone_public_authorized: z.boolean(),
  })
  .refine(
    (d) =>
      d.accepting_voluntary_donors
        ? d.donation_status === 'accepting_walk_in' || d.donation_status === 'appointment_required'
        : d.donation_status === 'temporarily_not_accepting' || d.donation_status === 'closed',
    {
      message: 'Donation status must match whether voluntary donors are currently accepted.',
      path: ['donation_status'],
    }
  );

export const orgBloodRequirementSchema = z
  .object({
    blood_group: bloodGroupEnum,
    units_required: z.coerce.number().int().min(1).max(100),
    facility_name: z.string().trim().min(2).max(150),
    state: meghalayaState,
    district: z.string().trim().min(2).max(80),
    city: z.string().trim().min(2).max(80),
    required_date: validDateTimeString('Enter a valid required date'),
    urgency: z.enum(['critical', 'urgent', 'standard']),
    contact_instructions: z.string().trim().min(5).max(500),
  })
  .refine((d) => isIsoDateOnOrAfterTodayIst(d.required_date), {
    message: 'Required date cannot be in the past',
    path: ['required_date'],
  });

export const orgAppointmentSchema = z
  .object({
    organization_id: z.string().uuid(),
    preferred_date: validDateTimeString('Enter a valid preferred visit date'),
    preferred_slot: z.string().trim().max(60).optional().or(z.literal('')),
    visit_type: z.enum(['walk_in', 'appointment']),
    notes: z.string().trim().max(500).optional().or(z.literal('')),
  })
  .refine((d) => isIsoDateOnOrAfterTodayIst(d.preferred_date), {
    message: 'Preferred visit date cannot be in the past',
    path: ['preferred_date'],
  });

export const donationCampSchema = z
  .object({
    event_name: z.string().trim().min(3).max(160),
    event_date: validDateTimeString('Enter a valid camp event date'),
    start_time: z.string().regex(hhmmRegex, 'Enter a valid start time (HH:MM)'),
    end_time: z.string().regex(hhmmRegex, 'Enter a valid end time (HH:MM)'),
    venue: z.string().trim().min(3).max(160),
    state: meghalayaState,
    district: z.string().trim().min(2).max(80),
    city: z.string().trim().min(2).max(80),
    address: z.string().trim().min(5).max(300),
    landmark: z.string().trim().max(160).optional().or(z.literal('')),
    postal_code: z.string().trim().max(12).optional().or(z.literal('')),
    description: z.string().trim().min(10).max(2000),
    registration_requirements: z.string().trim().max(500).optional().or(z.literal('')),
    contact_info: z.string().trim().min(5).max(200),
    max_slots: z.preprocess(
      (v) => (v === '' || v === null || v === undefined ? null : Number(v)),
      z.number().int().positive().max(5000).nullable()
    ),
    registration_deadline: z
      .string()
      .optional()
      .or(z.literal(''))
      .refine((val) => !val || !Number.isNaN(new Date(val).getTime()), 'Enter a valid registration deadline'),
  })
  .refine((d) => isIsoDateOnOrAfterTodayIst(d.event_date), {
    message: 'Camp event date cannot be in the past',
    path: ['event_date'],
  })
  .refine((d) => d.end_time.slice(0, 5) > d.start_time.slice(0, 5), {
    message: 'Camp ending time must be after starting time',
    path: ['end_time'],
  })
  .refine(
    (d) => {
      if (!d.registration_deadline) return true;
      return (
        new Date(d.registration_deadline).getTime() <=
        new Date(`${d.event_date.slice(0, 10)}T23:59:59+05:30`).getTime()
      );
    },
    {
      message: 'Registration deadline cannot be after the camp event date',
      path: ['registration_deadline'],
    }
  );

export const donationConfirmationSchema = z.object({
  action: z.enum(['recipient_confirm', 'donor_confirm', 'org_verify', 'dispute', 'admin_resolve']),
  donation_id: z.string().uuid().optional().nullable(),
  request_id: z.string().uuid().optional().nullable(),
  donor_user_id: z.string().uuid().optional().nullable(),
  organization_id: z.string().uuid().optional().nullable(),
  camp_id: z.string().uuid().optional().nullable(),
  appointment_id: z.string().uuid().optional().nullable(),
  units: z.coerce.number().int().min(1).max(5).default(1),
  donation_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid donation date format (YYYY-MM-DD)')
    .optional(),
  thank_you_message: z.string().trim().max(600).optional().nullable(),
  notes: z.string().trim().max(600).optional().nullable(),
  resolved_status: z
    .enum([
      'recipient_reported',
      'donor_reported',
      'both_confirmed',
      'organization_verified',
      'disputed',
      'admin_reviewed',
    ])
    .optional()
    .nullable(),
  blood_group: bloodGroupEnum.optional().nullable(),
});

export const userReportSchema = z.object({
  target_type: z.enum(['user', 'donor', 'request', 'organization', 'donation', 'camp']),
  target_id: z.string().uuid(),
  reason: z.string().trim().min(3).max(160),
  details: z.string().trim().max(1000).optional().or(z.literal('')),
});

export const contactRevealSchema = z.object({
  context_type: z.enum(['donor_profile', 'blood_request', 'request_response', 'organization_appointment']),
  context_id: z.string().uuid(),
  channel: z.enum(['phone', 'whatsapp']),
});

export const locationCreateSchema = z.object({
  state: z.string().trim().min(2).max(80),
  district: z.string().trim().min(2).max(80),
  city: z.string().trim().min(2).max(80),
});
