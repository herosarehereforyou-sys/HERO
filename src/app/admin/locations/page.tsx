import React from 'react';
import { createClient } from '@/lib/supabase/server';
import { MEGHALAYA_LOCATIONS_FALLBACK } from '@/types/domain';
import { AdminLocationsClient } from '@/components/admin/AdminLocationsClient';

export default async function AdminLocationsPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from('locations')
    .select('id, state, district, city, is_active')
    .order('state')
    .order('district')
    .order('city');

  return <AdminLocationsClient locations={data && data.length > 0 ? data : MEGHALAYA_LOCATIONS_FALLBACK} />;
}
