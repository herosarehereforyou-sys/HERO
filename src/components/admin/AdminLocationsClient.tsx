'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Plus } from 'lucide-react';
import type { LocationOption } from '@/types/domain';
import { AdminActionButton } from '@/components/admin/AdminActionButton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';

export function AdminLocationsClient({ locations }: { locations: LocationOption[] }) {
  const router = useRouter();
  const [state, setState] = useState('Meghalaya');
  const [district, setDistrict] = useState('');
  const [city, setCity] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add_location',
          state,
          district,
          city,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || 'Could not add location.');
      } else {
        setDistrict('');
        setCity('');
        router.refresh();
      }
    } catch {
      setError('Network error adding location.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">
          Location Management (States, Districts &amp; Cities)
        </h1>
          <p className="text-sm text-[#59544E]">
            Manage Meghalaya districts and cities dynamically, and stage additional Indian states in the database for future expansion.
          </p>
      </div>

      <Card>
        <CardHeader>
          <h2 className="font-editorial text-lg font-bold text-[#1F1D1A]">Add Location Entry</h2>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAdd} className="grid gap-3 sm:grid-cols-4 items-end">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">State</label>
              <Input required value={state} onChange={(e) => setState(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">District</label>
              <Input
                required
                placeholder="e.g. Kamrup Metropolitan"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#59544E]">City / Town</label>
              <Input
                required
                placeholder="e.g. Guwahati"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Add Location
            </Button>
          </form>
          {error && <p className="mt-2 text-xs text-[#A61B2B]">{error}</p>}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E3DDD4] bg-[#FAF8F5] text-[#59544E]">
              <tr>
                <th className="px-4 py-3 font-semibold">State</th>
                <th className="px-4 py-3 font-semibold">District</th>
                <th className="px-4 py-3 font-semibold">City / Town</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE6]">
              {locations.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-2.5">{l.state}</td>
                  <td className="px-4 py-2.5 font-medium">{l.district}</td>
                  <td className="px-4 py-2.5">{l.city}</td>
                  <td className="px-4 py-2.5">
                    <Badge variant={l.is_active ? 'success' : 'neutral'}>
                      {l.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <AdminActionButton
                      label={l.is_active ? 'Disable' : 'Enable'}
                      variant="ghost"
                      payload={{
                        action: 'toggle_location',
                        location_id: l.id,
                        is_active: !l.is_active,
                      }}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
