import React from 'react';
import Link from 'next/link';
import { FileText } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { AdminActionButton } from '@/components/admin/AdminActionButton';
import { AdminDecisionForm } from '@/components/admin/AdminDecisionForm';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ORGANIZATION_TYPE_LABELS } from '@/types/domain';
import type { VerificationStatus } from '@/types/database';

const PAGE_SIZE = 25;
const VALID_STATUSES: VerificationStatus[] = ['pending', 'approved', 'rejected', 'suspended'];

export default async function AdminOrganizationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const rawQ = (sp.q ?? '').trim();
  const q = rawQ.replace(/[,()*%\\]/g, '').trim();
  const statusFilter = VALID_STATUSES.includes(sp.status as VerificationStatus)
    ? (sp.status as VerificationStatus)
    : undefined;
  const page = Math.max(1, Number.parseInt(sp.page ?? '1', 10) || 1);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const supabase = await createClient();
  let query = supabase
    .from('organizations')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(from, to);

  if (statusFilter) {
    query = query.eq('verification_status', statusFilter);
  }
  if (q) {
    query = query.or(`name.ilike.%${q}%,city.ilike.%${q}%,registration_number.ilike.%${q}%`);
  }

  const { data: orgs, count } = await query;
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));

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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">
            Organizations &amp; Verification Queue
          </h1>
          <p className="text-sm text-[#59544E]">
            Review submitted registration details and supporting documents before approving facilities ({count ?? 0} total).
          </p>
        </div>
        <form method="GET" className="flex flex-wrap gap-2">
          {statusFilter && <input type="hidden" name="status" value={statusFilter} />}
          <Input
            name="q"
            defaultValue={q}
            placeholder="Search facility, city, or reg no..."
            className="w-64"
          />
          <Button type="submit" size="sm">
            Search
          </Button>
        </form>
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        <Link
          href="/admin/organizations"
          className={`rounded-md px-3 py-1.5 font-semibold border ${
            !statusFilter
              ? 'border-[#8B1E2B] bg-[#F9ECEE] text-[#8B1E2B]'
              : 'border-[#C9C1B6] bg-white text-[#59544E]'
          }`}
        >
          All
        </Link>
        {VALID_STATUSES.map((st) => (
          <Link
            key={st}
            href={`/admin/organizations?status=${st}${q ? `&q=${encodeURIComponent(q)}` : ''}`}
            className={`rounded-md px-3 py-1.5 font-semibold capitalize border ${
              statusFilter === st
                ? 'border-[#8B1E2B] bg-[#F9ECEE] text-[#8B1E2B]'
                : 'border-[#C9C1B6] bg-white text-[#59544E]'
            }`}
          >
            {st}
          </Link>
        ))}
      </div>

      <div className="space-y-4">
        {orgsWithSignedDocs.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-sm text-[#59544E]">
              No organizations matching this filter.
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
                    {org.verification_notes && (
                      <p className="text-xs text-[#1F6E4A]">Note: {org.verification_notes}</p>
                    )}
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

                <div className="border-t border-[#EFECE6] pt-2.5">
                  <AdminDecisionForm
                    endpoint="/api/admin/actions"
                    basePayload={{
                      action: 'verify_organization',
                      organization_id: org.id,
                    }}
                    statusKey="status"
                    statusOptions={[
                      { value: 'approved', label: 'Approve' },
                      { value: 'rejected', label: 'Reject' },
                      { value: 'suspended', label: 'Suspend' },
                      { value: 'pending', label: 'Keep Pending' },
                    ]}
                    notesKey="notes"
                    notesPlaceholder="Verification review note for org..."
                    submitLabel="Apply With Note"
                    variant="secondary"
                  />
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

      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-[#E3DDD4] pt-4 text-xs text-[#59544E]">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <Link
                href={`/admin/organizations?${new URLSearchParams({
                  ...(statusFilter ? { status: statusFilter } : {}),
                  ...(q ? { q } : {}),
                  page: String(page - 1),
                })}`}
                className="rounded border border-[#C9C1B6] bg-white px-3 py-1.5 font-semibold text-[#1F1D1A] hover:bg-[#F3EFE8]"
              >
                Previous
              </Link>
            )}
            {page < totalPages && (
              <Link
                href={`/admin/organizations?${new URLSearchParams({
                  ...(statusFilter ? { status: statusFilter } : {}),
                  ...(q ? { q } : {}),
                  page: String(page + 1),
                })}`}
                className="rounded border border-[#C9C1B6] bg-white px-3 py-1.5 font-semibold text-[#1F1D1A] hover:bg-[#F3EFE8]"
              >
                Next
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
