-- =============================================================================
-- PartPing — Phase 2 seed (SYNTHETIC DEMONSTRATION DATA)
--
-- FICTIONAL DATASET. Organization names, contacts, stock quantities and prices
-- are invented for demonstration purposes. Nothing here represents a verified
-- real supplier. Industrial areas are real places around Nagpur, India.
--
-- Idempotent: every insert uses fixed UUIDs with ON CONFLICT (id) DO NOTHING,
-- so the script can be re-run safely.
--
-- Usage (after migrations 0001 + 0002):
--   psql "$SUPABASE_DB_URL" -f database/seed/seed.sql
-- =============================================================================

begin;

-- ---------------------------------------------------------------------------
-- 12 synthetic organizations: 4 factories, 5 dealers, 3 repair shops
-- ---------------------------------------------------------------------------
insert into public.organizations
  (id, name, organization_type, industrial_area, address, latitude, longitude, contact_name, contact_phone, contact_email, verification_status)
values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'Nagpur Metalworks Pvt Ltd', 'factory', 'Hingna MIDC', 'Plot 42, Hingna MIDC, Nagpur 440016', 21.1380, 79.0480, 'Rajesh Deshmukh', '+91-71222-10001', 'plant@nagpurmetalworks.example', 'verified'),
  ('aaaaaaaa-0000-4000-8000-000000000002', 'Vidarbha Packaging Industries', 'factory', 'Butibori MIDC', 'Plot 7, Butibori MIDC, Nagpur 441108', 21.0430, 79.0230, 'Meenal Kalambe', '+91-71222-10002', 'maintenance@vidarbhapack.example', 'verified'),
  ('aaaaaaaa-0000-4000-8000-000000000003', 'Deccan Auto Components Ltd', 'factory', 'MIHAN SEZ', 'Unit 15, MIHAN SEZ, Nagpur 441108', 21.0600, 79.0460, 'Arvind Charde', '+91-71222-10003', 'stores@deccanauto.example', 'unverified'),
  ('aaaaaaaa-0000-4000-8000-000000000004', 'Kanhan Agro Processing', 'factory', 'Kalmeshwar MIDC', 'Shed 3, Kalmeshwar MIDC, Nagpur 441501', 21.2360, 78.8730, 'Sunita Wankhede', '+91-71222-10004', 'plant@kanhanagro.example', 'unverified'),
  ('aaaaaaaa-0000-4000-8000-000000000005', 'Hingna Bearing House', 'dealer', 'Hingna MIDC', 'Shop 11, Bharat Nagar, Hingna Road, Nagpur 440016', 21.1350, 79.0520, 'Imran Sheikh', '+91-71222-10005', 'sales@hingnabearing.example', 'verified'),
  ('aaaaaaaa-0000-4000-8000-000000000006', 'Butibori Industrial Supplies', 'dealer', 'Butibori MIDC', 'Gat 21, Butibori MIDC, Nagpur 441108', 21.0480, 79.0290, 'Prakash Bhoyar', '+91-71222-10006', 'info@butiborisupplies.example', 'verified'),
  ('aaaaaaaa-0000-4000-8000-000000000007', 'MIHAN Power Transmission Co', 'dealer', 'MIHAN SEZ', 'Warehouse 8, MIHAN SEZ, Nagpur 441108', 21.0550, 79.0520, 'Kavita Raut', '+91-71222-10007', 'orders@mihanpt.example', 'unverified'),
  ('aaaaaaaa-0000-4000-8000-000000000008', 'Sitabuldi Industrial Trading', 'dealer', 'Sitabuldi', 'Cotton Market Road, Sitabuldi, Nagpur 440012', 21.1450, 79.0760, 'Nitin Gandhi', '+91-71222-10008', 'nitin@sitabulditrading.example', 'verified'),
  ('aaaaaaaa-0000-4000-8000-000000000009', 'Nagpur Electricals & Automation', 'dealer', 'Jaripatka', '25, Jaripatka Ring Road, Nagpur 440013', 21.1820, 79.0860, 'Farhan Ali', '+91-71222-10009', 'sales@ngelectricals.example', 'unverified'),
  ('aaaaaaaa-0000-4000-8000-000000000010', 'Ajni Machine Repair Works', 'repair_shop', 'Ajni', 'Ajni Railway Colony Road, Nagpur 440015', 21.1270, 79.0750, 'Sanjay Kamble', '+91-71222-10010', 'workshop@ajnimachine.example', 'unverified'),
  ('aaaaaaaa-0000-4000-8000-000000000011', 'Sadar Hydraulic Services', 'repair_shop', 'Sadar', 'Lane 4, Sadar Bazaar, Nagpur 440001', 21.1500, 79.0880, 'Asha Deshpande', '+91-71222-10011', 'service@sadarhydraulic.example', 'unverified'),
  ('aaaaaaaa-0000-4000-8000-000000000012', 'Wadi Pump & Motor Works', 'repair_shop', 'Wadi', 'Wadi Ring Road, Nagpur 440023', 21.1680, 79.0450, 'Dinesh Meshram', '+91-71222-10012', 'wadi.pumps@example.example', 'unverified')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- 34 normalized parts across bearings, sensors, belts, valves and other
-- Similar-looking but NOT interchangeable entries exist on purpose:
--   6205-2RS/C3 vs 6205-2RS (clearance) vs 6205-ZZ (seal) vs 6305-2RS (size)
--   2V025-08 230V vs 2V025-08 24VDC (coil voltage)
-- Some rows deliberately miss specification fields.
-- ---------------------------------------------------------------------------
insert into public.parts
  (id, category, manufacturer, part_number, normalized_part_number, part_name, description, specifications, unit_of_measure)
