import React from 'react';

export const metadata = { title: 'Privacy Policy' };

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wider text-[#8B1E2B]">Governance</p>
        <h1 className="font-editorial text-3xl font-bold text-[#1F1D1A]">Privacy Policy</h1>
      </div>
      <div className="rounded-lg border border-[#E3DDD4] bg-white p-6 space-y-4 text-sm leading-relaxed text-[#3D3934]">
        <p>
          HERO enforces strict separation between public coordination details and private contact or patient data:
        </p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Public donor search displays only your chosen display name, blood group, district, city, availability, and (if consented) your recorded donation count.</li>
          <li>Private phone numbers, email addresses, home localities, and patient references are never exposed in public search results.</li>
          <li>Direct phone or WhatsApp contact is only revealed to authenticated users when explicit contact-sharing consent is active, and every access is logged.</li>
          <li>You may hide your donor profile, disable contribution history visibility, or delete your account at any time from Dashboard Settings.</li>
        </ul>
      </div>
    </div>
  );
}
