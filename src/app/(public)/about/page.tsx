import React from 'react';

export const metadata = { title: 'About HERO' };

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wider text-[#8B1E2B]">About HERO</p>
        <h1 className="font-editorial text-3xl font-bold text-[#1F1D1A]">
          Be Someone&apos;s Hero — A Community Network for Meghalaya
        </h1>
      </div>
      <div className="rounded-lg border border-[#E3DDD4] bg-white p-6 space-y-4 text-sm leading-relaxed text-[#3D3934]">
        <p>
          HERO (One Donation. One Connection. A Difference That Matters.) is a community-based blood donation coordination platform launching across Meghalaya, India, with an architecture designed to expand seamlessly across Indian states.
        </p>
        <p>
          HERO connects people seeking blood for patients, voluntary blood donors, verified hospitals and licensed blood banks, and organizations conducting blood donation camps.
        </p>
        <h2 className="font-editorial text-lg font-bold text-[#1F1D1A] pt-2">
          What HERO Is Not
        </h2>
        <ul className="list-disc pl-5 space-y-1">
          <li>HERO is not a blood bank or storage facility.</li>
          <li>HERO is not a hospital management system or medical testing platform.</li>
          <li>HERO is strictly non-commercial and is never a blood-selling marketplace.</li>
          <li>HERO is not an emergency medical dispatch service.</li>
        </ul>
        <p>
          All medical screening, compatibility cross-matching, blood collection, testing, and transfusion remain solely the responsibility of licensed healthcare professionals and authorized facilities.
        </p>
      </div>
    </div>
  );
}
