-- ==============================================================================
-- SUITE SOULMAR · DATABASE SCHEMA & POLICIES (PostgreSQL / Supabase)
-- Timezone: America/Bogota | Week: Monday to Sunday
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
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Editorial Fichas Table
CREATE TABLE IF NOT EXISTS public.editorial_fichas (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  topic TEXT,
  original_idea TEXT,
  hook TEXT,
  subtitle TEXT,
  description TEXT,
  hashtags TEXT[] DEFAULT '{}',
  format TEXT NOT NULL DEFAULT 'Reel',
  assignee_id TEXT REFERENCES public.profiles(id),
  reviewer_id TEXT REFERENCES public.profiles(id),
  collaborator_ids TEXT[] DEFAULT '{}',
  main_cover_asset_id TEXT REFERENCES public.assets(id),
  main_cover_url TEXT,
  variant_asset_ids TEXT[] DEFAULT '{}',
  attached_asset_ids TEXT[] DEFAULT '{}',
  stage TEXT NOT NULL CHECK (stage IN ('planificacion', 'produccion', 'revision', 'publicada')),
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
  scheduled_time TIME,
  published_at TIMESTAMPTZ,
  published_date DATE,
  published_by TEXT REFERENCES public.profiles(id),
  published_url TEXT,
  cancelled_at TIMESTAMPTZ,
  cancelled_reason TEXT,
  custom_copy TEXT,
  custom_hashtags TEXT[],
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

-- Enable Row Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.editorial_fichas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.channel_distributions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_interventions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ficha_comments ENABLE ROW LEVEL SECURITY;

-- Allow authenticated operational users (Rich Moshe & Mariana Caicedo)
CREATE POLICY "Allow operational users full access" ON public.profiles FOR ALL USING (true);
CREATE POLICY "Allow editorial fichas access" ON public.editorial_fichas FOR ALL USING (true);
CREATE POLICY "Allow channel distributions access" ON public.channel_distributions FOR ALL USING (true);
CREATE POLICY "Allow weekly tasks access" ON public.weekly_tasks FOR ALL USING (true);
CREATE POLICY "Allow interventions access" ON public.company_interventions FOR ALL USING (true);
CREATE POLICY "Allow assets access" ON public.assets FOR ALL USING (true);
CREATE POLICY "Allow activity events access" ON public.activity_events FOR ALL USING (true);
CREATE POLICY "Allow comments access" ON public.ficha_comments FOR ALL USING (true);
