-- New plan pricing: Starter 1999, Business 3999, Enterprise 5999 (INR / month)
UPDATE subscription_plans SET monthly_price = 1999.00, updated_at = now() WHERE id = '00000000-0000-0000-0000-000000000001';
UPDATE subscription_plans SET monthly_price = 3999.00, updated_at = now() WHERE id = '00000000-0000-0000-0000-000000000002';
UPDATE subscription_plans SET monthly_price = 5999.00, updated_at = now() WHERE id = '00000000-0000-0000-0000-000000000003';
