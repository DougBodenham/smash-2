-- Migration: Add user_id (created_by) columns with team-shared access
-- Created: 2025-01-15
-- Description: Adds created_by columns for ownership tracking, with team-wide read access

-- ============================================================================
-- PART 1: Add created_by columns to main entity tables
-- ============================================================================

ALTER TABLE projects ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id);
ALTER TABLE quotes ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id);
ALTER TABLE purchase_orders ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id);
ALTER TABLE budgets ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id);
ALTER TABLE moodboards ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id);
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id);

-- ============================================================================
-- PART 2: Create indexes for performance
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_projects_created_by ON projects(created_by);
CREATE INDEX IF NOT EXISTS idx_quotes_created_by ON quotes(created_by);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_created_by ON purchase_orders(created_by);
CREATE INDEX IF NOT EXISTS idx_budgets_created_by ON budgets(created_by);
CREATE INDEX IF NOT EXISTS idx_moodboards_created_by ON moodboards(created_by);
CREATE INDEX IF NOT EXISTS idx_tasks_created_by ON tasks(created_by);

-- ============================================================================
-- PART 3: Create user_project_pins table for dashboard pinning
-- ============================================================================

CREATE TABLE IF NOT EXISTS user_project_pins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, project_id)
);

CREATE INDEX IF NOT EXISTS idx_user_project_pins_user_id ON user_project_pins(user_id);
CREATE INDEX IF NOT EXISTS idx_user_project_pins_project_id ON user_project_pins(project_id);

-- ============================================================================
-- PART 4: Create helper function to check if user is admin
-- ============================================================================

CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN (
    SELECT email IN ('dab@thefurniturepractice.com', 'tr@thefurniturepractice.com')
    FROM auth.users
    WHERE id = auth.uid()
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- PART 5: Enable Row Level Security (RLS)
-- ============================================================================

ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE moodboards ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE line_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE budget_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE budget_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE po_line_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE floor_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE moodboard_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE programme_stages ENABLE ROW LEVEL SECURITY;
ALTER TABLE programme_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE subsidiaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_project_pins ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- PART 6: RLS Policies for PROJECTS
-- ============================================================================

CREATE POLICY "Team can view all projects" ON projects
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Users can insert own projects" ON projects
  FOR INSERT WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Creator or admin can update projects" ON projects
  FOR UPDATE USING (auth.uid() = created_by OR is_admin());

CREATE POLICY "Creator or admin can delete projects" ON projects
  FOR DELETE USING (auth.uid() = created_by OR is_admin());

-- ============================================================================
-- PART 7: RLS Policies for QUOTES
-- ============================================================================

CREATE POLICY "Team can view all quotes" ON quotes
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Users can insert own quotes" ON quotes
  FOR INSERT WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Creator or admin can update quotes" ON quotes
  FOR UPDATE USING (auth.uid() = created_by OR is_admin());

CREATE POLICY "Creator or admin can delete quotes" ON quotes
  FOR DELETE USING (auth.uid() = created_by OR is_admin());

-- ============================================================================
-- PART 8: RLS Policies for PURCHASE_ORDERS
-- ============================================================================

CREATE POLICY "Team can view all purchase_orders" ON purchase_orders
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Users can insert own purchase_orders" ON purchase_orders
  FOR INSERT WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Creator or admin can update purchase_orders" ON purchase_orders
  FOR UPDATE USING (auth.uid() = created_by OR is_admin());

CREATE POLICY "Creator or admin can delete purchase_orders" ON purchase_orders
  FOR DELETE USING (auth.uid() = created_by OR is_admin());

-- ============================================================================
-- PART 9: RLS Policies for BUDGETS
-- ============================================================================

CREATE POLICY "Team can view all budgets" ON budgets
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Users can insert own budgets" ON budgets
  FOR INSERT WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Creator or admin can update budgets" ON budgets
  FOR UPDATE USING (auth.uid() = created_by OR is_admin());

CREATE POLICY "Creator or admin can delete budgets" ON budgets
  FOR DELETE USING (auth.uid() = created_by OR is_admin());

-- ============================================================================
-- PART 10: RLS Policies for MOODBOARDS
-- ============================================================================

CREATE POLICY "Team can view all moodboards" ON moodboards
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Users can insert own moodboards" ON moodboards
  FOR INSERT WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Creator or admin can update moodboards" ON moodboards
  FOR UPDATE USING (auth.uid() = created_by OR is_admin());

CREATE POLICY "Creator or admin can delete moodboards" ON moodboards
  FOR DELETE USING (auth.uid() = created_by OR is_admin());

-- ============================================================================
-- PART 11: RLS Policies for TASKS
-- ============================================================================

CREATE POLICY "Team can view all tasks" ON tasks
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Users can insert own tasks" ON tasks
  FOR INSERT WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Creator, assignee, or admin can update tasks" ON tasks
  FOR UPDATE USING (auth.uid() = created_by OR auth.uid() = assigned_to OR is_admin());

CREATE POLICY "Creator or admin can delete tasks" ON tasks
  FOR DELETE USING (auth.uid() = created_by OR is_admin());

-- ============================================================================
-- PART 12: RLS Policies for JOBS (child of projects via project_id)
-- ============================================================================

CREATE POLICY "Team can view all jobs" ON jobs
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Project owner or admin can insert jobs" ON jobs
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM projects WHERE projects.id = project_id AND (projects.created_by = auth.uid() OR is_admin()))
  );

