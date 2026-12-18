import React from 'react';
import { createClient } from '@/lib/supabase/server';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { formatDateTime } from '@/lib/utils/cn';

export default async function AdminSettingsPage() {
  const supabase = await createClient();
  const { data: logs } = await supabase
    .from('admin_audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">
          Audit Logs &amp; Governance Settings
        </h1>
        <p className="text-sm text-[#59544E]">
          Single Super Admin model. All sensitive administrative actions are permanently logged.
        </p>
      </div>

      <Card>
        <CardHeader>
          <h2 className="font-editorial text-lg font-bold text-[#1F1D1A]">
            Administrative Audit Trail ({logs?.length ?? 0})
          </h2>
        </CardHeader>
        <CardContent>
          {!logs || logs.length === 0 ? (
            <p className="text-sm text-[#59544E]">No audit logs recorded yet.</p>
          ) : (
            <ul className="divide-y divide-[#EFECE6] text-xs">
              {logs.map((l) => (
                <li key={l.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <strong>{l.action}</strong> · {l.target_type}{' '}
                    {l.target_id ? `(${l.target_id})` : ''}
                  </span>
                  <span className="text-[#78726B]">{formatDateTime(l.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
