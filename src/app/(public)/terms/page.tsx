import React from 'react';

export const metadata = { title: 'Terms of Use' };

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wider text-[#8B1E2B]">Governance</p>
        <h1 className="font-editorial text-3xl font-bold text-[#1F1D1A]">Terms of Use</h1>
      </div>
      <div className="rounded-lg border border-[#E3DDD4] bg-white p-6 space-y-4 text-sm leading-relaxed text-[#3D3934]">
        <p>
          By creating an account on HERO, you agree to use the network strictly for voluntary, non-commercial blood donation coordination in good faith.
        </p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Buying, selling, or soliciting financial compensation for blood is strictly prohibited and results in immediate account suspension.</li>
          <li>Organizations must hold valid healthcare/blood bank authorization to appear as verified collection facilities.</li>
          <li>False donation claims or fraudulent blood requests may be disputed, audited, and removed by platform administrators.</li>
        </ul>
      </div>
    </div>
  );
}
