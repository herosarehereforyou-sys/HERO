'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileText, Trash2, Upload } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { OrganizationRow } from '@/lib/auth/session';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';

export function OrgVerificationClient({
  userId,
  org,
}: {
  userId: string;
  org: OrganizationRow;
}) {
  const router = useRouter();
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    setMsg(null);
    try {
      const supabase = createClient();
      const added: string[] = [];
      for (const file of Array.from(files)) {
        if (file.size > 5 * 1024 * 1024) {
          setMsg({ text: `${file.name} exceeds the 5 MB limit.`, ok: false });
          continue;
        }
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const path = `${userId}/${Date.now()}-${safeName}`;
        const { error: upErr } = await supabase.storage
          .from('verification-documents')
          .upload(path, file);
        if (upErr) {
          setMsg({ text: `Upload error: ${upErr.message}`, ok: false });
        } else {
          added.push(path);
        }
      }
      if (added.length > 0) {
        const nextPaths = [...org.verification_document_paths, ...added];
        const { data: updatedOrg, error: updErr } = await supabase
          .from('organizations')
          .update({ verification_document_paths: nextPaths })
          .eq('id', org.id)
          .select('id')
          .maybeSingle();
        if (updErr) {
          setMsg({ text: `Could not link document(s): ${updErr.message}`, ok: false });
        } else if (!updatedOrg) {
          setMsg({
            text: 'Could not link documents (account may be suspended).',
            ok: false,
          });
        } else {
          setMsg({ text: `${added.length} document(s) uploaded securely.`, ok: true });
          router.refresh();
        }
      }
    } catch {
      setMsg({ text: 'Unexpected error uploading verification documents.', ok: false });
    } finally {
      setUploading(false);
    }
  }

  async function handleDeleteDoc(pathToRemove: string) {
    if (org.verification_status === 'approved') return;
    setUploading(true);
    setMsg(null);
    try {
      const supabase = createClient();
      const nextPaths = org.verification_document_paths.filter((p) => p !== pathToRemove);
      const { data: updatedOrg, error: updErr } = await supabase
        .from('organizations')
        .update({ verification_document_paths: nextPaths })
        .eq('id', org.id)
        .select('id')
        .maybeSingle();
      if (updErr) {
        setMsg({ text: `Could not remove document: ${updErr.message}`, ok: false });
        return;
      }
      if (!updatedOrg) {
        setMsg({ text: 'Could not remove document (account may be suspended).', ok: false });
        return;
      }
      await supabase.storage.from('verification-documents').remove([pathToRemove]);
      setMsg({ text: 'Document removed.', ok: true });
      router.refresh();
    } catch {
      setMsg({ text: 'Failed to remove verification document.', ok: false });
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">
          Verification &amp; Documents
        </h1>
        <p className="text-sm text-[#59544E]">
          Registration and licensing documents are private and visible only to your organization and authorized administrators.
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <h2 className="font-editorial text-lg font-bold text-[#1F1D1A]">
              Verification Details
            </h2>
            <Badge variant={org.verification_status === 'approved' ? 'success' : 'warning'}>
              {org.verification_status}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p>
            <strong>Registration Number:</strong> {org.registration_number}
          </p>
          <p>
            <strong>License Number:</strong> {org.license_number || 'Not supplied'}
          </p>
          {org.verification_notes && (
            <p className="rounded border border-[#E3DDD4] bg-[#FAF8F5] p-3 text-xs">
              <strong>Admin Review Note:</strong> {org.verification_notes}
            </p>
          )}

          <div className="border-t border-[#EFECE6] pt-4 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-[#59544E]">
              Submitted Documents ({org.verification_document_paths.length})
            </p>
            {org.verification_document_paths.length === 0 ? (
              <p className="text-xs text-[#59544E]">No documents uploaded yet.</p>
            ) : (
              <ul className="space-y-1.5 text-xs">
                {org.verification_document_paths.map((p) => (
                  <li key={p} className="flex items-center justify-between gap-2 text-[#3D3934]">
                    <span className="inline-flex items-center gap-2">
                      <FileText className="h-3.5 w-3.5 text-[#8B1E2B]" />
                      <span>{p.split('/').pop()}</span>
                    </span>
                    {org.verification_status !== 'approved' && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={uploading}
                        onClick={() => handleDeleteDoc(p)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}

            <label className="inline-flex items-center gap-2 rounded-md border border-[#C9C1B6] bg-white px-3.5 py-2 text-xs font-semibold text-[#1F1D1A] hover:bg-[#F3EFE8] cursor-pointer">
              <Upload className="h-3.5 w-3.5" />
              {uploading ? 'Uploading...' : 'Upload Additional Document'}
              <input
                type="file"
                multiple
                accept=".pdf,image/png,image/jpeg,image/webp"
                onChange={handleUpload}
                className="sr-only"
              />
            </label>
            {msg && (
              <p className={`text-xs ${msg.ok ? 'text-[#1F6E4A]' : 'text-[#9E2A2B]'}`}>
                {msg.text}
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
