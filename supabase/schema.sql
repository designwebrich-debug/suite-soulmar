-- ==============================================================================
-- SUITE SOULMAR · DATABASE SCHEMA & POLICIES (PostgreSQL / Supabase)
-- Timezone: America/Bogota | Week: Monday to Sunday
-- Architecture: Silicon Valley Offline-First + Realtime CDC Replication
-- ==============================================================================

-- 1. Profiles Table
CREATE TABLE IF NOT EXISTS public.profiles (
  id TEXT PRIMARY KEY, -- 'rich-moshe' | 'mariana-caicedo'
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role_title TEXT NOT NULL, -- Visible title: 'Administrador', 'Doctora'
  system_role TEXT NOT NULL CHECK (system_role IN ('admin', 'doctor')), -- Protected role
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Assets Table
CREATE TABLE IF NOT EXISTS public.assets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('portada_principal', 'variante', 'imagen', 'archivo')),
  file_size BIGINT,
  mime_type TEXT,
  referenced_ficha_ids TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Editorial Fichas Table
CREATE TABLE IF NOT EXISTS public.editorial_fichas (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  topic TEXT DEFAULT '',
  original_idea TEXT DEFAULT '',
  hook TEXT DEFAULT '',
  subtitle TEXT DEFAULT '',
  description TEXT DEFAULT '',
  hashtags TEXT[] DEFAULT '{}',
  format TEXT NOT NULL DEFAULT 'Reel',
  assignee_id TEXT REFERENCES public.profiles(id),
  reviewer_id TEXT REFERENCES public.profiles(id),
  collaborator_ids TEXT[] DEFAULT '{}',
  main_cover_asset_id TEXT,
  main_cover_url TEXT,
  variant_asset_ids TEXT[] DEFAULT '{}',
  attached_asset_ids TEXT[] DEFAULT '{}',
  stage TEXT NOT NULL CHECK (stage IN ('planificacion', 'produccion', 'revision', 'aprobada', 'publicada')),
  internal_due_date DATE,
  version INT NOT NULL DEFAULT 1,
  change_request_note TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Channel Distributions Table
CREATE TABLE IF NOT EXISTS public.channel_distributions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ficha_id TEXT NOT NULL REFERENCES public.editorial_fichas(id) ON DELETE CASCADE,
  channel_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pendiente', 'programada', 'publicada', 'cancelada')),
  scheduled_date DATE,
  scheduled_time TEXT,
  published_at TIMESTAMPTZ,
  published_date DATE,
  published_by TEXT REFERENCES public.profiles(id),
  published_url TEXT,
  cancelled_at TIMESTAMPTZ,
  cancelled_reason TEXT,
  custom_copy TEXT,
  custom_hashtags TEXT[] DEFAULT '{}',
  custom_cover_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (ficha_id, channel_id)
);

-- 5. Weekly Tasks Table
CREATE TABLE IF NOT EXISTS public.weekly_tasks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  assignee_id TEXT NOT NULL REFERENCES public.profiles(id),
  due_date DATE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pendiente', 'completada', 'cancelada')),
  completed_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  cancel_reason TEXT,
  ficha_id TEXT REFERENCES public.editorial_fichas(id) ON DELETE SET NULL,
  intervention_id TEXT,
  is_rolled_over BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Company Interventions Table
CREATE TABLE IF NOT EXISTS public.company_interventions (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  date DATE NOT NULL,
  assignee_id TEXT NOT NULL REFERENCES public.profiles(id),
  summary TEXT NOT NULL,
  evidence_url TEXT,
  ficha_id TEXT REFERENCES public.editorial_fichas(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Audit History Table
CREATE TABLE IF NOT EXISTS public.activity_events (
  id TEXT PRIMARY KEY,
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  author_id TEXT NOT NULL REFERENCES public.profiles(id),
  author_name TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  action TEXT NOT NULL,
  details TEXT NOT NULL,
  metadata JSONB DEFAULT '{}'::jsonb
);

-- 8. Comments & Feedback Table
CREATE TABLE IF NOT EXISTS public.ficha_comments (
  id TEXT PRIMARY KEY,
  ficha_id TEXT NOT NULL REFERENCES public.editorial_fichas(id) ON DELETE CASCADE,
  author_id TEXT NOT NULL REFERENCES public.profiles(id),
  author_name TEXT NOT NULL,
  text TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('comentario', 'solicitud_cambio', 'aprobacion')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Seed Official Profiles to satisfy foreign keys
INSERT INTO public.profiles (id, name, email, role_title, system_role, avatar_url)
VALUES 
  ('rich-moshe', 'Rich Moshe', 'rich@soulmar.org', 'Administrador', 'admin', '/assets/avatars/rich.png'),
  ('mariana-caicedo', 'Dra. Mariana Caicedo', 'mariana@soulmar.org', 'Doctora', 'doctor', '/assets/avatars/mariana.png')
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  role_title = EXCLUDED.role_title,
  system_role = EXCLUDED.system_role;

-- Enable Row Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.editorial_fichas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.channel_distributions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_interventions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ficha_comments ENABLE ROW LEVEL SECURITY;

-- Clean existing policies if re-run
DROP POLICY IF EXISTS "Allow public full access to profiles" ON public.profiles;
DROP POLICY IF EXISTS "Allow public full access to editorial_fichas" ON public.editorial_fichas;
DROP POLICY IF EXISTS "Allow public full access to channel_distributions" ON public.channel_distributions;
DROP POLICY IF EXISTS "Allow public full access to weekly_tasks" ON public.weekly_tasks;
DROP POLICY IF EXISTS "Allow public full access to company_interventions" ON public.company_interventions;
DROP POLICY IF EXISTS "Allow public full access to assets" ON public.assets;
DROP POLICY IF EXISTS "Allow public full access to activity_events" ON public.activity_events;
DROP POLICY IF EXISTS "Allow public full access to ficha_comments" ON public.ficha_comments;

-- Create resilient public access policies
CREATE POLICY "Allow public full access to profiles" ON public.profiles FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY "Allow public full access to editorial_fichas" ON public.editorial_fichas FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY "Allow public full access to channel_distributions" ON public.channel_distributions FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY "Allow public full access to weekly_tasks" ON public.weekly_tasks FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY "Allow public full access to company_interventions" ON public.company_interventions FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY "Allow public full access to assets" ON public.assets FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY "Allow public full access to activity_events" ON public.activity_events FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY "Allow public full access to ficha_comments" ON public.ficha_comments FOR ALL TO public USING (true) WITH CHECK (true);

-- Enable Realtime publication
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    CREATE PUBLICATION supabase_realtime;
  END IF;
END $$;

ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
ALTER PUBLICATION supabase_realtime ADD TABLE public.editorial_fichas;
ALTER PUBLICATION supabase_realtime ADD TABLE public.channel_distributions;
ALTER PUBLICATION supabase_realtime ADD TABLE public.weekly_tasks;
ALTER PUBLICATION supabase_realtime ADD TABLE public.company_interventions;
ALTER PUBLICATION supabase_realtime ADD TABLE public.assets;
ALTER PUBLICATION supabase_realtime ADD TABLE public.activity_events;
ALTER PUBLICATION supabase_realtime ADD TABLE public.ficha_comments;
