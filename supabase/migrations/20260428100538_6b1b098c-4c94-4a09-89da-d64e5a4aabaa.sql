
-- ============================================================
-- ENUMS
-- ============================================================
CREATE TYPE public.app_role AS ENUM ('super_admin', 'admin', 'user');
CREATE TYPE public.complaint_status AS ENUM ('pending', 'in_progress', 'resolved');
CREATE TYPE public.alert_severity AS ENUM ('low', 'medium', 'high', 'critical');

-- ============================================================
-- PROFILES
-- ============================================================
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  avatar_url TEXT,
  email TEXT,
  phone TEXT,
  area_id UUID,
  notify_email BOOLEAN NOT NULL DEFAULT true,
  notify_inapp BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- USER ROLES
-- ============================================================
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role) $$;

CREATE OR REPLACE FUNCTION public.is_admin_or_super(_user_id UUID)
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role IN ('admin','super_admin')) $$;

-- ============================================================
-- CITIES / AREAS / SCHEDULES
-- ============================================================
CREATE TABLE public.cities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  district TEXT NOT NULL DEFAULT 'Hassan',
  state TEXT NOT NULL DEFAULT 'Karnataka',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.cities ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.areas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  city_id UUID NOT NULL REFERENCES public.cities(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  pincode TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(city_id, name)
);
ALTER TABLE public.areas ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.profiles ADD CONSTRAINT profiles_area_fk FOREIGN KEY (area_id) REFERENCES public.areas(id) ON DELETE SET NULL;

CREATE TABLE public.pickup_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  area_id UUID NOT NULL REFERENCES public.areas(id) ON DELETE CASCADE,
  weekday SMALLINT NOT NULL,  -- 0=Sun..6=Sat
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  waste_type TEXT NOT NULL DEFAULT 'mixed',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.pickup_schedules ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_schedules_area ON public.pickup_schedules(area_id);
CREATE INDEX idx_schedules_weekday ON public.pickup_schedules(weekday);

-- ============================================================
-- COMPLAINTS
-- ============================================================
CREATE TABLE public.complaints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  area_id UUID REFERENCES public.areas(id) ON DELETE SET NULL,
  image_url TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  location_name TEXT,
  description TEXT NOT NULL,
  status public.complaint_status NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.complaints ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_complaints_user ON public.complaints(user_id);
CREATE INDEX idx_complaints_status ON public.complaints(status);
CREATE INDEX idx_complaints_created ON public.complaints(created_at DESC);

CREATE TABLE public.complaint_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_id UUID NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
  from_status public.complaint_status,
  to_status public.complaint_status NOT NULL,
  changed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.complaint_status_history ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.missed_pickups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  area_id UUID REFERENCES public.areas(id) ON DELETE SET NULL,
  location TEXT NOT NULL,
  image_url TEXT,
  comment TEXT,
  resolved BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.missed_pickups ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_missed_user ON public.missed_pickups(user_id);

-- ============================================================
-- NOTIFICATIONS / ALERTS / CHAT
-- ============================================================
CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT,
  link TEXT,
  read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_notifications_user ON public.notifications(user_id, read, created_at DESC);

CREATE TABLE public.admin_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source TEXT NOT NULL,
  severity public.alert_severity NOT NULL DEFAULT 'medium',
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  related_table TEXT,
  related_id UUID,
  acknowledged BOOLEAN NOT NULL DEFAULT false,
  acknowledged_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.admin_alerts ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.chat_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'New conversation',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.chat_conversations ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.chat_conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_chat_messages_conv ON public.chat_messages(conversation_id, created_at);

-- ============================================================
-- TRIGGERS: updated_at
-- ============================================================
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

CREATE TRIGGER tr_profiles_updated BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER tr_complaints_updated BEFORE UPDATE ON public.complaints
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER tr_chat_conv_updated BEFORE UPDATE ON public.chat_conversations
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ============================================================
-- TRIGGER: new user → profile + default role + super-admin bootstrap
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email,'@',1)),
    NEW.raw_user_meta_data->>'avatar_url'
  );

  IF lower(NEW.email) = 'joelkazhudadiyil@gmail.com' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'super_admin')
    ON CONFLICT DO NOTHING;
  ELSE
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user')
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================
-- TRIGGER: log complaint status changes + notify user
-- ============================================================
CREATE OR REPLACE FUNCTION public.log_complaint_status_change()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.complaint_status_history (complaint_id, from_status, to_status, changed_by)
    VALUES (NEW.id, NULL, NEW.status, NEW.user_id);
  ELSIF TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO public.complaint_status_history (complaint_id, from_status, to_status, changed_by)
    VALUES (NEW.id, OLD.status, NEW.status, auth.uid());
    INSERT INTO public.notifications (user_id, type, title, body, link)
    VALUES (NEW.user_id, 'complaint_status',
      'Your complaint was updated',
      'Status changed to ' || replace(NEW.status::text,'_',' '),
      '/complaints/' || NEW.id::text);
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER tr_complaint_status
  AFTER INSERT OR UPDATE ON public.complaints
  FOR EACH ROW EXECUTE FUNCTION public.log_complaint_status_change();

