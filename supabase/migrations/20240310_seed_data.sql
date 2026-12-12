-- ==============================================================================
-- INITIAL SEED DATA FOR RESTAURANT SAAS PLATFORM
-- Run this in Supabase Dashboard -> SQL Editor -> New query
-- ==============================================================================

-- 1. Insert Initial Subscription Plans
INSERT INTO subscription_plans (
  id,
  name,
  description,
  monthly_price,
  currency,
  max_branches,
  max_staff,
  max_tables,
  features,
  trial_days,
  is_active
) VALUES
  (
    '00000000-0000-0000-0000-000000000001',
    'Starter',
    'Essential digital menu and QR ordering for single-location cafés and bistros',
    5000.00,
    'INR',
    1,
    5,
    15,
    '["QR Ordering", "Customer Digital Menu", "Counter Payments", "Basic Sales Reports", "Email Support"]'::jsonb,
    14,
    TRUE
  ),
  (
    '00000000-0000-0000-0000-000000000002',
    'Business',
    'Complete management suite with kitchen display stations and staff controls',
    7500.00,
    'INR',
    3,
    15,
    45,
    '["QR Ordering", "Online & Counter Payments", "Kitchen Display System (KDS)", "Waiter & Staff Management", "Advanced Inventory", "Table Reservation", "Priority Support"]'::jsonb,
    14,
    TRUE
  ),
  (
    '00000000-0000-0000-0000-000000000003',
    'Enterprise',
    'Multi-branch scaling powerhouse with custom branding and dedicated account manager',
    12000.00,
    'INR',
    10,
    50,
    150,
    '["Multi-branch Architecture", "Unlimited QR Terminals", "Enterprise KDS", "Full API Access", "Custom Domain & Branding", "Custom Analytics", "24/7 Dedicated Account Manager"]'::jsonb,
    30,
    TRUE
  )
ON CONFLICT (id) DO UPDATE SET
  monthly_price = EXCLUDED.monthly_price,
  features = EXCLUDED.features;

-- 2. Insert Sample Restaurants for testing approval and suspension workflows
INSERT INTO restaurants (
  id,
  name,
  slug,
  owner_name,
  email,
  phone,
  business_address,
  gst_number,
  fssai_license,
  registration_status,
  operational_status,
  created_at
) VALUES
  (
    '11111111-1111-1111-1111-111111111101',
    'Tandoor & Twig',
    'tandoor-twig',
    'Rohan Sharma',
    'rohan@tandoortwig.com',
    '+91 98765 43210',
    'Plot 42, Indiranagar 100ft Road, Bengaluru, Karnataka 560038',
    '29ABCDE1234F1Z5',
    '11223344000123',
    'APPROVED',
    'ACTIVE',
    NOW() - INTERVAL '45 days'
  ),
  (
    '11111111-1111-1111-1111-111111111102',
    'Bella Napoli Trattoria',
    'bella-napoli',
    'Marco Rossi',
    'marco@bellanapoli.in',
    '+91 98765 11223',
    'Shop 12, Bandra West, Mumbai, Maharashtra 400050',
    '27AABCT8899K1Z2',
    '11556677000987',
    'APPROVED',
    'ACTIVE',
    NOW() - INTERVAL '30 days'
  ),
  (
    '11111111-1111-1111-1111-111111111103',
    'Dragon Bowl Express',
    'dragon-bowl-express',
    'Mei Ling',
    'meiling@dragonbowl.com',
    '+91 98765 99887',
    'Cyber Hub, DLF Phase 2, Gurugram, Haryana 122002',
    '06AABCM3322L1Z9',
    '12233445000555',
    'PENDING',
    'ACTIVE',
    NOW() - INTERVAL '2 hours'
  ),
  (
    '11111111-1111-1111-1111-111111111104',
    'Smokey Bones BBQ',
    'smokey-bones-bbq',
    'Vikram Patel',
    'vikram@smokeybones.in',
    '+91 98765 55443',
    'Jubilee Hills, Road No. 36, Hyderabad, Telangana 500033',
    '36AABCS4455P1Z8',
    '13344556000777',
    'APPROVED',
    'SUSPENDED',
    NOW() - INTERVAL '60 days'
  )
ON CONFLICT (slug) DO NOTHING;

-- 3. Link Subscriptions to Active Restaurants
INSERT INTO subscriptions (
  id,
  restaurant_id,
  plan_id,
  status,
  monthly_amount,
  currency,
  started_at,
  current_period_start,
  current_period_end,
  next_renewal_at
) VALUES
  (
    '22222222-2222-2222-2222-222222222201',
    '11111111-1111-1111-1111-111111111101',
    '00000000-0000-0000-0000-000000000002', -- Business plan
    'ACTIVE',
    7500.00,
    'INR',
    NOW() - INTERVAL '45 days',
    NOW() - INTERVAL '15 days',
    NOW() + INTERVAL '15 days',
    NOW() + INTERVAL '15 days'
  ),
  (
    '22222222-2222-2222-2222-222222222202',
    '11111111-1111-1111-1111-111111111102',
    '00000000-0000-0000-0000-000000000001', -- Starter plan
    'ACTIVE',
    5000.00,
    'INR',
    NOW() - INTERVAL '30 days',
    NOW() - INTERVAL '1 day',
    NOW() + INTERVAL '29 days',
    NOW() + INTERVAL '29 days'
  )
ON CONFLICT (id) DO NOTHING;

-- 4. Insert Initial Sample Outlets / Branches
INSERT INTO restaurant_branches (
  restaurant_id,
  name,
  address,
  phone,
  tables_count,
  is_active
) VALUES
  (
    '11111111-1111-1111-1111-111111111101',
    'Indiranagar Flagship',
    'Plot 42, Indiranagar 100ft Road, Bengaluru',
    '+91 98765 43210',
    24,
    TRUE
  ),
  (
    '11111111-1111-1111-1111-111111111101',
    'Koramangala Outlet',
    '5th Block, Koramangala, Bengaluru',
    '+91 98765 43219',
    18,
    TRUE
  ),
  (
    '11111111-1111-1111-1111-111111111102',
    'Bandra Main',
    'Shop 12, Bandra West, Mumbai',
    '+91 98765 11223',
    14,
    TRUE
  )
ON CONFLICT DO NOTHING;