values
  ('bbbbbbbb-0000-4000-8000-000000000001', 'bearing', 'SKF', '6205-2RS/C3', '6205-2RS-C3', 'Deep groove ball bearing, rubber seal, C3 clearance', '25 mm bore, 52 mm OD, 15 mm width; contact seal for dusty environments', '{"bore_mm": 25, "od_mm": 52, "width_mm": 15, "seal_type": "2RS", "clearance": "C3"}', 'pcs'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'bearing', 'SKF', '6205-ZZ', '6205-ZZ', 'Deep groove ball bearing, metal shields', '25 mm bore, 52 mm OD; non-contact metal shield variant', '{"bore_mm": 25, "od_mm": 52, "width_mm": 15, "seal_type": "ZZ", "clearance": "CN"}', 'pcs'),
  ('bbbbbbbb-0000-4000-8000-000000000003', 'bearing', 'SKF', '6205-2RS', '6205-2RS', 'Deep groove ball bearing, rubber seal, normal clearance', 'Same geometry as 6205-2RS/C3 with CN internal clearance', '{"bore_mm": 25, "od_mm": 52, "width_mm": 15, "seal_type": "2RS", "clearance": "CN"}', 'pcs'),
  ('bbbbbbbb-0000-4000-8000-000000000004', 'bearing', 'NSK', '6205-2RS', '6205-2RS', 'Deep groove ball bearing, rubber seal', 'NSK equivalent of 6205-2RS, CN clearance', '{"bore_mm": 25, "od_mm": 52, "width_mm": 15, "seal_type": "2RS", "clearance": "CN"}', 'pcs'),
  ('bbbbbbbb-0000-4000-8000-000000000005', 'bearing', 'FAG', '6305-2RS', '6305-2RS', 'Deep groove ball bearing, rubber seal', '25 mm bore, 62 mm OD, 17 mm width — larger OD than 6205', '{"bore_mm": 25, "od_mm": 62, "width_mm": 17, "seal_type": "2RS", "clearance": "CN"}', 'pcs'),
  ('bbbbbbbb-0000-4000-8000-000000000006', 'bearing', 'SKF', '6203-2RS', '6203-2RS', 'Deep groove ball bearing, rubber seal', '17 mm bore, 40 mm OD, 12 mm width — smaller than 6205', '{"bore_mm": 17, "od_mm": 40, "width_mm": 12, "seal_type": "2RS", "clearance": "CN"}', 'pcs'),
  ('bbbbbbbb-0000-4000-8000-000000000007', 'bearing', 'FAG', '22220-E1', '22220-E1', 'Spherical roller bearing', '100 mm bore, 180 mm OD, 46 mm width; heavy shock loads', '{"bore_mm": 100, "od_mm": 180, "width_mm": 46, "seal_type": "open", "clearance": "CN"}', 'pcs'),
  ('bbbbbbbb-0000-4000-8000-000000000008', 'bearing', 'NSK', '6308-ZZ', '6308-ZZ', 'Deep groove ball bearing, metal shields', '40 mm bore, 90 mm OD, 23 mm width', '{"bore_mm": 40, "od_mm": 90, "width_mm": 23, "seal_type": "ZZ", "clearance": "CN"}', 'pcs'),
  ('bbbbbbbb-0000-4000-8000-000000000009', 'bearing', 'SKF', '6210-2RS', '6210-2RS', 'Deep groove ball bearing, rubber seal', '50 mm bore, 90 mm OD, 20 mm width', '{"bore_mm": 50, "od_mm": 90, "width_mm": 20, "seal_type": "2RS", "clearance": "CN"}', 'pcs'),
  ('bbbbbbbb-0000-4000-8000-000000000010', 'bearing', 'FAG', '6205-2RS', '6205-2RS', 'Deep groove ball bearing, rubber seal', 'FAG equivalent of 6205-2RS', '{"bore_mm": 25, "od_mm": 52, "width_mm": 15, "seal_type": "2RS", "clearance": "CN"}', 'pcs'),
  ('bbbbbbbb-0000-4000-8000-000000000011', 'bearing', 'Timken', '30206', '30206', 'Tapered roller bearing', '30 mm bore, 62 mm OD, 17.25 mm width, cup and cone', '{"bore_mm": 30, "od_mm": 62, "width_mm": 17.25, "seal_type": "open", "clearance": "NA"}', 'pcs'),
  ('bbbbbbbb-0000-4000-8000-000000000012', 'bearing', 'SKF', '6305-ZZ', '6305-ZZ', 'Deep groove ball bearing, metal shields', '25 mm bore, 62 mm OD; shielded variant of 6305', '{"bore_mm": 25, "od_mm": 62, "width_mm": 17, "seal_type": "ZZ", "clearance": "CN"}', 'pcs'),
  ('bbbbbbbb-0000-4000-8000-000000000013', 'sensor', 'Omron', 'E2E-X18MI8', 'E2E-X18-MI8', 'Inductive proximity sensor, M18', '8 mm shielded sensing range, PNP-NO, 12–24 V DC, M18 thread', '{"sensing_range_mm": 8, "output_type": "PNP", "operating_voltage": "12-24 V DC", "thread": "M18"}', 'pcs'),
  ('bbbbbbbb-0000-4000-8000-000000000014', 'sensor', 'Autonics', 'PR18-8DO', 'PR18-8DO', 'Inductive proximity sensor, M18', '8 mm sensing range, NPN-NO output', '{"sensing_range_mm": 8, "output_type": "NPN", "operating_voltage": "12-24 V DC", "thread": "M18"}', 'pcs'),
  ('bbbbbbbb-0000-4000-8000-000000000015', 'sensor', 'Schneider', 'XS618B1PAL2', 'XS618B1PAL2', 'Inductive proximity sensor, M18', '8 mm shielded range, PNP-NO, 24 V DC', '{"sensing_range_mm": 8, "output_type": "PNP", "operating_voltage": "24 V DC", "thread": "M18"}', 'pcs'),
  ('bbbbbbbb-0000-4000-8000-000000000016', 'sensor', 'Baumer', 'GLV18-9/25/115', 'GLV18-9-25-115', 'Inductive proximity sensor, M18', '9 mm range, PNP, stainless housing', '{"sensing_range_mm": 9, "output_type": "PNP", "operating_voltage": "10-30 V DC", "thread": "M18"}', 'pcs'),
  ('bbbbbbbb-0000-4000-8000-000000000017', 'sensor', 'Turck', 'WSN16-324', 'WSN16-324', 'Inductive proximity sensor, M16', '4 mm range, PNP, M16 thread — smaller body', '{"sensing_range_mm": 4, "output_type": "PNP", "operating_voltage": "10-30 V DC", "thread": "M16"}', 'pcs'),
  ('bbbbbbbb-0000-4000-8000-000000000018', 'sensor', 'Omron', 'E2E-X5ME1', 'E2E-X5-ME1', 'Inductive proximity sensor, M12', '5 mm range; voltage and output not recorded in the source register', '{"sensing_range_mm": 5, "thread": "M12"}', 'pcs'),
  ('bbbbbbbb-0000-4000-8000-000000000019', 'sensor', 'Autonics', 'PR12-4DN', 'PR12-4DN', 'Inductive proximity sensor, M12', '4 mm range, PNP, M12 thread', '{"sensing_range_mm": 4, "output_type": "PNP", "operating_voltage": "12-24 V DC", "thread": "M12"}', 'pcs'),
  ('bbbbbbbb-0000-4000-8000-000000000020', 'belt', 'Gates', 'B-52', 'B-52', 'Classical V-belt, B section', 'B section, 52 inch outside length', '{"belt_section": "B", "length_inches": 52, "top_width_mm": 16.5}', 'pcs'),
  ('bbbbbbbb-0000-4000-8000-000000000021', 'belt', 'Gates', 'B-60', 'B-60', 'Classical V-belt, B section', 'B section, 60 inch outside length', '{"belt_section": "B", "length_inches": 60, "top_width_mm": 16.5}', 'pcs'),
  ('bbbbbbbb-0000-4000-8000-000000000022', 'belt', 'Gates', 'A-39', 'A-39', 'Classical V-belt, A section', 'A section, 39 inch outside length', '{"belt_section": "A", "length_inches": 39, "top_width_mm": 13}', 'pcs'),
  ('bbbbbbbb-0000-4000-8000-000000000023', 'belt', 'Continental', 'SPB-2360', 'SPB-2360', 'Narrow wedge belt, SPB section', 'SPB profile, 2360 mm reference length', '{"belt_section": "SPB", "length_mm": 2360, "top_width_mm": 16}', 'pcs'),
  ('bbbbbbbb-0000-4000-8000-000000000024', 'belt', 'Gates', 'B-68', 'B-68', 'Classical V-belt, B section', 'B section, 68 inch outside length', '{"belt_section": "B", "length_inches": 68, "top_width_mm": 16.5}', 'pcs'),
  ('bbbbbbbb-0000-4000-8000-000000000025', 'belt', 'Continental', 'A-41', 'A-41', 'Classical V-belt, A section', 'A section, 41 inch outside length', '{"belt_section": "A", "length_inches": 41, "top_width_mm": 13}', 'pcs'),
  ('bbbbbbbb-0000-4000-8000-000000000026', 'valve', 'Airtac', '2V025-08 (230VAC)', '2V025-08-230VAC', 'Solenoid valve, 1/4 inch, normally closed', '1/4 inch orifice, 230 V AC coil, NC body', '{"orifice": "1/4 inch", "operating_voltage": "230 V AC", "valve_function": "NC"}', 'pcs'),
  ('bbbbbbbb-0000-4000-8000-000000000027', 'valve', 'Festo', 'VUVG-L14-M52-ATG', 'VUVG-L14-M52-ATG', 'Solenoid valve, 1/4 inch', '1/4 inch orifice, 24 V DC coil, normally closed', '{"orifice": "1/4 inch", "operating_voltage": "24 V DC", "valve_function": "NC"}', 'pcs'),
  ('bbbbbbbb-0000-4000-8000-000000000028', 'valve', 'CKD', 'AB31-02-3-DC24V', 'AB31-02-3-DC24V', 'Solenoid valve, 1/8 inch', '1/8 inch orifice, 24 V DC, normally closed', '{"orifice": "1/8 inch", "operating_voltage": "24 V DC", "valve_function": "NC"}', 'pcs'),
  ('bbbbbbbb-0000-4000-8000-000000000029', 'valve', 'ASCO', '8264-1/2', 'ASCO-8264-1-2', 'Solenoid valve, 1/2 inch, normally closed', '1/2 inch orifice, brass body, 230 V AC', '{"orifice": "1/2 inch", "operating_voltage": "230 V AC", "valve_function": "NC"}', 'pcs'),
  ('bbbbbbbb-0000-4000-8000-000000000030', 'valve', 'Burkert', '6011-1/2', 'BURKERT-6011-1-2', 'Solenoid valve, 1/2 inch', '1/2 inch orifice, 24 V DC coil', '{"orifice": "1/2 inch", "operating_voltage": "24 V DC", "valve_function": "NC"}', 'pcs'),
  ('bbbbbbbb-0000-4000-8000-000000000031', 'valve', 'Airtac', '2V025-08 (24VDC)', '2V025-08-24VDC', 'Solenoid valve, 1/4 inch, normally closed', 'Same body as the 230 V AC variant but wound for 24 V DC — coils are not interchangeable', '{"orifice": "1/4 inch", "operating_voltage": "24 V DC", "valve_function": "NC"}', 'pcs'),
  ('bbbbbbbb-0000-4000-8000-000000000032', 'valve', 'Janatics', 'SVL-12', 'SVL-12', 'Solenoid valve, 1/2 inch', '1/2 inch orifice; function and voltage were never recorded on the paper register', '{"orifice": "1/2 inch"}', 'pcs'),
  ('bbbbbbbb-0000-4000-8000-000000000033', 'other', 'Lovejoy', 'Taper Lock 1610', 'TAPERLOCK-1610', 'Taper lock bushing, 1610 series', 'Bush for pilot bore couplings', '{"series": "1610"}', 'pcs'),
  ('bbbbbbbb-0000-4000-8000-000000000034', 'other', 'SKF', 'Seal kit 55mm', 'SEAL-KIT-55', 'Hydraulic shaft seal kit, 55 mm', 'Lip seal and O-ring kit for 55 mm shafts', '{"shaft_diameter_mm": 55}', 'kit')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Inventory rows (80). quantity_reserved matches the seeded reservations below.
