import React from 'react';
import { FileText } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { AdminActionButton } from '@/components/admin/AdminActionButton';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { ORGANIZATION_TYPE_LABELS } from '@/types/domain';

export default async function AdminOrganizationsPage() {
  const supabase = await createClient();
  const { data: orgs } = await supabase
    .from('organizations')
    .select('*')
    .order('created_at', { ascending: false });

  // Generate short-lived signed URLs for uploaded verification documents (admin authorized via RLS)
  const orgsWithSignedDocs = await Promise.all(
    (orgs ?? []).map(async (org) => {
      const signedDocs: { name: string; url: string | null }[] = [];
      for (const path of org.verification_document_paths ?? []) {
        const { data } = await supabase.storage
          .from('verification-documents')
          .createSignedUrl(path, 300);
        signedDocs.push({
          name: path.split('/').pop() ?? path,
          url: data?.signedUrl ?? null,
        });
      }
      return { ...org, signedDocs };
    })
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">
          Organizations &amp; Verification Queue
        </h1>
        <p className="text-sm text-[#59544E]">
          Review submitted registration details and supporting documents before approving facilities.
        </p>
      </div>

      <div className="space-y-4">
        {orgsWithSignedDocs.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-sm text-[#59544E]">
              No organizations registered yet.
            </CardContent>
          </Card>
        ) : (
          orgsWithSignedDocs.map((org) => (
            <Card key={org.id}>
              <CardContent className="p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={
                          org.verification_status === 'approved'
                            ? 'success'
                            : org.verification_status === 'pending'
                            ? 'warning'
                            : 'danger'
                        }
                      >
                        {org.verification_status}
                      </Badge>
                      <Badge variant="info">
                        {ORGANIZATION_TYPE_LABELS[org.organization_type]}
                      </Badge>
                    </div>
                    <h2 className="font-editorial text-lg font-bold text-[#1F1D1A]">
                      {org.name}
                    </h2>
                    <p className="text-xs text-[#59544E]">
                      Rep: {org.authorized_rep_name} · {org.official_email} · {org.official_phone}
                    </p>
                    <p className="text-xs text-[#59544E]">
                      {org.address}, {org.city}, {org.district}, {org.state}
                    </p>
                    <p className="text-xs text-[#3D3934]">
                      Reg No: <strong>{org.registration_number}</strong> · License:{' '}
                      <strong>{org.license_number || 'N/A'}</strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {org.verification_status !== 'approved' && (
                      <AdminActionButton
                        label="Approve"
                        variant="primary"
                        payload={{
                          action: 'verify_organization',
                          organization_id: org.id,
                          status: 'approved',
                        }}
                      />
                    )}
                    {org.verification_status === 'pending' && (
                      <AdminActionButton
                        label="Reject"
                        variant="danger"
                        payload={{
                          action: 'verify_organization',
                          organization_id: org.id,
                          status: 'rejected',
                        }}
                      />
                    )}
                    {org.verification_status === 'approved' && (
                      <AdminActionButton
                        label="Suspend"
                        variant="danger"
                        payload={{
                          action: 'verify_organization',
                          organization_id: org.id,
                          status: 'suspended',
                        }}
                      />
                    )}
                  </div>
                </div>

                {org.signedDocs.length > 0 && (
                  <div className="border-t border-[#EFECE6] pt-2.5 flex flex-wrap gap-3">
                    {org.signedDocs.map((doc) =>
                      doc.url ? (
                        <a
                          key={doc.name}
                          href={doc.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded border border-[#C9C1B6] bg-[#FAF8F5] px-2.5 py-1 text-xs font-medium text-[#1F1D1A] hover:bg-[#F3EFE8]"
                        >
                          <FileText className="h-3.5 w-3.5 text-[#8B1E2B]" />
                          {doc.name}
                        </a>
                      ) : (
                        <span key={doc.name} className="text-xs text-[#59544E]">
                          {doc.name}
                        </span>
                      )
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
