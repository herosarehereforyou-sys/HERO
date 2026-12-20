'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Bell, Check } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { formatDateTime } from '@/lib/utils/cn';

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  link_url: string | null;
  is_read: boolean;
  created_at: string;
}

export function NotificationsListClient({
  userId,
  notifications,
}: {
  userId: string;
  notifications: NotificationItem[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function markOneRead(id: string) {
    setError(null);
    try {
      const supabase = createClient();
      const { error: updErr } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', id);
      if (updErr) {
        setError(updErr.message);
      } else {
        router.refresh();
      }
    } catch {
      setError('Could not update notification.');
    }
  }

  async function markAllRead() {
    setBusy(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error: updErr } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', userId)
        .eq('is_read', false);
      if (updErr) {
        setError(updErr.message);
      } else {
        router.refresh();
      }
    } catch {
      setError('Could not mark notifications as read.');
    } finally {
      setBusy(false);
    }
  }

  const unread = notifications.filter((n) => !n.is_read).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">Notifications</h1>
          <p className="text-sm text-[#59544E]">
            In-app updates for blood requests, donor responses, camps, and donation confirmations.
          </p>
        </div>
        {unread > 0 && (
          <Button type="button" variant="secondary" size="sm" disabled={busy} onClick={markAllRead}>
            <Check className="h-3.5 w-3.5" />
            Mark all as read ({unread})
          </Button>
        )}
      </div>

      {error && (
        <div className="rounded-md border border-[#EBBBC1] bg-[#FDECEE] p-3 text-xs text-[#A61B2B]">
          {error}
        </div>
      )}

      {notifications.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-sm text-[#59544E]">
            No notifications yet.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {notifications.map((n) => (
            <Card
              key={n.id}
              className={n.is_read ? 'opacity-85' : 'border-[#DFBFC4] bg-[#FDF9FA]'}
            >
              <CardContent className="p-4 flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Bell className="h-3.5 w-3.5 text-[#8B1E2B]" />
                    <p className="text-sm font-semibold text-[#1F1D1A]">{n.title}</p>
                    {!n.is_read && (
                      <span className="h-2 w-2 rounded-full bg-[#8B1E2B]" aria-label="Unread" />
                    )}
                  </div>
                  <p className="text-xs text-[#4A453F]">{n.body}</p>
                  <p className="text-[11px] text-[#78726B]">{formatDateTime(n.created_at)}</p>
                </div>

                <div className="flex items-center gap-2">
                  {n.link_url && (
                    <Link
                      href={n.link_url}
                      className="text-xs font-semibold text-[#8B1E2B] hover:underline"
                    >
                      Open
                    </Link>
                  )}
                  {!n.is_read && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => markOneRead(n.id)}
                    >
                      Mark read
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