CREATE POLICY "Project owner or admin can update jobs" ON jobs
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM projects WHERE projects.id = project_id AND (projects.created_by = auth.uid() OR is_admin()))
  );

CREATE POLICY "Project owner or admin can delete jobs" ON jobs
  FOR DELETE USING (
    EXISTS (SELECT 1 FROM projects WHERE projects.id = project_id AND (projects.created_by = auth.uid() OR is_admin()))
  );

-- ============================================================================
-- PART 13: RLS Policies for LINE_ITEMS (child of quotes via quote_id)
-- ============================================================================

CREATE POLICY "Team can view all line_items" ON line_items
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Quote owner or admin can insert line_items" ON line_items
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM quotes WHERE quotes.id = quote_id AND (quotes.created_by = auth.uid() OR is_admin()))
  );

CREATE POLICY "Quote owner or admin can update line_items" ON line_items
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM quotes WHERE quotes.id = quote_id AND (quotes.created_by = auth.uid() OR is_admin()))
  );

CREATE POLICY "Quote owner or admin can delete line_items" ON line_items
  FOR DELETE USING (
    EXISTS (SELECT 1 FROM quotes WHERE quotes.id = quote_id AND (quotes.created_by = auth.uid() OR is_admin()))
  );

-- ============================================================================
-- PART 14: RLS Policies for BUDGET_SECTIONS (child of budgets via budget_id)
-- ============================================================================

CREATE POLICY "Team can view all budget_sections" ON budget_sections
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Budget owner or admin can insert budget_sections" ON budget_sections
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM budgets WHERE budgets.id = budget_id AND (budgets.created_by = auth.uid() OR is_admin()))
  );

CREATE POLICY "Budget owner or admin can update budget_sections" ON budget_sections
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM budgets WHERE budgets.id = budget_id AND (budgets.created_by = auth.uid() OR is_admin()))
  );

CREATE POLICY "Budget owner or admin can delete budget_sections" ON budget_sections
  FOR DELETE USING (
    EXISTS (SELECT 1 FROM budgets WHERE budgets.id = budget_id AND (budgets.created_by = auth.uid() OR is_admin()))
  );

-- ============================================================================
-- PART 15: RLS Policies for BUDGET_ITEMS (child of budgets via budget_id)
-- Note: budget_items has direct budget_id column, no need to join through sections
-- ============================================================================

CREATE POLICY "Team can view all budget_items" ON budget_items
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Budget owner or admin can insert budget_items" ON budget_items
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM budgets WHERE budgets.id = budget_id AND (budgets.created_by = auth.uid() OR is_admin()))
  );

