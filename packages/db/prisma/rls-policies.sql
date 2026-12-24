-- ============================================================================
-- MIZAN AI — SUPABASE ROW-LEVEL SECURITY (RLS) POLICIES
-- Enforces strict multi-tenant workspace isolation via workspace_members & auth.uid()
-- Run via Supabase SQL Editor or psql after prisma migrate deploy
-- ============================================================================

-- Helper function: maps Supabase auth.uid() to internal users.id
CREATE OR REPLACE FUNCTION public.mizan_current_user_id()
RETURNS TEXT
LANGUAGE SQL
STABLE
SECURITY DEFINER
AS $$
  SELECT id FROM public.users WHERE auth_user_id = auth.uid()::text LIMIT 1;
$$;

-- Helper function: checks if current authenticated user belongs to a workspace
CREATE OR REPLACE FUNCTION public.mizan_is_workspace_member(target_workspace_id TEXT)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    WHERE wm.workspace_id = target_workspace_id
      AND wm.user_id = public.mizan_current_user_id()
  );
$$;

-- Helper function: checks if current user has write access (OWNER, ADMIN, ACCOUNTANT)
CREATE OR REPLACE FUNCTION public.mizan_can_write_workspace(target_workspace_id TEXT)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    WHERE wm.workspace_id = target_workspace_id
      AND wm.user_id = public.mizan_current_user_id()
      AND wm.role IN ('OWNER', 'ADMIN', 'ACCOUNTANT')
  );
$$;

-- Enable RLS across all tenant-scoped tables
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connected_integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products_skus ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.raw_ingestion_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.canonical_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budgets_and_scenarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.capstone_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_insights ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_training_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;

-- Users: self read/update only
CREATE POLICY users_select_self ON public.users
  FOR SELECT USING (auth_user_id = auth.uid()::text);
CREATE POLICY users_update_self ON public.users
  FOR UPDATE USING (auth_user_id = auth.uid()::text);

-- Workspaces: members can select; owners/admins can update; authenticated user can create
CREATE POLICY workspaces_select_member ON public.workspaces
  FOR SELECT USING (public.mizan_is_workspace_member(id) OR owner_id = public.mizan_current_user_id());
CREATE POLICY workspaces_insert_owner ON public.workspaces
  FOR INSERT WITH CHECK (owner_id = public.mizan_current_user_id());
CREATE POLICY workspaces_update_admin ON public.workspaces
  FOR UPDATE USING (public.mizan_can_write_workspace(id));
CREATE POLICY workspaces_delete_owner ON public.workspaces
  FOR DELETE USING (owner_id = public.mizan_current_user_id());

-- Workspace members
CREATE POLICY members_select_workspace ON public.workspace_members
  FOR SELECT USING (public.mizan_is_workspace_member(workspace_id));
CREATE POLICY members_manage_owner ON public.workspace_members
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.workspace_members wm
      WHERE wm.workspace_id = workspace_members.workspace_id
        AND wm.user_id = public.mizan_current_user_id()
        AND wm.role IN ('OWNER', 'ADMIN')
    )
  );

-- Standard workspace-scoped read/write policies
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'connected_integrations',
    'products_skus',
    'raw_ingestion_events',
    'canonical_transactions',
    'budgets_and_scenarios',
    'capstone_projects',
    'ai_conversations',
    'ai_insights',
    'subscriptions'
  ] LOOP
    EXECUTE format(
      'CREATE POLICY %I_select ON public.%I FOR SELECT USING (public.mizan_is_workspace_member(workspace_id));',
      tbl, tbl
    );
    EXECUTE format(
      'CREATE POLICY %I_write ON public.%I FOR ALL USING (public.mizan_can_write_workspace(workspace_id)) WITH CHECK (public.mizan_can_write_workspace(workspace_id));',
      tbl, tbl
    );
  END LOOP;
END $$;

-- AI Messages scoped via parent conversation's workspace
CREATE POLICY ai_messages_select ON public.ai_messages
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.ai_conversations c
      WHERE c.id = ai_messages.conversation_id
        AND public.mizan_is_workspace_member(c.workspace_id)
    )
  );
CREATE POLICY ai_messages_insert ON public.ai_messages
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.ai_conversations c
      WHERE c.id = ai_messages.conversation_id
        AND public.mizan_is_workspace_member(c.workspace_id)
    )
  );

-- AI Training Logs: members can insert/rate their own workspace logs
CREATE POLICY ai_training_logs_workspace ON public.ai_training_logs
  FOR ALL USING (public.mizan_is_workspace_member(workspace_id))
  WITH CHECK (public.mizan_is_workspace_member(workspace_id));
