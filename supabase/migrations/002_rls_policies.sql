-- ============================================================================
-- FlowCanvas - Row Level Security (RLS) Policies for Supabase
-- Owner: Adam Abdelazim (Database & Authentication)
-- ============================================================================

-- Enable RLS on all user-data tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workflows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.execution_history ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- Profiles Policies: Users can read and update only their own profile
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- ----------------------------------------------------------------------------
-- Workflows Policies: Strict per-user ownership isolation
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "workflows_select_own_or_public" ON public.workflows;
CREATE POLICY "workflows_select_own_or_public"
  ON public.workflows FOR SELECT
  USING (auth.uid() = owner_id OR is_public = TRUE);

DROP POLICY IF EXISTS "workflows_insert_own" ON public.workflows;
CREATE POLICY "workflows_insert_own"
  ON public.workflows FOR INSERT
  WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS "workflows_update_own" ON public.workflows;
CREATE POLICY "workflows_update_own"
  ON public.workflows FOR UPDATE
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS "workflows_delete_own" ON public.workflows;
CREATE POLICY "workflows_delete_own"
  ON public.workflows FOR DELETE
  USING (auth.uid() = owner_id);

-- ----------------------------------------------------------------------------
-- Execution History Policies: Users can only view/insert their own runs
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "execution_history_select_own" ON public.execution_history;
CREATE POLICY "execution_history_select_own"
  ON public.execution_history FOR SELECT
  USING (auth.uid() = owner_id);

DROP POLICY IF EXISTS "execution_history_insert_own" ON public.execution_history;
CREATE POLICY "execution_history_insert_own"
  ON public.execution_history FOR INSERT
  WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS "execution_history_delete_own" ON public.execution_history;
CREATE POLICY "execution_history_delete_own"
  ON public.execution_history FOR DELETE
  USING (auth.uid() = owner_id);