CREATE POLICY "Budget owner or admin can update budget_items" ON budget_items
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM budgets WHERE budgets.id = budget_id AND (budgets.created_by = auth.uid() OR is_admin()))
  );

CREATE POLICY "Budget owner or admin can delete budget_items" ON budget_items
  FOR DELETE USING (
    EXISTS (SELECT 1 FROM budgets WHERE budgets.id = budget_id AND (budgets.created_by = auth.uid() OR is_admin()))
  );

-- ============================================================================
-- PART 16: RLS Policies for PO_LINE_ITEMS (child of purchase_orders via purchase_order_id)
-- ============================================================================

CREATE POLICY "Team can view all po_line_items" ON po_line_items
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "PO owner or admin can insert po_line_items" ON po_line_items
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM purchase_orders WHERE purchase_orders.id = purchase_order_id AND (purchase_orders.created_by = auth.uid() OR is_admin()))
  );

CREATE POLICY "PO owner or admin can update po_line_items" ON po_line_items
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM purchase_orders WHERE purchase_orders.id = purchase_order_id AND (purchase_orders.created_by = auth.uid() OR is_admin()))
  );

CREATE POLICY "PO owner or admin can delete po_line_items" ON po_line_items
  FOR DELETE USING (
    EXISTS (SELECT 1 FROM purchase_orders WHERE purchase_orders.id = purchase_order_id AND (purchase_orders.created_by = auth.uid() OR is_admin()))
  );

-- ============================================================================
-- PART 17: RLS Policies for FLOOR_PLANS (child of jobs via job_id)
-- Need to traverse: floor_plans.job_id -> jobs.project_id -> projects.created_by
-- ============================================================================

CREATE POLICY "Team can view all floor_plans" ON floor_plans
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Project owner or admin can insert floor_plans" ON floor_plans
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM jobs
      JOIN projects ON projects.id = jobs.project_id
      WHERE jobs.id = job_id AND (projects.created_by = auth.uid() OR is_admin())
    )
  );

CREATE POLICY "Project owner or admin can update floor_plans" ON floor_plans
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM jobs
      JOIN projects ON projects.id = jobs.project_id
      WHERE jobs.id = job_id AND (projects.created_by = auth.uid() OR is_admin())
    )
  );

CREATE POLICY "Project owner or admin can delete floor_plans" ON floor_plans
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM jobs
      JOIN projects ON projects.id = jobs.project_id
      WHERE jobs.id = job_id AND (projects.created_by = auth.uid() OR is_admin())
    )
  );

-- ============================================================================
-- PART 18: RLS Policies for MOODBOARD_ITEMS (child of moodboards via moodboard_id)
-- ============================================================================

CREATE POLICY "Team can view all moodboard_items" ON moodboard_items
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Moodboard owner or admin can insert moodboard_items" ON moodboard_items
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM moodboards WHERE moodboards.id = moodboard_id AND (moodboards.created_by = auth.uid() OR is_admin()))
  );

CREATE POLICY "Moodboard owner or admin can update moodboard_items" ON moodboard_items
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM moodboards WHERE moodboards.id = moodboard_id AND (moodboards.created_by = auth.uid() OR is_admin()))
  );

CREATE POLICY "Moodboard owner or admin can delete moodboard_items" ON moodboard_items
  FOR DELETE USING (
    EXISTS (SELECT 1 FROM moodboards WHERE moodboards.id = moodboard_id AND (moodboards.created_by = auth.uid() OR is_admin()))
  );

-- ============================================================================
-- PART 19: RLS Policies for PROGRAMME_STAGES (child of projects via project_id)
-- ============================================================================

CREATE POLICY "Team can view all programme_stages" ON programme_stages
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Project owner or admin can insert programme_stages" ON programme_stages
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM projects WHERE projects.id = project_id AND (projects.created_by = auth.uid() OR is_admin()))
  );

CREATE POLICY "Project owner or admin can update programme_stages" ON programme_stages
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM projects WHERE projects.id = project_id AND (projects.created_by = auth.uid() OR is_admin()))
  );

