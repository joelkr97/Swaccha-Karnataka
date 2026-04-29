
-- Harden function
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

-- ============================================================
-- SEED CITIES + AREAS + SCHEDULES (Hassan district, Karnataka)
-- ============================================================
DO $$
DECLARE
  city_rec RECORD;
  area_rec RECORD;
  city_data JSONB := '[
    {"name":"Hassan","areas":["Hemavathi Nagar","Vidyanagar","K.R. Puram","Race Course Road","Bus Stand Area","Shankarapuram","Jayanagar"]},
    {"name":"Arsikere","areas":["Railway Colony","M.G. Road","Hosur Road","Tiptur Road","Town Center"]},
    {"name":"Channarayapatna","areas":["B.M. Road","Hirisave Road","Bypass Road","Old Town","Shravanabelagola Road"]},
    {"name":"Holenarasipura","areas":["Gandhi Nagar","Hemavathi Bridge","Main Road","Arkalgud Road"]},
    {"name":"Sakleshpur","areas":["Coffee Estate Road","B.C. Road","Ghat Road","Manjarabad Fort Area","Bisle Road"]},
    {"name":"Belur","areas":["Temple Street","Halebidu Road","Channapatna Road","Bus Stand"]},
    {"name":"Halebidu","areas":["Hoysaleswara Temple Road","Belur Road","Kedareshwara Area","Lake View"]},
    {"name":"Arkalgud","areas":["Kaveri Road","Holenarasipura Road","Main Bazaar","Hattihole"]}
  ]'::JSONB;
  city_obj JSONB;
  area_name TEXT;
  new_city_id UUID;
  new_area_id UUID;
  d INT;
  is_morning BOOLEAN;
  start_t TIME;
  end_t TIME;
BEGIN
  FOR city_obj IN SELECT * FROM jsonb_array_elements(city_data) LOOP
    INSERT INTO public.cities (name) VALUES (city_obj->>'name')
    ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
    RETURNING id INTO new_city_id;

    FOR area_name IN SELECT jsonb_array_elements_text(city_obj->'areas') LOOP
      INSERT INTO public.areas (city_id, name) VALUES (new_city_id, area_name)
      ON CONFLICT (city_id, name) DO UPDATE SET name = EXCLUDED.name
      RETURNING id INTO new_area_id;

      -- random morning/evening choice for this area
      is_morning := (random() < 0.6);
      IF is_morning THEN
        start_t := (TIME '06:30' + (floor(random()*4)::int * INTERVAL '15 minutes'))::TIME;
        end_t   := start_t + INTERVAL '90 minutes';
      ELSE
        start_t := (TIME '17:30' + (floor(random()*4)::int * INTERVAL '15 minutes'))::TIME;
        end_t   := start_t + INTERVAL '90 minutes';
      END IF;

      -- 3 pickup days per week (Mon, Wed, Fri OR Tue, Thu, Sat)
      IF random() < 0.5 THEN
        FOREACH d IN ARRAY ARRAY[1,3,5] LOOP
          INSERT INTO public.pickup_schedules(area_id, weekday, start_time, end_time, waste_type)
          VALUES (new_area_id, d, start_t, end_t, 'mixed');
        END LOOP;
      ELSE
        FOREACH d IN ARRAY ARRAY[2,4,6] LOOP
          INSERT INTO public.pickup_schedules(area_id, weekday, start_time, end_time, waste_type)
          VALUES (new_area_id, d, start_t, end_t, 'mixed');
        END LOOP;
      END IF;
    END LOOP;
  END LOOP;
END $$;
