'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileText, Upload } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { OrganizationRow } from '@/lib/auth/session';
import { Badge } from '@/components/ui/badge';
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
  const [msg, setMsg] = useState<string | null>(null);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    setMsg(null);
    try {
      const supabase = createClient();
      const added: string[] = [];
      for (const file of Array.from(files)) {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const path = `${userId}/${Date.now()}-${safeName}`;
        const { error: upErr } = await supabase.storage
          .from('verification-documents')
          .upload(path, file);
        if (upErr) {
          setMsg(`Upload error: ${upErr.message}`);
        } else {
          added.push(path);
        }
      }
      if (added.length > 0) {
        const nextPaths = [...org.verification_document_paths, ...added];
        await supabase
          .from('organizations')
          .update({ verification_document_paths: nextPaths })
          .eq('id', org.id);
        setMsg(`${added.length} document(s) uploaded securely.`);
        router.refresh();
      }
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
                  <li key={p} className="flex items-center gap-2 text-[#3D3934]">
                    <FileText className="h-3.5 w-3.5 text-[#8B1E2B]" />
                    <span>{p.split('/').pop()}</span>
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
            {msg && <p className="text-xs text-[#1F6E4A]">{msg}</p>}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