CREATE POLICY "Project owner or admin can delete programme_stages" ON programme_stages
  FOR DELETE USING (
    EXISTS (SELECT 1 FROM projects WHERE projects.id = project_id AND (projects.created_by = auth.uid() OR is_admin()))
  );

-- ============================================================================
-- PART 20: RLS Policies for PROGRAMME_TASKS (child of programme_stages via stage_id)
-- Need to traverse: programme_tasks.stage_id -> programme_stages.project_id -> projects.created_by
-- ============================================================================

CREATE POLICY "Team can view all programme_tasks" ON programme_tasks
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Project owner or admin can insert programme_tasks" ON programme_tasks
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM programme_stages
      JOIN projects ON projects.id = programme_stages.project_id
      WHERE programme_stages.id = stage_id AND (projects.created_by = auth.uid() OR is_admin())
    )
  );

CREATE POLICY "Project owner or admin can update programme_tasks" ON programme_tasks
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM programme_stages
      JOIN projects ON projects.id = programme_stages.project_id
      WHERE programme_stages.id = stage_id AND (projects.created_by = auth.uid() OR is_admin())
    )
  );

CREATE POLICY "Project owner or admin can delete programme_tasks" ON programme_tasks
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM programme_stages
      JOIN projects ON projects.id = programme_stages.project_id
      WHERE programme_stages.id = stage_id AND (projects.created_by = auth.uid() OR is_admin())
    )
  );

-- ============================================================================
-- PART 21: RLS Policies for shared master data (CLIENTS, SUBSIDIARIES, SUPPLIERS)
-- ============================================================================

CREATE POLICY "Authenticated users can view clients" ON clients
  FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can insert clients" ON clients
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can update clients" ON clients
  FOR UPDATE USING (auth.role() = 'authenticated');
CREATE POLICY "Admin can delete clients" ON clients
  FOR DELETE USING (is_admin());

CREATE POLICY "Authenticated users can view subsidiaries" ON subsidiaries
  FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can insert subsidiaries" ON subsidiaries
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can update subsidiaries" ON subsidiaries
  FOR UPDATE USING (auth.role() = 'authenticated');
CREATE POLICY "Admin can delete subsidiaries" ON subsidiaries
  FOR DELETE USING (is_admin());

CREATE POLICY "Authenticated users can view suppliers" ON suppliers
  FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can insert suppliers" ON suppliers
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can update suppliers" ON suppliers
  FOR UPDATE USING (auth.role() = 'authenticated');
CREATE POLICY "Admin can delete suppliers" ON suppliers
  FOR DELETE USING (is_admin());

-- ============================================================================
-- PART 22: RLS Policies for USER_PROJECT_PINS (user's own pins only)
-- ============================================================================

CREATE POLICY "Users can view own pins" ON user_project_pins
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own pins" ON user_project_pins
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own pins" ON user_project_pins
  FOR DELETE USING (auth.uid() = user_id);

-- ============================================================================
-- PART 23: Update existing data (run manually after migration)
-- ============================================================================

-- Get your user ID first:
-- SELECT id FROM auth.users WHERE email = 'dab@thefurniturepractice.com';

-- Then update existing records (replace YOUR_ADMIN_USER_ID):
-- UPDATE projects SET created_by = 'YOUR_ADMIN_USER_ID' WHERE created_by IS NULL;
-- UPDATE quotes SET created_by = 'YOUR_ADMIN_USER_ID' WHERE created_by IS NULL;
-- UPDATE purchase_orders SET created_by = 'YOUR_ADMIN_USER_ID' WHERE created_by IS NULL;
-- UPDATE budgets SET created_by = 'YOUR_ADMIN_USER_ID' WHERE created_by IS NULL;
-- UPDATE moodboards SET created_by = 'YOUR_ADMIN_USER_ID' WHERE created_by IS NULL;
-- UPDATE tasks SET created_by = 'YOUR_ADMIN_USER_ID' WHERE created_by IS NULL;
