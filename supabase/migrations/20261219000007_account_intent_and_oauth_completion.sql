-- HERO Incremental Migration 007: Account Intent (Donor / Seeker / Both) & OAuth Profile Completion
-- Preserves all existing tables and data. Never overwrites existing user profiles on re-login.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS account_intent TEXT NOT NULL DEFAULT 'both'
    CHECK (account_intent IN ('donor', 'seeker', 'both')),
  ADD COLUMN IF NOT EXISTS profile_completed BOOLEAN NOT NULL DEFAULT FALSE;

-- Mark existing profiles that already have phone details as completed
UPDATE public.profiles
SET profile_completed = TRUE
WHERE phone IS NOT NULL AND TRIM(phone) <> '';

-- Update handle_new_user trigger to support account_intent, date_of_birth, locality,
-- profile_completed, and optional initial donor_profiles creation while preserving ON CONFLICT DO NOTHING.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name TEXT;
  v_display_name TEXT;
  v_intent TEXT;
  v_dob DATE;
  v_blood_group TEXT;
  v_completed BOOLEAN;
BEGIN
  v_full_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'name'), ''),
    split_part(COALESCE(NEW.email, 'HERO Member'), '@', 1)
  );
  v_display_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'display_name'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'name'), ''),
    v_full_name
  );
  v_intent := COALESCE(NEW.raw_user_meta_data ->> 'account_intent', 'both');
  IF v_intent NOT IN ('donor', 'seeker', 'both') THEN
    v_intent := 'both';
  END IF;

  BEGIN
    v_dob := NULLIF(TRIM(NEW.raw_user_meta_data ->> 'date_of_birth'), '')::DATE;
  EXCEPTION WHEN OTHERS THEN
    v_dob := NULL;
  END;

  v_completed := (NEW.raw_user_meta_data ->> 'profile_completed') = 'true';

  INSERT INTO public.profiles (
    id,
    full_name,
    display_name,
    email,
    phone,
    date_of_birth,
    state,
    district,
    city,
    locality,
    role,
    account_intent,
    profile_completed,
    terms_accepted_at,
    privacy_accepted_at
  ) VALUES (
    NEW.id,
    v_full_name,
    v_display_name,
    COALESCE(NEW.email, ''),
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'phone'), ''),
    v_dob,
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'state'), ''), 'Meghalaya'),
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'district'), ''), 'East Khasi Hills'),
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'city'), ''), 'Shillong'),
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'locality'), ''),
    'individual',
    v_intent,
    v_completed,
    CASE WHEN (NEW.raw_user_meta_data ->> 'terms_accepted') = 'true' THEN NOW() ELSE NULL END,
    CASE WHEN (NEW.raw_user_meta_data ->> 'terms_accepted') = 'true' THEN NOW() ELSE NULL END
  )
  ON CONFLICT (id) DO NOTHING;

  v_blood_group := NULLIF(TRIM(NEW.raw_user_meta_data ->> 'blood_group'), '');
  IF v_intent IN ('donor', 'both')
     AND v_blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-') THEN
    INSERT INTO public.donor_profiles (
      user_id,
      display_name,
      blood_group,
      state,
      district,
      city,
      locality,
      availability,
      public_listing_consent,
      contact_sharing_consent
    ) VALUES (
      NEW.id,
      v_display_name,
      v_blood_group,
      COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'state'), ''), 'Meghalaya'),
      COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'district'), ''), 'East Khasi Hills'),
      COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'city'), ''), 'Shillong'),
      NULLIF(TRIM(NEW.raw_user_meta_data ->> 'locality'), ''),
      'available',
      TRUE,
      TRUE
    )
    ON CONFLICT (user_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;
