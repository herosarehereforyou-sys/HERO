'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, CheckCircle2, Heart, Loader2, Pencil, Plus } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { DonationDisputeButton } from '@/components/donations/DonationDisputeButton';
import { ReportButton } from '@/components/common/ReportButton';
import {
  BLOOD_GROUPS,
  DONATION_VERIFICATION_LABELS,
  URGENCY_LABELS,
  type LocationOption,
} from '@/types/domain';
import type { BloodGroup, DonationVerificationStatus, RequestUrgency } from '@/types/database';
import { LocationSelector } from '@/components/common/LocationSelector';
import { ContactRevealButton } from '@/components/common/ContactRevealButton';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import {
  formatDateTime,
  futureIsoDateTime,
  localDateTimeToIso,
  toLocalDateTimeInput,
} from '@/lib/utils/cn';

interface RequestWithRelations {
  id: string;
  blood_group: BloodGroup;
  units_required: number;
  units_fulfilled: number;
  patient_reference: string | null;
  relationship_to_patient: 'self' | 'family' | 'friend' | 'other';
  hospital_name: string;
  hospital_address: string;
  landmark?: string | null;
  postal_code?: string | null;
  state: string;
  district: string;
  city: string;
  required_by: string;
  urgency: RequestUrgency;
  contact_number: string;
  additional_info: string | null;
  status: string;
  created_at: string;
  responses: {
    id: string;
    donor_user_id: string;
    status: string;
    message: string | null;
    share_contact_consent: boolean;
    created_at: string;
    donor_display_name?: string;
    donor_blood_group?: BloodGroup | null;
    donor_city?: string;
    donor_district?: string;
  }[];
  donations: {
    id: string;
    donor_user_id: string;
    units: number;
    verification_status: DonationVerificationStatus;
    thank_you_message: string | null;
  }[];
}

interface MyRequestsManagerProps {
  locations: LocationOption[];
  defaultPhone: string;
  defaultLocation: { state: string; district: string; city: string };
  requests: RequestWithRelations[];
}

