'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, CheckCircle2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { registerIndividualSchema } from '@/lib/validation/schemas';
import type { LocationOption } from '@/types/domain';
import { GoogleLoginButton } from '@/components/auth/GoogleLoginButton';
import { LocationSelector } from '@/components/common/LocationSelector';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';

interface RegisterFormClientProps {
  googleEnabled: boolean;
  locations: LocationOption[];
}

export function RegisterFormClient({ googleEnabled, locations }: RegisterFormClientProps) {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [dob, setDob] = useState('');
  const [loc, setLoc] = useState({
    state: 'Meghalaya',
    district: 'East Khasi Hills',
    city: 'Shillong',
  });
  const [locality, setLocality] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmationSent, setConfirmationSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = registerIndividualSchema.safeParse({
      full_name: fullName,
      display_name: displayName || fullName,
      email,
      password,
      phone,
      date_of_birth: dob,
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
      const supabase = createClient();
      const { data, error: signUpErr } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
          data: {
            full_name: parsed.data.full_name,
            display_name: parsed.data.display_name,
            phone: parsed.data.phone,
            date_of_birth: parsed.data.date_of_birth,
            state: parsed.data.state,
            district: parsed.data.district,
            city: parsed.data.city,
            locality: parsed.data.locality || null,
            terms_accepted: 'true',
          },
        },
      });

      if (signUpErr) {
        setError(signUpErr.message);
        setLoading(false);
        return;
      }

      if (data.session && data.user) {
        // Also upsert profile directly in case trigger metadata was partial
        await supabase.from('profiles').upsert({
          id: data.user.id,
          full_name: parsed.data.full_name,
          display_name: parsed.data.display_name,
          email: parsed.data.email,
          phone: parsed.data.phone,
          date_of_birth: parsed.data.date_of_birth,
          state: parsed.data.state,
          district: parsed.data.district,
          city: parsed.data.city,
          locality: parsed.data.locality || null,
          terms_accepted_at: new Date().toISOString(),
          privacy_accepted_at: new Date().toISOString(),
        });
        router.push('/dashboard');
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
            We sent a verification link to <strong>{email}</strong>. Open the link to activate your HERO individual account and enter your dashboard.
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
            Create Individual Account
          </h1>
          <p className="text-sm text-[#59544E]">
            One account lets you request blood, register for camps, and optionally activate a donor profile anytime.
          </p>
        </div>

        <GoogleLoginButton googleEnabled={googleEnabled} nextPath="/dashboard" />

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-[#E3DDD4]" />
          <span className="mx-3 shrink text-xs uppercase tracking-wider text-[#78726B]">
            Or register with email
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
                placeholder="Name shown if you list as donor"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Email Address
              </label>
              <Input
                type="email"
                required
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
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Phone Number (Private until consented)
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

          {error && <p className="text-xs text-[#A61B2B]">{error}</p>}

          <Button type="submit" className="w-full" disabled={loading}>
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Create Account
          </Button>
        </form>

        <div className="border-t border-[#EFECE6] pt-3 text-center text-xs text-[#59544E]">
          Already registered?{' '}
          <Link href="/login" className="font-semibold text-[#8B1E2B] hover:underline">
            Sign in
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
