'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader } from '@/components/ui/card';

export function AccountSettingsClient({ email }: { email: string }) {
  const router = useRouter();
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [completedMsg, setCompletedMsg] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function handleDeleteAccount(e: React.FormEvent) {
    e.preventDefault();
    if (confirmText !== 'DELETE') return;
    setDeleting(true);
    setMessage(null);
    try {
      const res = await fetch('/api/account/delete', { method: 'POST' });
      const json = (await res.json()) as { deleted?: boolean; message?: string; error?: string };
      if (!res.ok) {
        setMessage(json.error || 'Could not process account deletion.');
        setDeleting(false);
        return;
      }
      setCompletedMsg(
        json.message ??
          'Your HERO account has been permanently deleted, public listings removed, and you have been signed out.'
      );
      router.refresh();
    } catch {
      setMessage('Network error deleting account.');
      setDeleting(false);
    }
  }

  if (completedMsg) {
    return (
      <Card className="border-[#E3DDD4]">
        <CardHeader>
          <h1 className="font-editorial text-xl font-bold text-[#1F1D1A]">
            Account Deletion Processed
          </h1>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-[#3D3934]">
          <p>{completedMsg}</p>
          <Link
            href="/"
            className="inline-flex rounded-md bg-[#8B1E2B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#701621]"
          >
            Return to HERO Home
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">Account Settings</h1>
        <p className="text-sm text-[#59544E]">
          Manage privacy links, password recovery, or permanently delete your HERO account.
        </p>
      </div>

      <Card>
        <CardHeader>
          <h2 className="font-editorial text-lg font-bold text-[#1F1D1A]">Account Security</h2>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-[#3D3934]">
          <p>
            Signed in as: <strong>{email}</strong>
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/reset-password"
              className="rounded-md border border-[#C9C1B6] bg-white px-3.5 py-2 text-xs font-semibold text-[#1F1D1A] hover:bg-[#F3EFE8]"
            >
              Change Password
            </Link>
            <Link
              href="/dashboard/donor"
              className="rounded-md border border-[#C9C1B6] bg-white px-3.5 py-2 text-xs font-semibold text-[#1F1D1A] hover:bg-[#F3EFE8]"
            >
              Donor Privacy Controls
            </Link>
          </div>
        </CardContent>
      </Card>

      <Card className="border-[#EBBBC1]">
        <CardHeader>
          <h2 className="flex items-center gap-2 font-editorial text-lg font-bold text-[#A61B2B]">
            <AlertTriangle className="h-5 w-5" />
            Delete Account
          </h2>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleDeleteAccount} className="space-y-3 text-sm">
            <p className="text-[#4A453F]">
              Deleting your account immediately hides your donor profile, cancels active blood requests, and removes your account access. Type <strong>DELETE</strong> below to confirm.
            </p>
            <Input
              placeholder="Type DELETE to confirm"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
            />
            {message && <p className="text-xs text-[#4A453F]">{message}</p>}
            <Button
              type="submit"
              variant="danger"
              disabled={confirmText !== 'DELETE' || deleting}
            >
              {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
              Delete My Account
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
