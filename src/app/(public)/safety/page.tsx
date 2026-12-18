import React from 'react';

export const metadata = { title: 'Safety & Medical Screening Notice' };

export default function SafetyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wider text-[#8B1E2B]">Safety</p>
        <h1 className="font-editorial text-3xl font-bold text-[#1F1D1A]">
          Medical Eligibility &amp; Safety Standards
        </h1>
      </div>
      <div className="rounded-lg border border-[#E3DDD4] bg-white p-6 space-y-4 text-sm leading-relaxed text-[#3D3934]">
        <p>
          HERO never automatically determines medical eligibility to donate or receive blood. Every prospective donor must undergo standard clinical screening, hemoglobin assessment, and infectious-disease testing conducted by licensed healthcare personnel at an authorized hospital, licensed blood bank, or approved camp.
        </p>
        <p>
          Self-reported donations confirmed by individuals are clearly distinguished from facility donations verified by an approved organization. Verified recognition badges or certificates are issued solely for organization-verified records.
        </p>
        <p>
          If you encounter suspicious requests, coercive behavior, or commercial solicitation of blood, please report the listing immediately using the report button on any record.
        </p>
      </div>
    </div>
  );
}
