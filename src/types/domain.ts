import type {
  BloodGroup,
  DonationVerificationStatus,
  DonorAvailability,
  OrgDonationStatus,
  OrganizationType,
  RequestUrgency,
} from './database';

export const BLOOD_GROUPS: BloodGroup[] = [
  'A+',
  'A-',
  'B+',
  'B-',
  'AB+',
  'AB-',
  'O+',
  'O-',
];

export const DONOR_AVAILABILITY_LABELS: Record<DonorAvailability, string> = {
  available: 'Available',
  temporarily_unavailable: 'Temporarily Unavailable',
  hidden: 'Hidden',
};

export const ORGANIZATION_TYPE_LABELS: Record<OrganizationType, string> = {
  hospital: 'Hospital',
  licensed_blood_bank: 'Licensed Blood Bank',
  donation_organization: 'Donation Organization',
};

export const ORG_DONATION_STATUS_LABELS: Record<OrgDonationStatus, string> = {
  accepting_walk_in: 'Accepting walk-in donors',
  appointment_required: 'Appointment required',
  temporarily_not_accepting: 'Temporarily unavailable',
  closed: 'Closed',
};

export const URGENCY_LABELS: Record<RequestUrgency, string> = {
  critical: 'Critical',
  urgent: 'Urgent',
  standard: 'Standard',
};

export const DONATION_VERIFICATION_LABELS: Record<DonationVerificationStatus, string> = {
  recipient_reported: 'Recipient-confirmed (Self-reported)',
  donor_reported: 'Donor-confirmed (Self-reported)',
  both_confirmed: 'Both parties confirmed (Self-reported)',
  organization_verified: 'Organization-verified',
  disputed: 'Disputed (pending review)',
  admin_reviewed: 'Admin reviewed',
};

export const WEEKDAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

export interface LocationOption {
  id: string;
  state: string;
  district: string;
  city: string;
  is_active: boolean;
}

/**
 * Fallback reference locations for Meghalaya's 12 official districts when database
 * migrations have not yet been applied to the remote Supabase project.
 * Primary runtime locations are always read from the `locations` table.
 */
export const MEGHALAYA_LOCATIONS_FALLBACK: LocationOption[] = [
  { id: 'loc-ekh-shillong', state: 'Meghalaya', district: 'East Khasi Hills', city: 'Shillong', is_active: true },
  { id: 'loc-ekh-sohra', state: 'Meghalaya', district: 'East Khasi Hills', city: 'Sohra (Cherrapunji)', is_active: true },
  { id: 'loc-wkh-nongstoin', state: 'Meghalaya', district: 'West Khasi Hills', city: 'Nongstoin', is_active: true },
  { id: 'loc-swkh-mawkyrwat', state: 'Meghalaya', district: 'South West Khasi Hills', city: 'Mawkyrwat', is_active: true },
  { id: 'loc-ewkh-mairang', state: 'Meghalaya', district: 'Eastern West Khasi Hills', city: 'Mairang', is_active: true },
  { id: 'loc-rb-nongpoh', state: 'Meghalaya', district: 'Ri-Bhoi', city: 'Nongpoh', is_active: true },
  { id: 'loc-rb-umsning', state: 'Meghalaya', district: 'Ri-Bhoi', city: 'Umsning', is_active: true },
  { id: 'loc-ejh-khliehriat', state: 'Meghalaya', district: 'East Jaintia Hills', city: 'Khliehriat', is_active: true },
  { id: 'loc-wjh-jowai', state: 'Meghalaya', district: 'West Jaintia Hills', city: 'Jowai', is_active: true },
  { id: 'loc-egh-williamnagar', state: 'Meghalaya', district: 'East Garo Hills', city: 'Williamnagar', is_active: true },
  { id: 'loc-wgh-tura', state: 'Meghalaya', district: 'West Garo Hills', city: 'Tura', is_active: true },
  { id: 'loc-sgh-baghmara', state: 'Meghalaya', district: 'South Garo Hills', city: 'Baghmara', is_active: true },
  { id: 'loc-ngh-resubelpara', state: 'Meghalaya', district: 'North Garo Hills', city: 'Resubelpara', is_active: true },
  { id: 'loc-swgh-ampati', state: 'Meghalaya', district: 'South West Garo Hills', city: 'Ampati', is_active: true },
];
