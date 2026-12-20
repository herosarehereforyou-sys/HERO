'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { sanitizeNextPath } from '@/lib/utils/cn';
import { GoogleLoginButton } from '@/components/auth/GoogleLoginButton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';

interface LoginFormClientProps {
  googleEnabled: boolean;
  supabaseConfigured: boolean;
  nextPath: string;
  initialError?: string | null;
}

export function LoginFormClient({
  googleEnabled,
  supabaseConfigured,
  nextPath,
  initialError,
}: LoginFormClientProps) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    initialError === 'oauth_callback_failed' || initialError === 'auth_callback_failed'
      ? 'Authentication or verification link could not be completed (for email links, please open them in the same browser or try signing in again).'
      : null
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (signInErr) {
        setError(signInErr.message);
        setLoading(false);
        return;
      }
      router.push(sanitizeNextPath(nextPath, '/dashboard'));
      router.refresh();
    } catch {
      setError('Failed to sign in. Please try again.');
      setLoading(false);
    }
  }

  return (
    <Card className="w-full max-w-md">
      <CardContent className="p-6 space-y-5">
        <div className="space-y-1">
          <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">Sign in to HERO</h1>
          <p className="text-sm text-[#59544E]">
            Access your individual dashboard, organization portal, or donor profile.
          </p>
        </div>

        {!supabaseConfigured && (
          <div className="rounded-md border border-[#EBBBC1] bg-[#FDECEE] p-3 text-xs text-[#A61B2B]">
            <strong>Supabase Configuration Missing:</strong> Set <code>NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
            <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> in <code>.env.local</code>.
          </div>
        )}

        <GoogleLoginButton googleEnabled={googleEnabled} nextPath={nextPath} />

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-[#E3DDD4]" />
          <span className="mx-3 shrink text-xs uppercase tracking-wider text-[#78726B]">
            Or with email
          </span>
          <div className="flex-grow border-t border-[#E3DDD4]" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label htmlFor="login-email" className="mb-1 block text-xs font-semibold text-[#59544E]">
              Email Address
            </label>
            <Input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label htmlFor="login-password" className="text-xs font-semibold text-[#59544E]">
                Password
              </label>
              <Link href="/forgot-password" className="text-xs text-[#8B1E2B] hover:underline">
                Forgot password?
              </Link>
            </div>
            <Input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {error && <p className="text-xs text-[#A61B2B]">{error}</p>}
          <Button type="submit" className="w-full" disabled={loading}>
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Sign in
          </Button>
        </form>

        <div className="border-t border-[#EFECE6] pt-4 text-center text-xs text-[#59544E] space-y-1.5">
          <p>
            New to HERO?{' '}
            <Link
              href={
                nextPath && nextPath !== '/dashboard'
                  ? `/register?next=${encodeURIComponent(sanitizeNextPath(nextPath, '/dashboard'))}`
                  : '/register'
              }
              className="font-semibold text-[#8B1E2B] hover:underline"
            >
              Create an Individual Account
            </Link>
          </p>
          <p>
            Hospital or blood bank?{' '}
            <Link
              href="/organization/register"
              className="font-semibold text-[#1F1D1A] hover:underline"
            >
              Organization Registration
            </Link>
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