-- ============================================================
-- RLS POLICIES
-- ============================================================
-- profiles
CREATE POLICY "profiles self read" ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "profiles admin read" ON public.profiles FOR SELECT USING (public.is_admin_or_super(auth.uid()));
CREATE POLICY "profiles self update" ON public.profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "profiles self insert" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- user_roles
CREATE POLICY "roles self read" ON public.user_roles FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "roles admin read" ON public.user_roles FOR SELECT USING (public.is_admin_or_super(auth.uid()));
CREATE POLICY "roles super manage insert" ON public.user_roles FOR INSERT WITH CHECK (public.has_role(auth.uid(), 'super_admin'));
CREATE POLICY "roles super manage delete" ON public.user_roles FOR DELETE USING (public.has_role(auth.uid(), 'super_admin'));
CREATE POLICY "roles super manage update" ON public.user_roles FOR UPDATE USING (public.has_role(auth.uid(), 'super_admin'));

-- cities / areas / schedules — readable by anyone (incl. anon for landing), editable by admins
CREATE POLICY "cities read" ON public.cities FOR SELECT USING (true);
CREATE POLICY "cities admin write" ON public.cities FOR ALL USING (public.is_admin_or_super(auth.uid())) WITH CHECK (public.is_admin_or_super(auth.uid()));
CREATE POLICY "areas read" ON public.areas FOR SELECT USING (true);
CREATE POLICY "areas admin write" ON public.areas FOR ALL USING (public.is_admin_or_super(auth.uid())) WITH CHECK (public.is_admin_or_super(auth.uid()));
CREATE POLICY "schedules read" ON public.pickup_schedules FOR SELECT USING (true);
CREATE POLICY "schedules admin write" ON public.pickup_schedules FOR ALL USING (public.is_admin_or_super(auth.uid())) WITH CHECK (public.is_admin_or_super(auth.uid()));

-- complaints
CREATE POLICY "complaints own read" ON public.complaints FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "complaints admin read" ON public.complaints FOR SELECT USING (public.is_admin_or_super(auth.uid()));
CREATE POLICY "complaints public read" ON public.complaints FOR SELECT USING (true); -- community feed
CREATE POLICY "complaints insert own" ON public.complaints FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "complaints update own" ON public.complaints FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "complaints admin update" ON public.complaints FOR UPDATE USING (public.is_admin_or_super(auth.uid()));

-- complaint_status_history
CREATE POLICY "history readable for related" ON public.complaint_status_history FOR SELECT USING (
  public.is_admin_or_super(auth.uid())
  OR EXISTS (SELECT 1 FROM public.complaints c WHERE c.id = complaint_id AND c.user_id = auth.uid())
);

-- missed_pickups
CREATE POLICY "missed own read" ON public.missed_pickups FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "missed admin read" ON public.missed_pickups FOR SELECT USING (public.is_admin_or_super(auth.uid()));
CREATE POLICY "missed insert own" ON public.missed_pickups FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "missed admin update" ON public.missed_pickups FOR UPDATE USING (public.is_admin_or_super(auth.uid()));

-- notifications
CREATE POLICY "notif own read" ON public.notifications FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "notif own update" ON public.notifications FOR UPDATE USING (auth.uid() = user_id);
-- inserts come from triggers (security definer) and edge functions; no client insert needed.

-- admin_alerts
CREATE POLICY "alerts admin read" ON public.admin_alerts FOR SELECT USING (public.is_admin_or_super(auth.uid()));
CREATE POLICY "alerts admin update" ON public.admin_alerts FOR UPDATE USING (public.is_admin_or_super(auth.uid()));

-- chat
CREATE POLICY "chat conv own" ON public.chat_conversations FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "chat msg own" ON public.chat_messages FOR ALL
  USING (EXISTS (SELECT 1 FROM public.chat_conversations c WHERE c.id = conversation_id AND c.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.chat_conversations c WHERE c.id = conversation_id AND c.user_id = auth.uid()));

-- ============================================================
-- REALTIME
-- ============================================================
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
ALTER PUBLICATION supabase_realtime ADD TABLE public.complaints;
ALTER PUBLICATION supabase_realtime ADD TABLE public.admin_alerts;

-- ============================================================
-- STORAGE BUCKETS
-- ============================================================
INSERT INTO storage.buckets (id, name, public) VALUES
  ('complaint-photos', 'complaint-photos', true),
  ('missed-pickup-photos', 'missed-pickup-photos', true),
  ('avatars', 'avatars', true)
ON CONFLICT DO NOTHING;

CREATE POLICY "complaint photos public read" ON storage.objects FOR SELECT USING (bucket_id = 'complaint-photos');
CREATE POLICY "complaint photos auth upload" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'complaint-photos' AND auth.uid() IS NOT NULL);
CREATE POLICY "complaint photos owner update" ON storage.objects FOR UPDATE USING (bucket_id = 'complaint-photos' AND auth.uid() = owner);
CREATE POLICY "complaint photos owner delete" ON storage.objects FOR DELETE USING (bucket_id = 'complaint-photos' AND auth.uid() = owner);

CREATE POLICY "missed photos public read" ON storage.objects FOR SELECT USING (bucket_id = 'missed-pickup-photos');
CREATE POLICY "missed photos auth upload" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'missed-pickup-photos' AND auth.uid() IS NOT NULL);

CREATE POLICY "avatars public read" ON storage.objects FOR SELECT USING (bucket_id = 'avatars');
CREATE POLICY "avatars owner write" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'avatars' AND auth.uid() = owner);
CREATE POLICY "avatars owner update" ON storage.objects FOR UPDATE USING (bucket_id = 'avatars' AND auth.uid() = owner);
