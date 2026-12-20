'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, CheckCircle2, AlertTriangle } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { registerIndividualSchema } from '@/lib/validation/schemas';
import { sanitizeNextPath } from '@/lib/utils/cn';
import { BLOOD_GROUPS, type LocationOption } from '@/types/domain';
import type { AccountIntent, BloodGroup } from '@/types/database';
import { GoogleLoginButton } from '@/components/auth/GoogleLoginButton';
import { LocationSelector } from '@/components/common/LocationSelector';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';

interface RegisterFormClientProps {
  googleEnabled: boolean;
  supabaseConfigured: boolean;
  schemaReady: boolean;
  locations: LocationOption[];
  nextPath?: string;
}

export function RegisterFormClient({
  googleEnabled,
  supabaseConfigured,
  schemaReady,
  locations,
  nextPath = '/dashboard',
}: RegisterFormClientProps) {
  const safeNextPath = sanitizeNextPath(nextPath, '/dashboard');
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [dob, setDob] = useState('');
  const [accountIntent, setAccountIntent] = useState<AccountIntent>('both');
  const [bloodGroup, setBloodGroup] = useState<string>('');
  const [loc, setLoc] = useState({
    state: 'Meghalaya',
    district: 'East Khasi Hills',
    city: 'Shillong',
  });
  const [locality, setLocality] = useState('');
  const [contactSharingConsent, setContactSharingConsent] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [existingAccountHint, setExistingAccountHint] = useState(false);
  const [confirmationSent, setConfirmationSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setExistingAccountHint(false);

    if (!supabaseConfigured) {
      setError(
        'Supabase configuration is missing. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local.'
      );
      return;
    }

    const parsed = registerIndividualSchema.safeParse({
      full_name: fullName,
      display_name: displayName || fullName,
      email,
      password,
      phone,
      date_of_birth: dob,
      account_intent: accountIntent,
      blood_group: bloodGroup,
      contact_sharing_consent: contactSharingConsent,
      state: loc.state,
      district: loc.district,
      city: loc.city,
      locality,
      accept_terms: acceptTerms,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check the form fields.');
      return;
    }

    setLoading(true);
    try {
      if (safeNextPath !== '/dashboard') {
        document.cookie = `hero_auth_next=${encodeURIComponent(safeNextPath)}; path=/; max-age=1800; SameSite=Lax`;
      } else {
        document.cookie = 'hero_auth_next=; path=/; max-age=0; SameSite=Lax';
      }
      const supabase = createClient();
      const { data, error: signUpErr } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          data: {
            full_name: parsed.data.full_name,
            display_name: parsed.data.display_name,
            phone: parsed.data.phone,
            date_of_birth: parsed.data.date_of_birth,
            account_intent: parsed.data.account_intent,
            blood_group: parsed.data.blood_group || null,
            contact_sharing_consent: parsed.data.contact_sharing_consent ? 'true' : 'false',
            state: parsed.data.state,
            district: parsed.data.district,
            city: parsed.data.city,
            locality: parsed.data.locality || null,
            terms_accepted: 'true',
            profile_completed: 'true',
          },
        },
      });

      if (signUpErr) {
        document.cookie = 'hero_auth_next=; path=/; max-age=0; SameSite=Lax';
        if (signUpErr.message.toLowerCase().includes('already registered')) {
          setExistingAccountHint(true);
          setError(
            'An account with this email already exists. If you previously signed in with Google, please use "Continue with Google" above or Sign in.'
          );
        } else {
          setError(signUpErr.message);
        }
        setLoading(false);
        return;
      }

      // Supabase returns identities: [] when signing up with an email that already belongs to an existing account
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        document.cookie = 'hero_auth_next=; path=/; max-age=0; SameSite=Lax';
        setExistingAccountHint(true);
        setError(
          'This email is already associated with an existing HERO account (such as Google Sign-In). Please use "Continue with Google" above or Sign in with your existing credentials.'
        );
        setLoading(false);
        return;
      }

      if (data.session && data.user) {
        document.cookie = 'hero_auth_next=; path=/; max-age=0; SameSite=Lax';
        const nowIso = new Date().toISOString();
        const { error: profileUpsertErr } = await supabase.from('profiles').upsert({
          id: data.user.id,
          full_name: parsed.data.full_name,
          display_name: parsed.data.display_name,
          email: parsed.data.email,
          phone: parsed.data.phone,
          date_of_birth: parsed.data.date_of_birth,
          account_intent: parsed.data.account_intent,
          state: parsed.data.state,
          district: parsed.data.district,
          city: parsed.data.city,
          locality: parsed.data.locality || null,
          profile_completed: true,
          terms_accepted_at: nowIso,
          privacy_accepted_at: nowIso,
        });
        if (profileUpsertErr) {
          setError(`Account created, but profile details failed to save: ${profileUpsertErr.message}`);
          setLoading(false);
          return;
        }

        if (
          (parsed.data.account_intent === 'donor' || parsed.data.account_intent === 'both') &&
          parsed.data.blood_group
        ) {
          const { error: donorUpsertErr } = await supabase.from('donor_profiles').upsert(
            {
              user_id: data.user.id,
              display_name: parsed.data.display_name,
              blood_group: parsed.data.blood_group as BloodGroup,
              state: parsed.data.state,
              district: parsed.data.district,
              city: parsed.data.city,
              locality: parsed.data.locality || null,
              availability: 'available',
              public_listing_consent: true,
              contact_sharing_consent: parsed.data.contact_sharing_consent,
            },
            { onConflict: 'user_id' }
          );
          if (donorUpsertErr) {
            setError(`Profile saved, but donor card setup returned: ${donorUpsertErr.message}`);
            setLoading(false);
            return;
          }
        }

        router.push(safeNextPath);
        router.refresh();
        return;
      }

      setConfirmationSent(true);
    } catch {
      setError('Unexpected error creating account.');
    } finally {
      setLoading(false);
    }
  }

  if (confirmationSent) {
    return (
      <Card className="w-full max-w-md">
        <CardContent className="p-6 space-y-4">
          <div className="flex items-center gap-2 text-[#1F6E4A]">
            <CheckCircle2 className="h-5 w-5" />
            <h1 className="font-editorial text-xl font-bold">Verify Your Email</h1>
          </div>
          <p className="text-sm text-[#3D3934]">
            We sent a verification link to <strong>{email}</strong>. Open the link in your inbox to verify your email and enter your HERO dashboard.
          </p>
          <Link
            href="/login"
            className="inline-flex rounded-md bg-[#8B1E2B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#701621]"
          >
            Go to Sign In
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-xl">
      <CardContent className="p-6 space-y-5">
        <div className="space-y-1">
          <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">
            Join HERO — Be Someone&apos;s Hero
          </h1>
          <p className="text-sm text-[#59544E]">
            One unified account lets you donate blood, request blood for loved ones, and register for camps across Meghalaya.
          </p>
        </div>

        {!supabaseConfigured && (
          <div className="rounded-md border border-[#EBBBC1] bg-[#FDECEE] p-3 text-xs text-[#A61B2B]">
            <strong>Supabase Configuration Missing:</strong> Set <code>NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
            <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> in <code>.env.local</code> and restart the server.
          </div>
        )}

        {supabaseConfigured && !schemaReady && (
          <div className="rounded-md border border-[#EBD2AC] bg-[#FDF4E6] p-3 text-xs text-[#9A5B13] flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <strong>Database Setup Pending:</strong> Location database migrations are not applied yet. District suggestions are using the Meghalaya reference fallback until <code>supabase db push</code> runs.
            </span>
          </div>
        )}

        <GoogleLoginButton googleEnabled={googleEnabled} nextPath={safeNextPath} />

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-[#E3DDD4]" />
          <span className="mx-3 shrink text-xs uppercase tracking-wider text-[#78726B]">
            OR
          </span>
          <div className="flex-grow border-t border-[#E3DDD4]" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Full Name (Private)
              </label>
              <Input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Amit Sharma"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Public Display Name
              </label>
              <Input
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Name shown on public donor card"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Email Address (Gmail or other valid email)
              </label>
              <Input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Password (min 8 chars)
              </label>
              <Input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Mobile Number (Private until consented)
              </label>
              <Input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98XXXXXXXX"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Date of Birth (18+ required)
              </label>
              <Input
                type="date"
                required
                value={dob}
                onChange={(e) => setDob(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Account Role
              </label>
              <Select
                value={accountIntent}
                onChange={(e) => setAccountIntent(e.target.value as AccountIntent)}
              >
                <option value="both">Both Donor and Seeker</option>
                <option value="donor">Donor</option>
                <option value="seeker">Blood Seeker</option>
              </Select>
            </div>

            {(accountIntent === 'donor' || accountIntent === 'both') && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                  Blood Group (Optional now, enables donor card)
                </label>
                <Select value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)}>
                  <option value="">Select later in Dashboard</option>
                  {BLOOD_GROUPS.map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </Select>
              </div>
            )}
          </div>

          <LocationSelector
            locations={locations}
            stateValue={loc.state}
            districtValue={loc.district}
            cityValue={loc.city}
            onChange={setLoc}
            required
            idPrefix="register"
          />

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#59544E]">
              Locality / Area (Optional, kept private)
            </label>
            <Input
              value={locality}
              onChange={(e) => setLocality(e.target.value)}
              placeholder="e.g. Laitumkhrah"
            />
          </div>

          {(accountIntent === 'donor' || accountIntent === 'both') && bloodGroup && (
            <label className="flex items-start gap-2 rounded-md border border-[#E3DDD4] bg-[#FAF8F5] p-3 text-xs text-[#3D3934]">
              <input
                type="checkbox"
                checked={contactSharingConsent}
                onChange={(e) => setContactSharingConsent(e.target.checked)}
                className="mt-0.5 accent-[#8B1E2B]"
              />
              <span>
                Allow signed-in HERO users to view my phone / WhatsApp contact when coordinating an urgent blood need (you can change this anytime in Donor Profile).
              </span>
            </label>
          )}

          <label className="flex items-start gap-2 text-xs text-[#3D3934]">
            <input
              type="checkbox"
              checked={acceptTerms}
              onChange={(e) => setAcceptTerms(e.target.checked)}
              className="mt-0.5 accent-[#8B1E2B]"
            />
            <span>
              I accept the{' '}
              <Link href="/privacy" className="text-[#8B1E2B] underline">
                Privacy Policy
              </Link>{' '}
              and{' '}
              <Link href="/terms" className="text-[#8B1E2B] underline">
                Terms of Use
              </Link>
              , and understand that HERO is a coordination platform, not a medical authority.
            </span>
          </label>

          {error && (
            <div className="rounded-md border border-[#EBBBC1] bg-[#FDECEE] p-3 text-xs text-[#A61B2B] space-y-1">
              <p>{error}</p>
              {existingAccountHint && (
                <p>
                  <Link href="/login" className="font-semibold underline">
                    Go to Sign In
                  </Link>
                </p>
              )}
            </div>
          )}

          <Button type="submit" className="w-full" disabled={loading || !supabaseConfigured}>
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Create Account
          </Button>
        </form>

        <div className="border-t border-[#EFECE6] pt-3 text-center text-xs text-[#59544E]">
          Already have an account?{' '}
          <Link
            href={
              safeNextPath !== '/dashboard'
                ? `/login?next=${encodeURIComponent(safeNextPath)}`
                : '/login'
            }
            className="font-semibold text-[#8B1E2B] hover:underline"
          >
            Login
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