-- Includes out-of-stock, low stock, stale verification dates, archived rows and
-- a mix of manual / csv / excel / paper sources.
-- ---------------------------------------------------------------------------
insert into public.inventory
  (id, organization_id, part_id, quantity_available, quantity_reserved, unit_price, currency, condition, stock_status, source_type, last_verified_at)
values
  -- Hingna Bearing House (dealer)
  ('cccccccc-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000005', 'bbbbbbbb-0000-4000-8000-000000000001', 14, 0, 2450, 'INR', 'new', 'in_stock', 'csv', now() - interval '9 days'),
  ('cccccccc-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000005', 'bbbbbbbb-0000-4000-8000-000000000002', 22, 0, 2180, 'INR', 'new', 'in_stock', 'csv', now() - interval '9 days'),
  ('cccccccc-0000-4000-8000-000000000003', 'aaaaaaaa-0000-4000-8000-000000000005', 'bbbbbbbb-0000-4000-8000-000000000003', 6, 0, 2350, 'INR', 'new', 'in_stock', 'manual', now() - interval '30 days'),
  ('cccccccc-0000-4000-8000-000000000004', 'aaaaaaaa-0000-4000-8000-000000000005', 'bbbbbbbb-0000-4000-8000-000000000004', 9, 0, 1980, 'INR', 'new', 'in_stock', 'csv', now() - interval '9 days'),
  ('cccccccc-0000-4000-8000-000000000005', 'aaaaaaaa-0000-4000-8000-000000000005', 'bbbbbbbb-0000-4000-8000-000000000005', 3, 1, 3120, 'INR', 'new', 'low_stock', 'csv', now() - interval '9 days'),
  ('cccccccc-0000-4000-8000-000000000006', 'aaaaaaaa-0000-4000-8000-000000000005', 'bbbbbbbb-0000-4000-8000-000000000006', 30, 1, 740, 'INR', 'new', 'in_stock', 'csv', now() - interval '9 days'),
  ('cccccccc-0000-4000-8000-000000000007', 'aaaaaaaa-0000-4000-8000-000000000005', 'bbbbbbbb-0000-4000-8000-000000000007', 2, 0, 6850, 'INR', 'new', 'low_stock', 'manual', now() - interval '4 days'),
  ('cccccccc-0000-4000-8000-000000000008', 'aaaaaaaa-0000-4000-8000-000000000005', 'bbbbbbbb-0000-4000-8000-000000000008', 0, 0, 2680, 'INR', 'new', 'out_of_stock', 'csv', now() - interval '60 days'),
  ('cccccccc-0000-4000-8000-000000000009', 'aaaaaaaa-0000-4000-8000-000000000005', 'bbbbbbbb-0000-4000-8000-000000000009', 4, 0, 2260, 'INR', 'new', 'in_stock', 'csv', now() - interval '9 days'),
  ('cccccccc-0000-4000-8000-000000000010', 'aaaaaaaa-0000-4000-8000-000000000005', 'bbbbbbbb-0000-4000-8000-000000000010', 11, 0, 2050, 'INR', 'new', 'in_stock', 'csv', now() - interval '9 days'),
  ('cccccccc-0000-4000-8000-000000000011', 'aaaaaaaa-0000-4000-8000-000000000005', 'bbbbbbbb-0000-4000-8000-000000000011', 5, 0, 3150, 'INR', 'new', 'in_stock', 'paper', now() - interval '180 days'),
  ('cccccccc-0000-4000-8000-000000000012', 'aaaaaaaa-0000-4000-8000-000000000005', 'bbbbbbbb-0000-4000-8000-000000000012', 1, 0, 2950, 'INR', 'refurbished', 'low_stock', 'paper', now() - interval '200 days'),
  ('cccccccc-0000-4000-8000-000000000013', 'aaaaaaaa-0000-4000-8000-000000000005', 'bbbbbbbb-0000-4000-8000-000000000020', 16, 0, 480, 'INR', 'new', 'in_stock', 'csv', now() - interval '15 days'),
  ('cccccccc-0000-4000-8000-000000000014', 'aaaaaaaa-0000-4000-8000-000000000005', 'bbbbbbbb-0000-4000-8000-000000000022', 7, 0, 310, 'INR', 'new', 'in_stock', 'csv', now() - interval '15 days'),
  -- Butibori Industrial Supplies (dealer)
  ('cccccccc-0000-4000-8000-000000000015', 'aaaaaaaa-0000-4000-8000-000000000006', 'bbbbbbbb-0000-4000-8000-000000000001', 2, 0, 2690, 'INR', 'new', 'low_stock', 'csv', now() - interval '20 days'),
  ('cccccccc-0000-4000-8000-000000000016', 'aaaaaaaa-0000-4000-8000-000000000006', 'bbbbbbbb-0000-4000-8000-000000000004', 12, 0, 1890, 'INR', 'new', 'in_stock', 'csv', now() - interval '20 days'),
  ('cccccccc-0000-4000-8000-000000000017', 'aaaaaaaa-0000-4000-8000-000000000006', 'bbbbbbbb-0000-4000-8000-000000000006', 18, 0, 690, 'INR', 'new', 'in_stock', 'csv', now() - interval '20 days'),
  ('cccccccc-0000-4000-8000-000000000018', 'aaaaaaaa-0000-4000-8000-000000000006', 'bbbbbbbb-0000-4000-8000-000000000007', 1, 0, 7200, 'INR', 'new', 'low_stock', 'manual', now() - interval '2 days'),
  ('cccccccc-0000-4000-8000-000000000019', 'aaaaaaaa-0000-4000-8000-000000000006', 'bbbbbbbb-0000-4000-8000-000000000009', 6, 0, 2320, 'INR', 'new', 'in_stock', 'csv', now() - interval '20 days'),
  ('cccccccc-0000-4000-8000-000000000020', 'aaaaaaaa-0000-4000-8000-000000000006', 'bbbbbbbb-0000-4000-8000-000000000021', 9, 0, 560, 'INR', 'new', 'in_stock', 'csv', now() - interval '20 days'),
  ('cccccccc-0000-4000-8000-000000000021', 'aaaaaaaa-0000-4000-8000-000000000006', 'bbbbbbbb-0000-4000-8000-000000000024', 3, 0, 640, 'INR', 'new', 'in_stock', 'csv', now() - interval '20 days'),
  ('cccccccc-0000-4000-8000-000000000022', 'aaaaaaaa-0000-4000-8000-000000000006', 'bbbbbbbb-0000-4000-8000-000000000023', 0, 0, 1180, 'INR', 'new', 'out_of_stock', 'excel', now() - interval '45 days'),
  ('cccccccc-0000-4000-8000-000000000023', 'aaaaaaaa-0000-4000-8000-000000000006', 'bbbbbbbb-0000-4000-8000-000000000025', 8, 0, 330, 'INR', 'new', 'in_stock', 'csv', now() - interval '20 days'),
  ('cccccccc-0000-4000-8000-000000000024', 'aaaaaaaa-0000-4000-8000-000000000006', 'bbbbbbbb-0000-4000-8000-000000000026', 5, 0, 1240, 'INR', 'new', 'in_stock', 'excel', now() - interval '12 days'),
  ('cccccccc-0000-4000-8000-000000000025', 'aaaaaaaa-0000-4000-8000-000000000006', 'bbbbbbbb-0000-4000-8000-000000000029', 2, 0, 5350, 'INR', 'new', 'low_stock', 'excel', now() - interval '12 days'),
  ('cccccccc-0000-4000-8000-000000000026', 'aaaaaaaa-0000-4000-8000-000000000006', 'bbbbbbbb-0000-4000-8000-000000000033', 12, 0, 390, 'INR', 'new', 'in_stock', 'manual', now() - interval '33 days'),
  -- MIHAN Power Transmission Co (dealer)
  ('cccccccc-0000-4000-8000-000000000027', 'aaaaaaaa-0000-4000-8000-000000000007', 'bbbbbbbb-0000-4000-8000-000000000020', 20, 0, 445, 'INR', 'new', 'in_stock', 'csv', now() - interval '6 days'),
  ('cccccccc-0000-4000-8000-000000000028', 'aaaaaaaa-0000-4000-8000-000000000007', 'bbbbbbbb-0000-4000-8000-000000000021', 11, 0, 525, 'INR', 'new', 'in_stock', 'csv', now() - interval '6 days'),
  ('cccccccc-0000-4000-8000-000000000029', 'aaaaaaaa-0000-4000-8000-000000000007', 'bbbbbbbb-0000-4000-8000-000000000024', 0, 0, 615, 'INR', 'new', 'out_of_stock', 'csv', now() - interval '75 days'),
  ('cccccccc-0000-4000-8000-000000000030', 'aaaaaaaa-0000-4000-8000-000000000007', 'bbbbbbbb-0000-4000-8000-000000000022', 14, 0, 295, 'INR', 'new', 'in_stock', 'csv', now() - interval '6 days'),
  ('cccccccc-0000-4000-8000-000000000031', 'aaaaaaaa-0000-4000-8000-000000000007', 'bbbbbbbb-0000-4000-8000-000000000023', 4, 0, 1120, 'INR', 'new', 'in_stock', 'excel', now() - interval '6 days'),
  ('cccccccc-0000-4000-8000-000000000032', 'aaaaaaaa-0000-4000-8000-000000000007', 'bbbbbbbb-0000-4000-8000-000000000025', 2, 0, 305, 'INR', 'new', 'low_stock', 'excel', now() - interval '6 days'),
  ('cccccccc-0000-4000-8000-000000000033', 'aaaaaaaa-0000-4000-8000-000000000007', 'bbbbbbbb-0000-4000-8000-000000000011', 3, 0, 3480, 'INR', 'new', 'in_stock', 'manual', now() - interval '90 days'),
  ('cccccccc-0000-4000-8000-000000000034', 'aaaaaaaa-0000-4000-8000-000000000007', 'bbbbbbbb-0000-4000-8000-000000000008', 2, 0, 2550, 'INR', 'refurbished', 'low_stock', 'paper', now() - interval '150 days'),
  ('cccccccc-0000-4000-8000-000000000035', 'aaaaaaaa-0000-4000-8000-000000000007', 'bbbbbbbb-0000-4000-8000-000000000002', 5, 0, 2090, 'INR', 'new', 'in_stock', 'csv', now() - interval '6 days'),
  ('cccccccc-0000-4000-8000-000000000036', 'aaaaaaaa-0000-4000-8000-000000000007', 'bbbbbbbb-0000-4000-8000-000000000034', 9, 0, 850, 'INR', 'new', 'in_stock', 'manual', now() - interval '10 days'),
  -- Sitabuldi Industrial Trading (dealer)
  ('cccccccc-0000-4000-8000-000000000037', 'aaaaaaaa-0000-4000-8000-000000000008', 'bbbbbbbb-0000-4000-8000-000000000013', 6, 0, 4250, 'INR', 'new', 'in_stock', 'csv', now() - interval '5 days'),
  ('cccccccc-0000-4000-8000-000000000038', 'aaaaaaaa-0000-4000-8000-000000000008', 'bbbbbbbb-0000-4000-8000-000000000014', 10, 0, 2980, 'INR', 'new', 'in_stock', 'csv', now() - interval '5 days'),
  ('cccccccc-0000-4000-8000-000000000039', 'aaaaaaaa-0000-4000-8000-000000000008', 'bbbbbbbb-0000-4000-8000-000000000015', 4, 0, 4680, 'INR', 'new', 'in_stock', 'csv', now() - interval '5 days'),
  ('cccccccc-0000-4000-8000-000000000040', 'aaaaaaaa-0000-4000-8000-000000000008', 'bbbbbbbb-0000-4000-8000-000000000016', 1, 0, 3950, 'INR', 'new', 'low_stock', 'manual', now() - interval '5 days'),
  ('cccccccc-0000-4000-8000-000000000041', 'aaaaaaaa-0000-4000-8000-000000000008', 'bbbbbbbb-0000-4000-8000-000000000017', 0, 0, 3450, 'INR', 'new', 'out_of_stock', 'csv', now() - interval '80 days'),
  ('cccccccc-0000-4000-8000-000000000042', 'aaaaaaaa-0000-4000-8000-000000000008', 'bbbbbbbb-0000-4000-8000-000000000018', 3, 0, 2890, 'INR', 'new', 'in_stock', 'paper', now() - interval '120 days'),
  ('cccccccc-0000-4000-8000-000000000043', 'aaaaaaaa-0000-4000-8000-000000000008', 'bbbbbbbb-0000-4000-8000-000000000019', 2, 0, 2450, 'INR', 'new', 'low_stock', 'csv', now() - interval '5 days'),
  ('cccccccc-0000-4000-8000-000000000044', 'aaaaaaaa-0000-4000-8000-000000000008', 'bbbbbbbb-0000-4000-8000-000000000026', 7, 0, 1350, 'INR', 'new', 'in_stock', 'excel', now() - interval '18 days'),
  ('cccccccc-0000-4000-8000-000000000045', 'aaaaaaaa-0000-4000-8000-000000000008', 'bbbbbbbb-0000-4000-8000-000000000030', 5, 0, 4120, 'INR', 'new', 'in_stock', 'excel', now() - interval '18 days'),
  -- Nagpur Electricals & Automation (dealer)
  ('cccccccc-0000-4000-8000-000000000046', 'aaaaaaaa-0000-4000-8000-000000000009', 'bbbbbbbb-0000-4000-8000-000000000013', 8, 1, 4650, 'INR', 'new', 'in_stock', 'csv', now() - interval '3 days'),
  ('cccccccc-0000-4000-8000-000000000047', 'aaaaaaaa-0000-4000-8000-000000000009', 'bbbbbbbb-0000-4000-8000-000000000014', 5, 0, 3120, 'INR', 'new', 'in_stock', 'csv', now() - interval '3 days'),
  ('cccccccc-0000-4000-8000-000000000048', 'aaaaaaaa-0000-4000-8000-000000000009', 'bbbbbbbb-0000-4000-8000-000000000015', 2, 0, 4850, 'INR', 'new', 'low_stock', 'csv', now() - interval '3 days'),
  ('cccccccc-0000-4000-8000-000000000049', 'aaaaaaaa-0000-4000-8000-000000000009', 'bbbbbbbb-0000-4000-8000-000000000019', 6, 0, 2350, 'INR', 'new', 'in_stock', 'csv', now() - interval '3 days'),
  ('cccccccc-0000-4000-8000-000000000050', 'aaaaaaaa-0000-4000-8000-000000000009', 'bbbbbbbb-0000-4000-8000-000000000018', 4, 0, 2990, 'INR', 'new', 'in_stock', 'paper', now() - interval '95 days'),
  ('cccccccc-0000-4000-8000-000000000051', 'aaaaaaaa-0000-4000-8000-000000000009', 'bbbbbbbb-0000-4000-8000-000000000026', 15, 0, 1290, 'INR', 'new', 'in_stock', 'csv', now() - interval '3 days'),
  ('cccccccc-0000-4000-8000-000000000052', 'aaaaaaaa-0000-4000-8000-000000000009', 'bbbbbbbb-0000-4000-8000-000000000031', 9, 0, 1310, 'INR', 'new', 'in_stock', 'csv', now() - interval '3 days'),
  ('cccccccc-0000-4000-8000-000000000053', 'aaaaaaaa-0000-4000-8000-000000000009', 'bbbbbbbb-0000-4000-8000-000000000027', 6, 0, 3250, 'INR', 'new', 'in_stock', 'excel', now() - interval '25 days'),
  ('cccccccc-0000-4000-8000-000000000054', 'aaaaaaaa-0000-4000-8000-000000000009', 'bbbbbbbb-0000-4000-8000-000000000028', 3, 0, 2890, 'INR', 'new', 'in_stock', 'excel', now() - interval '25 days'),
  ('cccccccc-0000-4000-8000-000000000055', 'aaaaaaaa-0000-4000-8000-000000000009', 'bbbbbbbb-0000-4000-8000-000000000032', 2, 0, 3750, 'INR', 'new', 'low_stock', 'paper', now() - interval '140 days'),
  -- Factory-owned stock
  ('cccccccc-0000-4000-8000-000000000056', 'aaaaaaaa-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000001', 2, 0, 0, 'INR', 'new', 'low_stock', 'manual', now() - interval '7 days'),
  ('cccccccc-0000-4000-8000-000000000057', 'aaaaaaaa-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000003', 0, 0, 0, 'INR', 'new', 'out_of_stock', 'manual', now() - interval '7 days'),
  ('cccccccc-0000-4000-8000-000000000058', 'aaaaaaaa-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000013', 3, 0, 0, 'INR', 'new', 'in_stock', 'manual', now() - interval '7 days'),
  ('cccccccc-0000-4000-8000-000000000059', 'aaaaaaaa-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000026', 4, 0, 0, 'INR', 'new', 'in_stock', 'paper', now() - interval '160 days'),
  ('cccccccc-0000-4000-8000-000000000060', 'aaaaaaaa-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000011', 1, 0, 0, 'INR', 'used', 'low_stock', 'manual', now() - interval '7 days'),
  ('cccccccc-0000-4000-8000-000000000061', 'aaaaaaaa-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000034', 5, 0, 0, 'INR', 'new', 'in_stock', 'manual', now() - interval '7 days'),
  ('cccccccc-0000-4000-8000-000000000062', 'aaaaaaaa-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000004', 6, 0, 0, 'INR', 'new', 'in_stock', 'csv', now() - interval '11 days'),
  ('cccccccc-0000-4000-8000-000000000063', 'aaaaaaaa-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000022', 9, 0, 0, 'INR', 'new', 'in_stock', 'csv', now() - interval '11 days'),
  ('cccccccc-0000-4000-8000-000000000064', 'aaaaaaaa-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000014', 2, 0, 0, 'INR', 'new', 'low_stock', 'csv', now() - interval '11 days'),
  ('cccccccc-0000-4000-8000-000000000065', 'aaaaaaaa-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000029', 1, 0, 0, 'INR', 'new', 'low_stock', 'paper', now() - interval '130 days'),
  ('cccccccc-0000-4000-8000-000000000066', 'aaaaaaaa-0000-4000-8000-000000000003', 'bbbbbbbb-0000-4000-8000-000000000013', 5, 0, 0, 'INR', 'new', 'in_stock', 'csv', now() - interval '8 days'),
  ('cccccccc-0000-4000-8000-000000000067', 'aaaaaaaa-0000-4000-8000-000000000003', 'bbbbbbbb-0000-4000-8000-000000000027', 2, 0, 0, 'INR', 'new', 'low_stock', 'csv', now() - interval '8 days'),
  ('cccccccc-0000-4000-8000-000000000068', 'aaaaaaaa-0000-4000-8000-000000000003', 'bbbbbbbb-0000-4000-8000-000000000002', 8, 0, 0, 'INR', 'new', 'in_stock', 'excel', now() - interval '22 days'),
  ('cccccccc-0000-4000-8000-000000000069', 'aaaaaaaa-0000-4000-8000-000000000003', 'bbbbbbbb-0000-4000-8000-000000000021', 3, 0, 0, 'INR', 'new', 'in_stock', 'excel', now() - interval '22 days'),
  ('cccccccc-0000-4000-8000-000000000070', 'aaaaaaaa-0000-4000-8000-000000000004', 'bbbbbbbb-0000-4000-8000-000000000022', 4, 0, 0, 'INR', 'new', 'in_stock', 'manual', now() - interval '40 days'),
  ('cccccccc-0000-4000-8000-000000000071', 'aaaaaaaa-0000-4000-8000-000000000004', 'bbbbbbbb-0000-4000-8000-000000000034', 1, 0, 0, 'INR', 'refurbished', 'low_stock', 'paper', now() - interval '110 days'),
  -- Repair shops
  ('cccccccc-0000-4000-8000-000000000072', 'aaaaaaaa-0000-4000-8000-000000000010', 'bbbbbbbb-0000-4000-8000-000000000006', 12, 0, 620, 'INR', 'new', 'in_stock', 'manual', now() - interval '16 days'),
  ('cccccccc-0000-4000-8000-000000000073', 'aaaaaaaa-0000-4000-8000-000000000010', 'bbbbbbbb-0000-4000-8000-000000000009', 2, 0, 2100, 'INR', 'used', 'low_stock', 'manual', now() - interval '16 days'),
  ('cccccccc-0000-4000-8000-000000000074', 'aaaaaaaa-0000-4000-8000-000000000010', 'bbbbbbbb-0000-4000-8000-000000000012', 0, 0, 2450, 'INR', 'used', 'archived', 'paper', now() - interval '250 days'),
  ('cccccccc-0000-4000-8000-000000000075', 'aaaaaaaa-0000-4000-8000-000000000011', 'bbbbbbbb-0000-4000-8000-000000000007', 1, 0, 6400, 'INR', 'refurbished', 'low_stock', 'manual', now() - interval '19 days'),
  ('cccccccc-0000-4000-8000-000000000076', 'aaaaaaaa-0000-4000-8000-000000000011', 'bbbbbbbb-0000-4000-8000-000000000030', 3, 0, 3880, 'INR', 'new', 'in_stock', 'manual', now() - interval '19 days'),
  ('cccccccc-0000-4000-8000-000000000077', 'aaaaaaaa-0000-4000-8000-000000000011', 'bbbbbbbb-0000-4000-8000-000000000028', 2, 0, 2760, 'INR', 'new', 'in_stock', 'paper', now() - interval '190 days'),
  ('cccccccc-0000-4000-8000-000000000078', 'aaaaaaaa-0000-4000-8000-000000000012', 'bbbbbbbb-0000-4000-8000-000000000017', 5, 0, 2990, 'INR', 'new', 'in_stock', 'manual', now() - interval '14 days'),
  ('cccccccc-0000-4000-8000-000000000079', 'aaaaaaaa-0000-4000-8000-000000000012', 'bbbbbbbb-0000-4000-8000-000000000026', 0, 0, 1150, 'INR', 'used', 'archived', 'paper', now() - interval '220 days'),
  ('cccccccc-0000-4000-8000-000000000080', 'aaaaaaaa-0000-4000-8000-000000000012', 'bbbbbbbb-0000-4000-8000-000000000033', 6, 0, 320, 'INR', 'new', 'in_stock', 'manual', now() - interval '14 days')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- 9 emergency requests across urgency levels and statuses
