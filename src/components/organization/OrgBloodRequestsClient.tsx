'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Plus } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { orgBloodRequirementSchema } from '@/lib/validation/schemas';
import type { OrganizationRow } from '@/lib/auth/session';
import type { BloodGroup, Database, RequestUrgency } from '@/types/database';
import { BLOOD_GROUPS, URGENCY_LABELS, type LocationOption } from '@/types/domain';
import { LocationSelector } from '@/components/common/LocationSelector';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { formatDate, futureIsoDate } from '@/lib/utils/cn';

type OrgRequestRow = Database['public']['Tables']['organization_requests']['Row'];

export function OrgBloodRequestsClient({
  org,
  locations,
  requests,
}: {
  org: OrganizationRow;
  locations: LocationOption[];
  requests: OrgRequestRow[];
}) {
  const router = useRouter();
  const isApproved = org.verification_status === 'approved';
  const [showForm, setShowForm] = useState(false);
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O+');
  const [units, setUnits] = useState('2');
  const [facilityName, setFacilityName] = useState(org.name);
  const [loc, setLoc] = useState({ state: org.state, district: org.district, city: org.city });
  const [requiredDate, setRequiredDate] = useState(() => futureIsoDate(2));
  const [urgency, setUrgency] = useState<RequestUrgency>('urgent');
  const [instructions, setInstructions] = useState(
    `Report to Blood Bank reception at ${org.name} or call ${org.official_phone}.`
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    if (!isApproved) return;
    setError(null);

    const parsed = orgBloodRequirementSchema.safeParse({
      blood_group: bloodGroup,
      units_required: units,
      facility_name: facilityName,
      state: loc.state,
      district: loc.district,
      city: loc.city,
      required_date: requiredDate,
      urgency,
      contact_instructions: instructions,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check requirement details.');
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const { error: insErr } = await supabase.from('organization_requests').insert({
        organization_id: org.id,
        blood_group: parsed.data.blood_group as BloodGroup,
        units_required: parsed.data.units_required,
        facility_name: parsed.data.facility_name,
        state: parsed.data.state,
        district: parsed.data.district,
        city: parsed.data.city,
        required_date: parsed.data.required_date,
        urgency: parsed.data.urgency,
        contact_instructions: parsed.data.contact_instructions,
      });
      if (insErr) {
        setError(insErr.message);
      } else {
        setShowForm(false);
        router.refresh();
      }
    } catch {
      setError('Failed to publish blood requirement.');
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(id: string, status: 'fulfilled' | 'cancelled') {
    setError(null);
    setSaving(true);
    try {
      const supabase = createClient();
      const { data: updatedReq, error: updErr } = await supabase
        .from('organization_requests')
        .update({ status })
        .eq('id', id)
        .select('id')
        .maybeSingle();
      if (updErr) {
        setError(updErr.message);
      } else if (!updatedReq) {
        setError('Could not update requirement (account may be suspended or record missing).');
      } else {
        router.refresh();
      }
    } catch {
      setError('Failed to update status.');
    } finally {
      setSaving(false);
    }
  }

  async function incrementUnitsFulfilled(req: OrgRequestRow) {
    setError(null);
    setSaving(true);
    try {
      const nextUnits = Math.min(req.units_required, req.units_fulfilled + 1);
      const nextStatus =
        nextUnits >= req.units_required ? 'fulfilled' : 'partially_fulfilled';
      const supabase = createClient();
      const { data: updatedReq, error: updErr } = await supabase
        .from('organization_requests')
        .update({ units_fulfilled: nextUnits, status: nextStatus })
        .eq('id', req.id)
        .select('id')
        .maybeSingle();
      if (updErr) {
        setError(updErr.message);
      } else if (!updatedReq) {
        setError('Could not update units fulfilled (account may be suspended or record missing).');
      } else {
        router.refresh();
      }
    } catch {
      setError('Failed to update fulfilled units.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">
            Facility Blood Requirements
          </h1>
          <p className="text-sm text-[#59544E]">
            Publish specific blood group shortages independently of your general voluntary donor acceptance listing.
          </p>
        </div>
        <Button
          type="button"
          disabled={!isApproved}
          onClick={() => setShowForm((v) => !v)}
        >
          <Plus className="h-4 w-4" />
          Publish Requirement
        </Button>
      </div>

      {showForm && isApproved && (
        <Card>
          <CardHeader>
            <h2 className="font-editorial text-lg font-bold text-[#1F1D1A]">
              New Blood Requirement
            </h2>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePublish} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                    Blood Group
                  </label>
                  <Select
                    value={bloodGroup}
                    onChange={(e) => setBloodGroup(e.target.value as BloodGroup)}
                  >
                    {BLOOD_GROUPS.map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                    Units Required
                  </label>
                  <Input
                    type="number"
                    min={1}
                    max={100}
                    required
                    value={units}
                    onChange={(e) => setUnits(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                    Required Date
                  </label>
                  <Input
                    type="date"
                    required
                    value={requiredDate}
                    onChange={(e) => setRequiredDate(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                    Urgency
                  </label>
                  <Select
                    value={urgency}
                    onChange={(e) => setUrgency(e.target.value as RequestUrgency)}
                  >
                    <option value="critical">Critical</option>
                    <option value="urgent">Urgent</option>
                    <option value="standard">Standard</option>
                  </Select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                  Facility Name
                </label>
                <Input
                  required
                  value={facilityName}
                  onChange={(e) => setFacilityName(e.target.value)}
                />
              </div>

              <LocationSelector
                locations={locations}
                stateValue={loc.state}
                districtValue={loc.district}
                cityValue={loc.city}
                onChange={setLoc}
                required
                idPrefix="org-req"
              />

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                  Contact Instructions
                </label>
                <Textarea
                  required
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                />
              </div>

              {error && <p className="text-xs text-[#A61B2B]">{error}</p>}
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Publish Blood Requirement
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="space-y-3">
        {requests.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-sm text-[#59544E]">
              No blood requirements published yet.
            </CardContent>
          </Card>
        ) : (
          requests.map((req) => (
            <Card key={req.id}>
              <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant="brand">{req.blood_group}</Badge>
                    <Badge variant={req.urgency === 'critical' ? 'danger' : 'warning'}>
                      {URGENCY_LABELS[req.urgency]}
                    </Badge>
                    <Badge variant="neutral">{req.status}</Badge>
                  </div>
                  <p className="text-sm font-semibold text-[#1F1D1A]">
                    {req.facility_name} · {req.units_fulfilled}/{req.units_required} units
                  </p>
                  <p className="text-xs text-[#59544E]">
                    {req.city}, {req.district} · Needed by {formatDate(req.required_date)}
                  </p>
                </div>
                {['active', 'partially_fulfilled'].includes(req.status) && (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={saving}
                      onClick={() => incrementUnitsFulfilled(req)}
                    >
                      +1 Unit Fulfilled
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={saving}
                      onClick={() => updateStatus(req.id, 'fulfilled')}
                    >
                      Mark Fulfilled
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={saving}
                      onClick={() => updateStatus(req.id, 'cancelled')}
                    >
                      Cancel
                    </Button>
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
