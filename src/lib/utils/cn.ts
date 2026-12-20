import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(dateString: string | null | undefined): string {
  if (!dateString) return 'Not specified';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return dateString;
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(dateString: string | null | undefined): string {
  if (!dateString) return 'Not specified';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return dateString;
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Formats an Indian phone number to `91XXXXXXXXXX` for wa.me URLs.
 */
export function formatIndiaPhoneForWhatsapp(phone: string): string | null {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  if (digits.length === 12 && digits.startsWith('91')) return digits;
  if (digits.length >= 10) return `91${digits.slice(-10)}`;
  return null;
}

export function futureIsoDate(daysAhead: number): string {
  return new Date(Date.now() + daysAhead * 86400000).toISOString().slice(0, 10);
}

export function futureIsoDateTime(hoursAhead: number): string {
  return new Date(Date.now() + hoursAhead * 3600000).toISOString().slice(0, 16);
}

export function formatIndiaTelHref(phone: string): string {
  const wa = formatIndiaPhoneForWhatsapp(phone);
  if (wa) return `tel:+${wa}`;
  return `tel:${phone.trim()}`;
}

export type WhatsappContext =
  | {
      kind: 'blood_request_to_coordinator';
      bloodGroup: string;
      hospitalName: string;
      city: string;
      district: string;
    }
  | {
      kind: 'blood_request_to_donor';
      bloodGroup: string;
      hospitalName: string;
      city: string;
    }
  | {
      kind: 'organization_donation';
      organizationName: string;
      city: string;
    }
  | {
      kind: 'donation_camp';
      campName: string;
      eventDate: string;
      venue: string;
    }
  | {
      kind: 'donor_profile';
      bloodGroup?: string;
    };

export function buildContextualWhatsappMessage(context: WhatsappContext): string {
  switch (context.kind) {
    case 'blood_request_to_coordinator':
      return `Hello, I saw the HERO blood request for ${context.bloodGroup} at ${context.hospitalName} (${context.city}, ${context.district}). I would like to coordinate and confirm the hospital location.`;
    case 'blood_request_to_donor':
      return `Hello, thank you for offering to donate ${context.bloodGroup} blood on HERO for ${context.hospitalName} (${context.city}). Let's coordinate here — I can share the hospital address or location via WhatsApp.`;
    case 'organization_donation':
      return `Hello ${context.organizationName}, I found your verified center in ${context.city} on HERO and would like to coordinate a voluntary blood donation visit.`;
    case 'donation_camp':
      return `Hello, I am reaching out regarding the "${context.campName}" blood donation camp on ${context.eventDate} at ${context.venue} listed on HERO.`;
    case 'donor_profile':
      return `Hello, I found your voluntary blood donor profile${context.bloodGroup ? ` (${context.bloodGroup})` : ''} on HERO and would like to coordinate a blood donation at an authorized hospital.`;
  }
}

export function buildContextualWhatsappUrl(
  phone: string,
  context: WhatsappContext
): string | null {
  const waNumber = formatIndiaPhoneForWhatsapp(phone);
  if (!waNumber) return null;
  const message = buildContextualWhatsappMessage(context);
  return `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`;
}

/**
 * Restricts post-auth redirect targets to safe internal paths (blocks protocol-relative //evil.com and /\evil.com).
 */
export function sanitizeNextPath(
  rawNext: string | null | undefined,
  fallback = '/dashboard'
): string {
  if (!rawNext || typeof rawNext !== 'string') return fallback;
  const trimmed = rawNext.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return fallback;
  }
  return trimmed;
}