-- ---------------------------------------------------------------------------
insert into public.emergency_requests
  (id, requester_organization_id, raw_description, requested_category, requested_part_number, required_specifications, quantity, urgency, production_loss_per_hour, required_by, delivery_address, latitude, longitude, status, created_at)
values
  ('dddddddd-0000-4000-8000-000000000001',
   'aaaaaaaa-0000-4000-8000-000000000001',
   'Line 3 filler spindle seized overnight. Need 2 pieces of SKF 6205-2RS C3 bearings urgently, production fully stopped.',
   'bearing', '6205-2RS/C3', '{"bore_mm": 25, "od_mm": 52, "width_mm": 15, "seal_type": "2RS", "clearance": "C3"}',
   2, 'critical', 120000, now() + interval '6 hours',
   'Stores Gate 2, Hingna MIDC, Nagpur 440016', 21.1380, 79.0480, 'open', now() - interval '3 hours'),
  ('dddddddd-0000-4000-8000-000000000002',
   'aaaaaaaa-0000-4000-8000-000000000002',
   'Cartoner drive bearing running hot. FAG 6305-2RS required, one piece.',
   'bearing', '6305-2RS', '{"bore_mm": 25, "od_mm": 62, "width_mm": 17, "seal_type": "2RS"}',
   1, 'high', 85000, now() + interval '2 days',
   'Maintenance Block A, Butibori MIDC, Nagpur 441108', 21.0430, 79.0230, 'reserved', now() - interval '1 day'),
  ('dddddddd-0000-4000-8000-000000000003',
   'aaaaaaaa-0000-4000-8000-000000000002',
   'Blower drive belt snapped. Gates B-52, need two.',
   'belt', 'B-52', '{"belt_section": "B", "length_inches": 52}',
   2, 'normal', 25000, now() + interval '5 days',
   'Maintenance Block A, Butibori MIDC, Nagpur 441108', 21.0430, 79.0230, 'open', now() - interval '3 days'),
  ('dddddddd-0000-4000-8000-000000000004',
   'aaaaaaaa-0000-4000-8000-000000000003',
   'Conveyor 2 photoelectric sensor dead — line inching. Need Omron E2E-X18MI8 replacement.',
   'sensor', 'E2E-X18MI8', '{"sensing_range_mm": 8, "output_type": "PNP", "operating_voltage": "12-24 V DC", "thread": "M18"}',
   1, 'critical', 95000, now() + interval '12 hours',
   'Unit 15 Stores, MIHAN SEZ, Nagpur 441108', 21.0600, 79.0460, 'reserved', now() - interval '5 days'),
  ('dddddddd-0000-4000-8000-000000000005',
   'aaaaaaaa-0000-4000-8000-000000000003',
   'Pneumatic press valve coil burnt. Airtac 2V025-08 230V AC, two pieces.',
   'valve', '2V025-08 (230VAC)', '{"orifice": "1/4 inch", "operating_voltage": "230 V AC", "valve_function": "NC"}',
   2, 'high', 40000, now() + interval '3 days',
   'Unit 15 Stores, MIHAN SEZ, Nagpur 441108', 21.0600, 79.0460, 'matched', now() - interval '6 days'),
  ('dddddddd-0000-4000-8000-000000000006',
   'aaaaaaaa-0000-4000-8000-000000000001',
   'Conveyor end bearing noise. SKF 6203-2RS, one piece for planned replacement.',
   'bearing', '6203-2RS', '{"bore_mm": 17, "od_mm": 40, "width_mm": 12, "seal_type": "2RS"}',
   1, 'normal', 15000, now() - interval '2 days',
   'Stores Gate 2, Hingna MIDC, Nagpur 440016', 21.1380, 79.0480, 'fulfilled', now() - interval '8 days'),
  ('dddddddd-0000-4000-8000-000000000007',
   'aaaaaaaa-0000-4000-8000-000000000004',
   'Press hydraulics leaking. Need a shaft seal kit for a 55 mm shaft.',
   'other', 'Seal kit 55mm', '{"shaft_diameter_mm": 55}',
   1, 'high', 30000, now() + interval '4 days',
   'Shed 3, Kalmeshwar MIDC, Nagpur 441501', 21.2360, 78.8730, 'open', now() - interval '10 days'),
  ('dddddddd-0000-4000-8000-000000000008',
   'aaaaaaaa-0000-4000-8000-000000000002',
   'Spare A-section belt for the mixer drive, three pieces.',
   'belt', 'A-39', '{"belt_section": "A", "length_inches": 39}',
   3, 'normal', 12000, now() + interval '10 days',
   'Maintenance Block A, Butibori MIDC, Nagpur 441108', 21.0430, 79.0230, 'cancelled', now() - interval '11 days'),
  ('dddddddd-0000-4000-8000-000000000009',
   'aaaaaaaa-0000-4000-8000-000000000003',
   'Blower shaft bearing 6210 type, two pieces. Register copy attached, no specs.',
   'bearing', '6210-2RS', '{}',
   2, 'normal', 20000, now() + interval '7 days',
   'Unit 15 Stores, MIHAN SEZ, Nagpur 441108', 21.0600, 79.0460, 'open', now() - interval '13 days')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- 12 supplier offers
