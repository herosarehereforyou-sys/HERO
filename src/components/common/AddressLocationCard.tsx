import React from 'react';
import { MapPin, MessageSquare } from 'lucide-react';

interface AddressLocationCardProps {
  name?: string;
  address: string;
  landmark?: string | null;
  city: string;
  district: string;
  state: string;
  postalCode?: string | null;
  showWhatsappLocationNote?: boolean;
}

export function AddressLocationCard({
  name,
  address,
  landmark,
  city,
  district,
  state,
  postalCode,
  showWhatsappLocationNote = true,
}: AddressLocationCardProps) {
  return (
    <div className="rounded-lg border border-[#E3DDD4] bg-[#FAF8F5] p-4 space-y-2.5">
      <div className="flex items-start gap-2.5">
        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#8B1E2B]" />
        <div className="text-sm space-y-0.5">
          {name && <p className="font-semibold text-[#1F1D1A]">{name}</p>}
          <p className="text-[#3D3934]">{address}</p>
          {landmark && (
            <p className="text-xs text-[#59544E]">Landmark: {landmark}</p>
          )}
          <p className="text-xs text-[#59544E]">
            {city}, {district}, {state}
            {postalCode ? ` – ${postalCode}` : ''}
          </p>
        </div>
      </div>

      {showWhatsappLocationNote && (
        <div className="flex items-start gap-2 rounded border border-[#E3DDD4] bg-white px-3 py-2 text-xs text-[#4A453F]">
          <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1F6E4A]" />
          <span>
            You can share your hospital address or current location directly through WhatsApp.
          </span>
        </div>
      )}
    </div>
  );
}
