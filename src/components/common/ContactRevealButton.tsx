'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Phone, MessageSquare, Lock, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  buildContextualWhatsappUrl,
  formatIndiaTelHref,
  type WhatsappContext,
} from '@/lib/utils/cn';

interface ContactRevealButtonProps {
  contextType: 'donor_profile' | 'blood_request' | 'request_response' | 'organization_appointment';
  contextId: string;
  isAuthenticated: boolean;
  consentEnabled?: boolean;
  loginNextPath?: string;
  whatsappContext?: WhatsappContext;
}

export function ContactRevealButton({
  contextType,
  contextId,
  isAuthenticated,
  consentEnabled = true,
  loginNextPath = '/find-donors',
  whatsappContext,
}: ContactRevealButtonProps) {
  const [loading, setLoading] = useState<'phone' | 'whatsapp' | null>(null);
  const [revealed, setRevealed] = useState<{ phone: string; display_name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!consentEnabled) {
    return (
      <div className="rounded-md border border-[#E3DDD4] bg-[#F3EFE8] px-3 py-2 text-xs text-[#59544E]">
        Direct contact sharing is disabled by this user. Coordinate via platform request responses.
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <Link
        href={`/login?next=${encodeURIComponent(loginNextPath)}`}
        className="inline-flex items-center gap-2 rounded-md border border-[#C9C1B6] bg-[#FAF8F5] px-3 py-2 text-xs font-semibold text-[#1F1D1A] hover:bg-[#F3EFE8]"
      >
        <Lock className="h-3.5 w-3.5 text-[#8B1E2B]" />
        Sign in to access authorized phone or WhatsApp contact
      </Link>
    );
  }

  async function handleReveal(channel: 'phone' | 'whatsapp') {
    setLoading(channel);
    setError(null);
    try {
      const res = await fetch('/api/contacts/reveal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          context_type: contextType,
          context_id: contextId,
          channel,
        }),
      });
      const json = (await res.json()) as {
        phone?: string;
        display_name?: string;
        error?: string;
      };
      if (!res.ok || !json.phone) {
        setError(json.error || 'Unable to reveal contact details.');
        return;
      }
      setRevealed({ phone: json.phone, display_name: json.display_name || 'Member' });
    } catch {
      setError('Network error while checking contact authorization.');
    } finally {
      setLoading(null);
    }
  }

  if (revealed) {
    const waContext: WhatsappContext = whatsappContext ?? { kind: 'donor_profile' };
    const waUrl = buildContextualWhatsappUrl(revealed.phone, waContext);
    const telHref = formatIndiaTelHref(revealed.phone);

    return (
      <div className="space-y-1.5 rounded-md border border-[#BBDAC7] bg-[#EAF4EE] px-3 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-[#1F6E4A]">
            {revealed.display_name}: <span className="font-mono">{revealed.phone}</span>
          </span>
          <a
            href={telHref}
            className="inline-flex items-center gap-1 rounded bg-white px-2.5 py-1 font-semibold text-[#1F1D1A] border border-[#C9C1B6] hover:bg-[#F3EFE8]"
          >
            <Phone className="h-3 w-3" /> Call
          </a>
          {waUrl && (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded bg-[#1F6E4A] px-2.5 py-1 font-semibold text-white hover:bg-[#175538]"
            >
              <MessageSquare className="h-3 w-3" /> Coordinate on WhatsApp
            </a>
          )}
        </div>
        <p className="text-[11px] text-[#3D3934]">
          You can share your hospital address or current location directly through WhatsApp.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={loading !== null}
          onClick={() => handleReveal('phone')}
        >
          {loading === 'phone' ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Phone className="h-3.5 w-3.5" />
          )}
          Call Number
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={loading !== null}
          onClick={() => handleReveal('whatsapp')}
        >
          {loading === 'whatsapp' ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <MessageSquare className="h-3.5 w-3.5" />
          )}
          WhatsApp Contact
        </Button>
      </div>
      {error && <p className="text-xs text-[#A61B2B]">{error}</p>}
    </div>
  );
}