export function MyRequestsManager({
  locations,
  defaultPhone,
  defaultLocation,
  requests,
}: MyRequestsManagerProps) {
  const router = useRouter();
  const [showCreate, setShowCreate] = useState(requests.length === 0);
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O+');
  const [units, setUnits] = useState('1');
  const [relationship, setRelationship] = useState<'self' | 'family' | 'friend' | 'other'>('family');
  const [patientRef, setPatientRef] = useState('');
  const [hospitalName, setHospitalName] = useState('');
  const [hospitalAddress, setHospitalAddress] = useState('');
  const [landmark, setLandmark] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [loc, setLoc] = useState(defaultLocation);
  const [requiredBy, setRequiredBy] = useState(() => futureIsoDateTime(24));
  const [urgency, setUrgency] = useState<RequestUrgency>('urgent');
  const [contactNumber, setContactNumber] = useState(defaultPhone);
  const [additionalInfo, setAdditionalInfo] = useState('');
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Donation confirmation modal/inline state
  const [confirmTarget, setConfirmTarget] = useState<{
    requestId: string;
    donorUserId: string;
  } | null>(null);
  const [thankYouMsg, setThankYouMsg] = useState(
    "Thank you for being someone's HERO. Your contribution made a difference."
  );
  const [confirmUnits, setConfirmUnits] = useState('1');
  const [confirming, setConfirming] = useState(false);
  const [busyRequestId, setBusyRequestId] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [editingReqId, setEditingReqId] = useState<string | null>(null);
  const [editHospitalName, setEditHospitalName] = useState('');
  const [editHospitalAddress, setEditHospitalAddress] = useState('');
  const [editLandmark, setEditLandmark] = useState('');
  const [editPostalCode, setEditPostalCode] = useState('');
  const [editLoc, setEditLoc] = useState(defaultLocation);
  const [editUnits, setEditUnits] = useState('1');
  const [editUrgency, setEditUrgency] = useState<RequestUrgency>('urgent');
  const [editRequiredBy, setEditRequiredBy] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAdditionalInfo, setEditAdditionalInfo] = useState('');
  const [editSaving, setEditSaving] = useState(false);

  async function handleCreateRequest(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setFormError(null);
    try {
      const res = await fetch('/api/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          blood_group: bloodGroup,
          units_required: Number(units),
          patient_reference: patientRef,
          relationship_to_patient: relationship,
          hospital_name: hospitalName,
          hospital_address: hospitalAddress,
          landmark,
          postal_code: postalCode,
          state: loc.state,
          district: loc.district,
          city: loc.city,
          required_by: localDateTimeToIso(requiredBy),
          urgency,
          contact_number: contactNumber,
          additional_info: additionalInfo,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFormError(json.error || 'Could not create blood request.');
        return;
      }
      setHospitalName('');
      setHospitalAddress('');
      setLandmark('');
      setPostalCode('');
      setUnits('1');
      setUrgency('urgent');
      setPatientRef('');
      setAdditionalInfo('');
      setShowCreate(false);
      router.refresh();
    } catch {
      setFormError('Network error creating request.');
    } finally {
      setCreating(false);
    }
  }

  async function handleStatusChange(requestId: string, status: 'cancelled' | 'fulfilled') {
    setBusyRequestId(requestId);
    setActionMsg(null);
    try {
      const supabase = createClient();
      const { data: updatedReq, error } = await supabase
        .from('blood_requests')
        .update({ status })
        .eq('id', requestId)
        .select('id')
        .maybeSingle();
      if (error) {
        setActionMsg({ text: error.message, ok: false });
      } else if (!updatedReq) {
        setActionMsg({
          text: 'Update could not be applied. Your account may be suspended or this request is unavailable.',
          ok: false,
        });
      } else {
        setActionMsg({ text: `Request marked as ${status}.`, ok: true });
        router.refresh();
      }
    } catch {
      setActionMsg({ text: 'Failed to update request status.', ok: false });
    } finally {
      setBusyRequestId(null);
    }
  }

  async function handleAcceptResponse(responseId: string) {
    setBusyRequestId(responseId);
    setActionMsg(null);
    try {
      const supabase = createClient();
      const { data: updatedResp, error } = await supabase
        .from('request_responses')
        .update({ status: 'accepted' })
        .eq('id', responseId)
        .select('id')
        .maybeSingle();
      if (error) {
        setActionMsg({ text: error.message, ok: false });
      } else if (!updatedResp) {
        setActionMsg({
          text: 'Could not accept offer. Your account may be suspended or the offer is unavailable.',
          ok: false,
        });
      } else {
        setActionMsg({
          text: 'Donor offer accepted. Coordinate directly via phone or WhatsApp.',
          ok: true,
        });
        router.refresh();
      }
    } catch {
      setActionMsg({ text: 'Failed to accept donor offer.', ok: false });
    } finally {
      setBusyRequestId(null);
    }
  }

  function startEdit(req: RequestWithRelations) {
    setEditingReqId(req.id);
    setEditHospitalName(req.hospital_name);
    setEditHospitalAddress(req.hospital_address);
    setEditLandmark(req.landmark ?? '');
    setEditPostalCode(req.postal_code ?? '');
    setEditLoc({ state: req.state, district: req.district, city: req.city });
    setEditUnits(String(req.units_required));
    setEditUrgency(req.urgency);
    setEditRequiredBy(toLocalDateTimeInput(req.required_by));
    setEditPhone(req.contact_number);
    setEditAdditionalInfo(req.additional_info ?? '');
    setActionMsg(null);
  }

  async function handleSaveEdit(e: React.FormEvent, req: RequestWithRelations) {
    e.preventDefault();
    setEditSaving(true);
    setActionMsg(null);
    try {
      const res = await fetch(`/api/requests/${req.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          units_required: Number(editUnits),
          hospital_name: editHospitalName,
          hospital_address: editHospitalAddress,
          landmark: editLandmark,
          postal_code: editPostalCode,
          district: editLoc.district,
          city: editLoc.city,
          required_by: localDateTimeToIso(editRequiredBy),
          urgency: editUrgency,
          contact_number: editPhone,
          additional_info: editAdditionalInfo,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setActionMsg({ text: json.error || 'Could not update request.', ok: false });
      } else {
        setEditingReqId(null);
        setActionMsg({ text: 'Blood request updated.', ok: true });
        router.refresh();
      }
    } catch {
      setActionMsg({ text: 'Network error updating request.', ok: false });
    } finally {
      setEditSaving(false);
    }
  }

  async function handleConfirmReceived(e: React.FormEvent) {
    e.preventDefault();
    if (!confirmTarget) return;
    setConfirming(true);
    setActionMsg(null);
    try {
      const res = await fetch('/api/donations/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'recipient_confirm',
          request_id: confirmTarget.requestId,
          donor_user_id: confirmTarget.donorUserId,
          units: Number(confirmUnits),
          thank_you_message: thankYouMsg,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setActionMsg({ text: json.error || 'Failed to confirm donation.', ok: false });
      } else {
        setActionMsg({
          text: 'Donation confirmed and appreciation message sent to the donor.',
          ok: true,
        });
        setConfirmTarget(null);
        router.refresh();
      }
    } catch {
      setActionMsg({ text: 'Network error confirming donation.', ok: false });
    } finally {
      setConfirming(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl font-bold text-[#1F1D1A]">
            Blood Requests &amp; Donor Confirmations
          </h1>
          <p className="text-sm text-[#59544E]">
            Create requests for yourself or loved ones, coordinate with interested donors, and confirm when blood is received.
          </p>
        </div>
        <Button type="button" onClick={() => setShowCreate((v) => !v)}>
          <Plus className="h-4 w-4" />
          {showCreate ? 'Hide Request Form' : 'New Blood Request'}
        </Button>
      </div>

      {actionMsg && (
        <div
          className={`rounded-md border p-3 text-sm ${
            actionMsg.ok
              ? 'border-[#BBDAC7] bg-[#EAF4EE] text-[#1F6E4A]'
              : 'border-[#E6C5BF] bg-[#FBEAE7] text-[#9E2A2B]'
          }`}
        >
          {actionMsg.text}
        </div>
      )}

      {showCreate && (
        <Card>
          <CardHeader>
            <h2 className="font-editorial text-lg font-bold text-[#1F1D1A]">
              Create a Blood Request
            </h2>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateRequest} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                    Blood Group Required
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
                    max={20}
                    required
                    value={units}
                    onChange={(e) => setUnits(e.target.value)}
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
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                    Requesting For
                  </label>
                  <Select
                    value={relationship}
                    onChange={(e) =>
                      setRelationship(e.target.value as 'self' | 'family' | 'friend' | 'other')
                    }
                  >
                    <option value="self">Myself</option>
                    <option value="family">Family Member</option>
                    <option value="friend">Friend</option>
                    <option value="other">Other Authorized Person</option>
                  </Select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                    Hospital / Licensed Blood Bank Name
                  </label>
                  <Input
                    required
                    placeholder="e.g. NEIGRIHMS / Civil Hospital Shillong"
                    value={hospitalName}
                    onChange={(e) => setHospitalName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                    Patient Reference (Private, never shown publicly)
                  </label>
                  <Input
                    placeholder="Optional ward/patient reference"
                    value={patientRef}
                    onChange={(e) => setPatientRef(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                  Hospital Address
                </label>
                <Input
                  required
                  placeholder="Full hospital address or campus wing"
                  value={hospitalAddress}
                  onChange={(e) => setHospitalAddress(e.target.value)}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                    Landmark (Optional)
                  </label>
                  <Input
                    placeholder="e.g. Opposite State Library"
                    value={landmark}
                    onChange={(e) => setLandmark(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                    Postal Code (Optional)
                  </label>
                  <Input
                    placeholder="e.g. 793001"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                  />
                </div>
              </div>

              <LocationSelector
                locations={locations}
                stateValue={loc.state}
                districtValue={loc.district}
                cityValue={loc.city}
                onChange={setLoc}
                required
                idPrefix="create-req"
              />

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                    Required Date &amp; Time
                  </label>
                  <Input
                    type="datetime-local"
                    required
                    value={requiredBy}
                    onChange={(e) => setRequiredBy(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                    Coordinator Phone (Shared only after donor interest)
                  </label>
                  <Input
                    type="tel"
                    required
                    value={contactNumber}
                    onChange={(e) => setContactNumber(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#59544E]">
                  Additional Information (Optional)
                </label>
                <Textarea
                  placeholder="Any blood bank counter timing or component note (do not put sensitive medical records here)"
                  value={additionalInfo}
                  onChange={(e) => setAdditionalInfo(e.target.value)}
                />
              </div>

              {formError && <p className="text-xs text-[#A61B2B]">{formError}</p>}

              <Button type="submit" disabled={creating}>
                {creating && <Loader2 className="h-4 w-4 animate-spin" />}
                Publish Blood Request
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Existing Requests & Donor Responses */}
      <div className="space-y-4">
        {requests.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-sm text-[#59544E]">
              You have not posted any blood requests yet.
            </CardContent>
          </Card>
        ) : (
          requests.map((req) => (
            <Card key={req.id}>
              <CardContent className="p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="brand">{req.blood_group}</Badge>
                      <Badge variant={req.urgency === 'critical' ? 'danger' : 'warning'}>
                        {URGENCY_LABELS[req.urgency]}
                      </Badge>
                      <Badge variant={req.status === 'fulfilled' ? 'success' : 'info'}>
                        {req.status.replace('_', ' ')}
                      </Badge>
                    </div>
                    <h3 className="font-editorial text-lg font-bold text-[#1F1D1A]">
                      {req.hospital_name}
                    </h3>
                    <p className="text-xs text-[#59544E]">
                      {req.city}, {req.district} · Required by {formatDateTime(req.required_by)} ·{' '}
                      <strong>
                        {req.units_fulfilled} / {req.units_required} unit(s) fulfilled
                      </strong>
                    </p>
                  </div>

                  {['active', 'partially_fulfilled'].includes(req.status) && (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={busyRequestId === req.id}
                        onClick={() => startEdit(req)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={busyRequestId === req.id}
                        onClick={() => handleStatusChange(req.id, 'fulfilled')}
                      >
                        {busyRequestId === req.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        Mark Fulfilled
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={busyRequestId === req.id}
                        onClick={() => handleStatusChange(req.id, 'cancelled')}
                      >
                        Cancel
                      </Button>
                    </div>
                  )}
                </div>

                {editingReqId === req.id && (
                  <form
                    onSubmit={(e) => handleSaveEdit(e, req)}
                    className="rounded-md border border-[#E3DDD4] bg-[#FAF8F5] p-4 space-y-3"
                  >
                    <p className="text-xs font-bold uppercase tracking-wider text-[#8B1E2B]">
                      Edit Active Blood Request
                    </p>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-[#59544E]">
                          Units Required
                        </label>
                        <Input
                          type="number"
                          min={Math.max(1, req.units_fulfilled)}
                          max={20}
                          required
                          value={editUnits}
                          onChange={(e) => setEditUnits(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-[#59544E]">
                          Urgency
                        </label>
                        <Select
                          value={editUrgency}
                          onChange={(e) => setEditUrgency(e.target.value as RequestUrgency)}
                        >
                          <option value="critical">Critical (Immediate)</option>
                          <option value="urgent">Urgent (Within 24h)</option>
                          <option value="standard">Standard</option>
                        </Select>
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-[#59544E]">
                          Required By
                        </label>
                        <Input
                          type="datetime-local"
                          required
                          value={editRequiredBy}
                          onChange={(e) => setEditRequiredBy(e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-[#59544E]">
                          Hospital Name
                        </label>
                        <Input
                          required
                          value={editHospitalName}
                          onChange={(e) => setEditHospitalName(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-[#59544E]">
                          Coordinator Phone
                        </label>
                        <Input
                          required
                          value={editPhone}
                          onChange={(e) => setEditPhone(e.target.value)}
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#59544E]">
                        Hospital Address
                      </label>
                      <Input
                        required
                        value={editHospitalAddress}
                        onChange={(e) => setEditHospitalAddress(e.target.value)}
                      />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-[#59544E]">
                          Landmark (Optional)
                        </label>
                        <Input
                          value={editLandmark}
                          onChange={(e) => setEditLandmark(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-[#59544E]">
                          Postal Code (Optional)
                        </label>
                        <Input
                          value={editPostalCode}
                          onChange={(e) => setEditPostalCode(e.target.value)}
                        />
                      </div>
                    </div>
                    <LocationSelector
                      locations={locations}
                      stateValue={editLoc.state}
                      districtValue={editLoc.district}
                      cityValue={editLoc.city}
                      onChange={setEditLoc}
                      required
                      idPrefix={`edit-req-${req.id}`}
                    />
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#59544E]">
                        Additional Info
                      </label>
                      <Textarea
                        value={editAdditionalInfo}
                        onChange={(e) => setEditAdditionalInfo(e.target.value)}
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button type="submit" size="sm" disabled={editSaving}>
                        {editSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        Save Changes
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditingReqId(null)}
                      >
                        Cancel Edit
                      </Button>
                    </div>
                  </form>
                )}

                <div className="border-t border-[#EFECE6] pt-3 space-y-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#59544E]">
                    Connected Donors ({req.responses.filter((r) => r.status !== 'withdrawn').length})
                  </p>
                  {req.responses.length === 0 ? (
                    <p className="text-xs text-[#59544E]">
                      No donors have responded yet. Share your request or check public donors in{' '}
                      <Link href="/find-donors" className="text-[#8B1E2B] underline">
                        Find Donors
                      </Link>
                      .
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {req.responses.map((resp) => {
                        const existingDonation = req.donations.find(
                          (d) => d.donor_user_id === resp.donor_user_id
                        );
                        const recipientAlreadyConfirmed =
                          existingDonation &&
                          [
                            'recipient_reported',
                            'both_confirmed',
                            'organization_verified',
                            'disputed',
                            'admin_reviewed',
                          ].includes(existingDonation.verification_status);

                        return (
                          <div
                            key={resp.id}
                            className="rounded-md border border-[#E3DDD4] bg-[#FAF8F5] p-3.5 space-y-2.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="text-xs">
                                <span className="font-semibold text-[#1F1D1A]">
                                  {resp.donor_display_name ?? `Donor Offer #${resp.id.slice(0, 8)}`}
                                  {resp.donor_blood_group ? ` (${resp.donor_blood_group})` : ''}
                                </span>{' '}
                                {resp.donor_city ? `· ${resp.donor_city} ` : ''}·{' '}
                                <span className="capitalize">{resp.status}</span>
                                {resp.message && (
                                  <p className="mt-1 text-[#4A453F]">&ldquo;{resp.message}&rdquo;</p>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                {existingDonation && (
                                  <Badge
                                    variant={
                                      existingDonation.verification_status === 'disputed'
                                        ? 'danger'
                                        : 'success'
                                    }
                                  >
                                    {existingDonation.verification_status === 'disputed' ? (
                                      <AlertTriangle className="h-3 w-3" />
                                    ) : (
                                      <CheckCircle2 className="h-3 w-3" />
                                    )}
                                    {DONATION_VERIFICATION_LABELS[existingDonation.verification_status]}
                                  </Badge>
                                )}
                                {existingDonation &&
                                  ['recipient_reported', 'donor_reported', 'both_confirmed'].includes(
                                    existingDonation.verification_status
                                  ) && <DonationDisputeButton donationId={existingDonation.id} />}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3">
                              {resp.status !== 'withdrawn' &&
                              ['active', 'partially_fulfilled'].includes(req.status) ? (
                                <ContactRevealButton
                                  contextType="request_response"
                                  contextId={resp.id}
                                  isAuthenticated={true}
                                  consentEnabled={resp.share_contact_consent}
                                  whatsappContext={{
                                    kind: 'blood_request_to_donor',
                                    bloodGroup: req.blood_group,
                                    hospitalName: req.hospital_name,
                                    city: req.city,
                                  }}
                                />
                              ) : (
                                <span className="text-xs text-[#59544E]">
                                  {resp.status === 'withdrawn'
                                    ? 'Offer withdrawn — contact sharing closed.'
                                    : 'Request closed — contact sharing ended.'}
                                </span>
                              )}

                              <div className="flex flex-wrap gap-2">
                                {resp.status === 'interested' &&
                                  !recipientAlreadyConfirmed &&
                                  ['active', 'partially_fulfilled'].includes(req.status) && (
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="secondary"
                                      disabled={busyRequestId === resp.id}
                                      onClick={() => handleAcceptResponse(resp.id)}
                                    >
                                      Accept Offer
                                    </Button>
                                  )}
                                {!recipientAlreadyConfirmed &&
                                  resp.status !== 'withdrawn' &&
                                  (['active', 'partially_fulfilled'].includes(req.status) ||
                                    (req.status === 'fulfilled' &&
                                      existingDonation?.verification_status === 'donor_reported')) && (
                                    <Button
                                      type="button"
                                      size="sm"
                                      onClick={() =>
                                        setConfirmTarget({
                                          requestId: req.id,
                                          donorUserId: resp.donor_user_id,
                                        })
                                      }
                                    >
                                      <Heart className="h-3.5 w-3.5" />
                                      I received blood from this donor
                                    </Button>
                                  )}
                                <ReportButton
                                  targetType="user"
                                  targetId={resp.donor_user_id}
                                  label="Report user"
                                />
                              </div>
                            </div>

                            {confirmTarget?.requestId === req.id &&
                              confirmTarget?.donorUserId === resp.donor_user_id && (
                                <form
                                  onSubmit={handleConfirmReceived}
                                  className="mt-2 rounded border border-[#DFBFC4] bg-white p-3 space-y-2.5"
                                >
                                  <p className="text-xs font-bold text-[#8B1E2B]">
                                    Confirm Received Donation &amp; Send Thank-You Note
                                  </p>
                                  <div className="grid gap-2 sm:grid-cols-3">
                                    <div>
                                      <label className="mb-1 block text-[11px] font-semibold text-[#59544E]">
                                        Units Received
                                      </label>
                                      <Input
                                        type="number"
                                        min={1}
                                        max={5}
                                        value={confirmUnits}
                                        onChange={(e) => setConfirmUnits(e.target.value)}
                                      />
                                    </div>
                                    <div className="sm:col-span-2">
                                      <label className="mb-1 block text-[11px] font-semibold text-[#59544E]">
                                        Thank-You Message
                                      </label>
                                      <Input
                                        value={thankYouMsg}
                                        onChange={(e) => setThankYouMsg(e.target.value)}
                                      />
                                    </div>
                                  </div>
                                  <div className="flex gap-2">
                                    <Button type="submit" size="sm" disabled={confirming}>
                                      {confirming && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                                      Confirm Donation
                                    </Button>
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => setConfirmTarget(null)}
                                    >
                                      Cancel
                                    </Button>
                                  </div>
                                </form>
                              )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
