-- HERO: Official Location Seed Migration
-- Initial State: Meghalaya, India (All 12 official districts and primary towns)

INSERT INTO public.locations (state, district, city, is_active) VALUES
  ('Meghalaya', 'East Khasi Hills', 'Shillong', TRUE),
  ('Meghalaya', 'East Khasi Hills', 'Sohra (Cherrapunji)', TRUE),
  ('Meghalaya', 'East Khasi Hills', 'Mawsynram', TRUE),
  ('Meghalaya', 'West Khasi Hills', 'Nongstoin', TRUE),
  ('Meghalaya', 'West Khasi Hills', 'Mawshynrut', TRUE),
  ('Meghalaya', 'South West Khasi Hills', 'Mawkyrwat', TRUE),
  ('Meghalaya', 'South West Khasi Hills', 'Ranikor', TRUE),
  ('Meghalaya', 'Eastern West Khasi Hills', 'Mairang', TRUE),
  ('Meghalaya', 'Eastern West Khasi Hills', 'Mawthadraishan', TRUE),
  ('Meghalaya', 'Ri-Bhoi', 'Nongpoh', TRUE),
  ('Meghalaya', 'Ri-Bhoi', 'Umsning', TRUE),
  ('Meghalaya', 'Ri-Bhoi', 'Byrnihat', TRUE),
  ('Meghalaya', 'East Jaintia Hills', 'Khliehriat', TRUE),
  ('Meghalaya', 'East Jaintia Hills', 'Sutnga', TRUE),
  ('Meghalaya', 'West Jaintia Hills', 'Jowai', TRUE),
  ('Meghalaya', 'West Jaintia Hills', 'Amlarem', TRUE),
  ('Meghalaya', 'East Garo Hills', 'Williamnagar', TRUE),
  ('Meghalaya', 'East Garo Hills', 'Samanda', TRUE),
  ('Meghalaya', 'West Garo Hills', 'Tura', TRUE),
  ('Meghalaya', 'West Garo Hills', 'Phulbari', TRUE),
  ('Meghalaya', 'West Garo Hills', 'Dadenggre', TRUE),
  ('Meghalaya', 'South Garo Hills', 'Baghmara', TRUE),
  ('Meghalaya', 'South Garo Hills', 'Chokpot', TRUE),
  ('Meghalaya', 'North Garo Hills', 'Resubelpara', TRUE),
  ('Meghalaya', 'North Garo Hills', 'Mendipathar', TRUE),
  ('Meghalaya', 'South West Garo Hills', 'Ampati', TRUE),
  ('Meghalaya', 'South West Garo Hills', 'Mahendraganj', TRUE)
ON CONFLICT (state, district, city) DO NOTHING;