-- ---------------------------------------------------------------------------
insert into public.supplier_offers
  (id, request_id, inventory_id, supplier_organization_id, offered_quantity, unit_price, estimated_delivery_minutes, delivery_cost, compatibility_status, compatibility_explanation, status, expires_at)
values
  ('eeeeeeee-0000-4000-8000-000000000001', 'dddddddd-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000005', 2, 2450, 120, 350, 'exact', 'Exact SKU on the shelf: SKF 6205-2RS/C3, C3 clearance confirmed on the box.', 'pending', now() + interval '20 hours'),
  ('eeeeeeee-0000-4000-8000-000000000002', 'dddddddd-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000004', 'aaaaaaaa-0000-4000-8000-000000000006', 2, 1890, 300, 900, 'potential_alternative', 'NSK 6205-2RS matches geometry, but internal clearance is CN, not the requested C3. Confirm with maintenance.', 'pending', now() + interval '20 hours'),
  ('eeeeeeee-0000-4000-8000-000000000003', 'dddddddd-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000005', 2, 2180, 120, 350, 'incompatible', '6205-ZZ uses non-contact metal shields instead of the requested 2RS rubber seals — not interchangeable in a dusty washdown area.', 'pending', null),
  ('eeeeeeee-0000-4000-8000-000000000004', 'dddddddd-0000-4000-8000-000000000002', 'cccccccc-0000-4000-8000-000000000005', 'aaaaaaaa-0000-4000-8000-000000000005', 1, 3120, 240, 600, 'exact', 'FAG 6305-2RS available, single piece.', 'pending', now() + interval '30 hours'),
  ('eeeeeeee-0000-4000-8000-000000000005', 'dddddddd-0000-4000-8000-000000000002', 'cccccccc-0000-4000-8000-000000000017', 'aaaaaaaa-0000-4000-8000-000000000006', 1, 690, 300, 900, 'incompatible', '6203-2RS is a 17 mm bore bearing; the request is 25 mm bore. Never interchangeable.', 'pending', null),
  ('eeeeeeee-0000-4000-8000-000000000006', 'dddddddd-0000-4000-8000-000000000004', 'cccccccc-0000-4000-8000-000000000046', 'aaaaaaaa-0000-4000-8000-000000000009', 1, 4650, 180, 750, 'exact', 'Omron E2E-X18MI8 ex-stock, boxed.', 'accepted', now() - interval '2 days'),
  ('eeeeeeee-0000-4000-8000-000000000007', 'dddddddd-0000-4000-8000-000000000004', 'cccccccc-0000-4000-8000-000000000038', 'aaaaaaaa-0000-4000-8000-000000000008', 1, 2980, 240, 800, 'potential_alternative', 'Autonics PR18-8DO is NPN output; line cabinet expects PNP. Verify before accepting.', 'pending', now() + interval '18 hours'),
  ('eeeeeeee-0000-4000-8000-000000000008', 'dddddddd-0000-4000-8000-000000000005', 'cccccccc-0000-4000-8000-000000000051', 'aaaaaaaa-0000-4000-8000-000000000009', 2, 1290, 210, 700, 'exact', 'Airtac 2V025-08 230 V AC in stock.', 'pending', now() + interval '40 hours'),
  ('eeeeeeee-0000-4000-8000-000000000009', 'dddddddd-0000-4000-8000-000000000005', 'cccccccc-0000-4000-8000-000000000052', 'aaaaaaaa-0000-4000-8000-000000000009', 2, 1310, 210, 700, 'incompatible', 'This variant has a 24 V DC coil; the request specifies a 230 V AC coil.', 'pending', null),
  ('eeeeeeee-0000-4000-8000-000000000010', 'dddddddd-0000-4000-8000-000000000005', 'cccccccc-0000-4000-8000-000000000045', 'aaaaaaaa-0000-4000-8000-000000000008', 2, 4120, 300, 900, 'insufficient_information', 'Burkert 6011 is 1/2 inch orifice; the requested valve is 1/4 inch. Possible alternative only if line pressure allows — specs incomplete.', 'pending', now() + interval '40 hours'),
  ('eeeeeeee-0000-4000-8000-000000000011', 'dddddddd-0000-4000-8000-000000000003', 'cccccccc-0000-4000-8000-000000000027', 'aaaaaaaa-0000-4000-8000-000000000007', 2, 445, 360, 1100, 'exact', 'Gates B-52, fresh stock.', 'pending', now() + interval '3 days'),
  ('eeeeeeee-0000-4000-8000-000000000012', 'dddddddd-0000-4000-8000-000000000003', 'cccccccc-0000-4000-8000-000000000021', 'aaaaaaaa-0000-4000-8000-000000000006', 2, 640, 300, 950, 'potential_alternative', 'B-68 is 16 inch longer than the B-52 requested; only fits if the tensioner has travel.', 'pending', null)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- 3 reservations. Their quantities are already reflected in
