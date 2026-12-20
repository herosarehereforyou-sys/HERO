'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Loader2, CheckCircle2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';

export function ForgotPasswordClient() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      document.cookie = `hero_auth_next=${encodeURIComponent('/reset-password')}; path=/; max-age=1800; SameSite=Lax`;
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/callback`,
      });
      if (resetErr) {
        document.cookie = 'hero_auth_next=; path=/; max-age=0; SameSite=Lax';
        setError(resetErr.message);
      } else {
        setSent(true);
      }
    } catch {
      setError('Failed to send reset link.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="w-full max-w-md">
      <CardContent className="p-6 space-y-4">
        <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">Reset Password</h1>
        {sent ? (
          <div className="space-y-3 text-sm text-[#3D3934]">
            <div className="flex items-center gap-2 font-semibold text-[#1F6E4A]">
              <CheckCircle2 className="h-4 w-4" />
              Password reset link sent
            </div>
            <p>Check your inbox at {email} for the recovery link.</p>
            <Link href="/login" className="text-xs font-semibold text-[#8B1E2B] underline">
              Back to Sign in
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <p className="text-sm text-[#59544E]">
              Enter your registered email address and we will send a password reset link.
            </p>
            <Input
              type="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            {error && <p className="text-xs text-[#A61B2B]">{error}</p>}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Send Reset Link
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
