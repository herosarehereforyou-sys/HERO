'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionReady, setSessionReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function verifyRecoverySession() {
      try {
        const supabase = createClient();
        const url = new URL(window.location.href);
        const code = url.searchParams.get('code');

        if (code) {
          const { error: exErr } = await supabase.auth.exchangeCodeForSession(code);
          if (!active) return;
          if (exErr) {
            setError('This password reset link is invalid or has expired. Please request a new link.');
            setCheckingSession(false);
            return;
          }
          url.searchParams.delete('code');
          window.history.replaceState({}, '', url.pathname);
        }

        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!active) return;

        if (!session) {
          setError('No active recovery session found. Please request a fresh password reset link.');
          setSessionReady(false);
        } else {
          setSessionReady(true);
        }
      } catch {
        if (active) setError('Could not verify password recovery link.');
      } finally {
        if (active) setCheckingSession(false);
      }
    }

    verifyRecoverySession();
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error: updErr } = await supabase.auth.updateUser({ password });
      if (updErr) {
        setError(updErr.message);
        setLoading(false);
        return;
      }
      router.push('/dashboard');
      router.refresh();
    } catch {
      setError('Could not update password.');
      setLoading(false);
    }
  }

  return (
    <Card className="w-full max-w-md">
      <CardContent className="p-6 space-y-4">
        <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">Set New Password</h1>

        {checkingSession ? (
          <div className="flex items-center gap-2 py-4 text-sm text-[#59544E]">
            <Loader2 className="h-4 w-4 animate-spin" />
            Verifying your recovery link...
          </div>
        ) : !sessionReady ? (
          <div className="space-y-3 text-sm text-[#59544E]">
            <p className="text-xs text-[#A61B2B]">
              {error ?? 'Your password reset session is missing or expired.'}
            </p>
            <Link
              href="/forgot-password"
              className="inline-flex rounded-md bg-[#8B1E2B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#701621]"
            >
              Request New Reset Link
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                New Password
              </label>
              <Input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                Confirm Password
              </label>
              <Input
                type="password"
                required
                minLength={8}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </div>
            {error && <p className="text-xs text-[#A61B2B]">{error}</p>}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Update Password
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