-- inventory.quantity_reserved above.
-- ---------------------------------------------------------------------------
insert into public.reservations
  (id, request_id, inventory_id, supplier_offer_id, requester_organization_id, supplier_organization_id, reserved_quantity, unit_price, status, expires_at, confirmed_at)
values
  ('ffffffff-0000-4000-8000-000000000001',
   'dddddddd-0000-4000-8000-000000000004',
   'cccccccc-0000-4000-8000-000000000046',
   'eeeeeeee-0000-4000-8000-000000000006',
   'aaaaaaaa-0000-4000-8000-000000000003',
   'aaaaaaaa-0000-4000-8000-000000000009',
   1, 4650, 'active', now() + interval '2 hours', null),
  ('ffffffff-0000-4000-8000-000000000002',
   'dddddddd-0000-4000-8000-000000000002',
   'cccccccc-0000-4000-8000-000000000005',
   'eeeeeeee-0000-4000-8000-000000000004',
   'aaaaaaaa-0000-4000-8000-000000000002',
   'aaaaaaaa-0000-4000-8000-000000000005',
   1, 3120, 'pending_confirmation', now() + interval '5 hours', null),
  ('ffffffff-0000-4000-8000-000000000003',
   'dddddddd-0000-4000-8000-000000000006',
   'cccccccc-0000-4000-8000-000000000006',
   null,
   'aaaaaaaa-0000-4000-8000-000000000001',
   'aaaaaaaa-0000-4000-8000-000000000005',
   1, 740, 'confirmed', now() + interval '20 days', now() - interval '7 days')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Activity trail
