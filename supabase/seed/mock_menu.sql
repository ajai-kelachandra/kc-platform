-- Sample menu for testing. Run in the Supabase SQL Editor.
-- Adds 5 categories and 18 dishes, some with sizes and add-ons. Safe to run twice: existing names are skipped.
-- With more than one restaurant, type the restaurant's exact name between the quotes below.

DO $$
DECLARE
  v_name TEXT := 'Mid Town';
  v_restaurant UUID;
  v_category UUID;
  v_item UUID;
  v_addon UUID;
  d JSONB;
  x JSONB;
  v_order INTEGER := 0;
BEGIN
  IF v_name = '' AND (SELECT count(*) FROM restaurants) <> 1 THEN
    RAISE EXCEPTION 'Set v_name to one of: %', (SELECT string_agg(name, ', ') FROM restaurants);
  END IF;
  SELECT id INTO v_restaurant FROM restaurants WHERE v_name = '' OR name = v_name;
  IF v_restaurant IS NULL THEN RAISE EXCEPTION 'No restaurant is called "%".', v_name; END IF;

  FOR d IN SELECT * FROM jsonb_array_elements('[
    {"c":"Starters","n":"Paneer Tikka","p":220,"v":true,"d":"Char-grilled paneer with mint chutney"},
    {"c":"Starters","n":"Chicken 65","p":240,"v":false,"d":"Spicy fried chicken with curry leaves"},
    {"c":"Starters","n":"Gobi Manchurian","p":180,"v":true,"d":"Crisp cauliflower in a tangy sauce"},
    {"c":"Starters","n":"Fish Fry","p":260,"v":false,"d":"Kerala style, shallow fried"},
    {"c":"Biryani","n":"Chicken Biryani","p":220,"v":false,"d":"Malabar style with raita","sizes":[["Half",0],["Full",160]],"extras":[["Boiled egg",20],["Extra raita",25]]},
    {"c":"Biryani","n":"Mutton Biryani","p":320,"v":false,"d":"Slow cooked tender mutton","sizes":[["Half",0],["Full",220]],"extras":[["Boiled egg",20],["Extra raita",25]]},
    {"c":"Biryani","n":"Veg Biryani","p":170,"v":true,"d":"Seasonal vegetables and basmati rice","sizes":[["Half",0],["Full",120]],"extras":[["Extra raita",25]]},
    {"c":"Main course","n":"Butter Chicken","p":280,"v":false,"d":"Creamy tomato gravy"},
    {"c":"Main course","n":"Paneer Butter Masala","p":240,"v":true,"d":"Soft paneer in a rich gravy"},
    {"c":"Main course","n":"Beef Roast","p":260,"v":false,"d":"Dry roast with coconut slices"},
    {"c":"Main course","n":"Dal Tadka","p":150,"v":true,"d":"Yellow lentils with garlic tempering"},
    {"c":"Breads","n":"Kerala Parotta","p":20,"v":true,"d":"Flaky layered flatbread"},
    {"c":"Breads","n":"Butter Naan","p":50,"v":true,"d":"Baked in a tandoor"},
    {"c":"Breads","n":"Appam","p":18,"v":true,"d":"Soft centre with crisp edges"},
    {"c":"Drinks","n":"Fresh Lime Juice","p":50,"v":true,"d":"Sweet, salted or mixed","sizes":[["Regular",0],["Large",30]]},
    {"c":"Drinks","n":"Mango Lassi","p":90,"v":true,"d":"Thick yoghurt drink"},
    {"c":"Drinks","n":"Masala Chai","p":25,"v":true,"d":"Spiced milk tea"},
    {"c":"Drinks","n":"Cold Coffee","p":110,"v":true,"d":"Blended with ice","extras":[["Ice cream scoop",40]]}
  ]'::jsonb) LOOP
    v_order := v_order + 1;

    SELECT id INTO v_category FROM menu_categories WHERE restaurant_id = v_restaurant AND name = d->>'c' LIMIT 1;
    IF v_category IS NULL THEN
      INSERT INTO menu_categories (restaurant_id, name, display_order) VALUES (v_restaurant, d->>'c', v_order)
      RETURNING id INTO v_category;
    END IF;

    CONTINUE WHEN EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = v_restaurant AND name = d->>'n');

    INSERT INTO menu_items (restaurant_id, category_id, name, description, base_price, display_order, dietary_labels)
    VALUES (v_restaurant, v_category, d->>'n', d->>'d', (d->>'p')::numeric, v_order,
      CASE WHEN (d->>'v')::boolean THEN '["veg"]'::jsonb ELSE '[]'::jsonb END)
    RETURNING id INTO v_item;

    -- Each size is the dish price plus the extra amount
    FOR x IN SELECT * FROM jsonb_array_elements(COALESCE(d->'sizes', '[]'::jsonb)) LOOP
      INSERT INTO menu_variants (item_id, name, price_adjustment, display_order)
      VALUES (v_item, x->>0, (x->>1)::numeric, (x->>1)::integer);
    END LOOP;

    FOR x IN SELECT * FROM jsonb_array_elements(COALESCE(d->'extras', '[]'::jsonb)) LOOP
      INSERT INTO menu_addons (restaurant_id, name, price, selection_group, min_selections, max_selections)
      VALUES (v_restaurant, x->>0, (x->>1)::numeric, 'Extras', 0, jsonb_array_length(d->'extras'))
      RETURNING id INTO v_addon;
      INSERT INTO menu_item_addons (item_id, addon_id) VALUES (v_item, v_addon);
    END LOOP;
  END LOOP;
END;
$$;

SELECT 'Sample menu is ready' AS result;