-- ---------------------------------------------------------------------------
insert into public.activity_logs
  (id, organization_id, entity_type, entity_id, action, metadata, created_at)
values
  ('12345678-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000003', 'request', 'dddddddd-0000-4000-8000-000000000004', 'request.created', '{"urgency": "critical", "part_number": "E2E-X18MI8"}', now() - interval '5 days'),
  ('12345678-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000009', 'offer', 'eeeeeeee-0000-4000-8000-000000000006', 'offer.created', '{"compatibility_status": "exact"}', now() - interval '5 days' + interval '2 hours'),
  ('12345678-0000-4000-8000-000000000003', 'aaaaaaaa-0000-4000-8000-000000000003', 'reservation', 'ffffffff-0000-4000-8000-000000000001', 'reservation.created', '{"quantity": 1, "supplier": "Nagpur Electricals & Automation"}', now() - interval '4 days'),
  ('12345678-0000-4000-8000-000000000004', 'aaaaaaaa-0000-4000-8000-000000000002', 'request', 'dddddddd-0000-4000-8000-000000000002', 'request.created', '{"urgency": "high", "part_number": "6305-2RS"}', now() - interval '1 day'),
  ('12345678-0000-4000-8000-000000000005', 'aaaaaaaa-0000-4000-8000-000000000005', 'offer', 'eeeeeeee-0000-4000-8000-000000000004', 'offer.created', '{"compatibility_status": "exact"}', now() - interval '20 hours'),
  ('12345678-0000-4000-8000-000000000006', 'aaaaaaaa-0000-4000-8000-000000000002', 'reservation', 'ffffffff-0000-4000-8000-000000000002', 'reservation.created', '{"quantity": 1, "status": "pending_confirmation"}', now() - interval '6 hours'),
  ('12345678-0000-4000-8000-000000000007', 'aaaaaaaa-0000-4000-8000-000000000001', 'request', 'dddddddd-0000-4000-8000-000000000001', 'request.created', '{"urgency": "critical", "part_number": "6205-2RS/C3"}', now() - interval '3 hours'),
  ('12345678-0000-4000-8000-000000000008', 'aaaaaaaa-0000-4000-8000-000000000005', 'offer', 'eeeeeeee-0000-4000-8000-000000000001', 'offer.created', '{"compatibility_status": "exact"}', now() - interval '2 hours'),
  ('12345678-0000-4000-8000-000000000009', 'aaaaaaaa-0000-4000-8000-000000000005', 'inventory', 'cccccccc-0000-4000-8000-000000000001', 'inventory.created', '{"quantity_available": 14, "source_type": "csv"}', now() - interval '9 days'),
  ('12345678-0000-4000-8000-000000000010', 'aaaaaaaa-0000-4000-8000-000000000001', 'reservation', 'ffffffff-0000-4000-8000-000000000003', 'reservation.confirmed', '{"quantity": 1}', now() - interval '7 days'),
  ('12345678-0000-4000-8000-000000000011', 'aaaaaaaa-0000-4000-8000-000000000002', 'request', 'dddddddd-0000-4000-8000-000000000008', 'request.cancelled', '{"reason": "procured locally"}', now() - interval '11 days'),
  ('12345678-0000-4000-8000-000000000012', 'aaaaaaaa-0000-4000-8000-000000000004', 'request', 'dddddddd-0000-4000-8000-000000000007', 'request.created', '{"urgency": "high", "part_number": "Seal kit 55mm"}', now() - interval '10 days')
on conflict (id) do nothing;

commit;
