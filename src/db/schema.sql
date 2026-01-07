-- SMASH 2.0 Database Schema
-- Run this in Supabase SQL Editor to create all tables
-- https://supabase.com/dashboard/project/_/sql/new

-- ============================================
-- CORE ENTITIES
-- ============================================

CREATE TABLE clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  netsuite_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE subsidiaries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,  -- TFP Limited, TFP BV, TFP LLC, TFP India
  currency TEXT NOT NULL,  -- GBP, EUR, USD, INR
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  initials TEXT,
  role TEXT,  -- FC, Ops, Finance, Management, Tech
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  netsuite_id TEXT,  -- V:XXXXX format
  address TEXT,
  contact_name TEXT,
  contact_email TEXT,
  contact_phone TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- PROJECTS AND JOBS
-- ============================================

CREATE TABLE projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  client_id UUID REFERENCES clients(id),
  subsidiary_id UUID REFERENCES subsidiaries(id),
  status TEXT DEFAULT 'Pipeline',  -- Pipeline, Appointed, Won, Delivered
  selling_currency TEXT DEFAULT 'GBP',
  furniture_consultant_id UUID REFERENCES users(id),
  project_start_date DATE,
  order_close_date DATE,
  client_delivery_date DATE,
  head_count INTEGER,
  area_sqft DECIMAL,
  invoice_address TEXT,
  delivery_address TEXT,
  ops_closed BOOLEAN DEFAULT FALSE,
  finance_closed BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  job_number TEXT NOT NULL,
  job_name TEXT,
  value DECIMAL DEFAULT 0,
  margin_percent DECIMAL DEFAULT 0,
  profit DECIMAL DEFAULT 0,
  order_close_date DATE,
  client_delivery_date DATE,
  installation_duration INTEGER DEFAULT 5,
  installation_duration_unit TEXT DEFAULT 'days',  -- days, weeks
  installation_type TEXT DEFAULT 'in_hours',  -- in_hours, out_of_hours
  ops_closed BOOLEAN DEFAULT FALSE,
  finance_closed BOOLEAN DEFAULT FALSE,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- BUDGETS
-- ============================================

CREATE TABLE budgets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  budget_type TEXT DEFAULT 'standard',  -- standard, multi-floor
  status TEXT DEFAULT 'Draft',  -- Draft, Issued, Approved
  currency TEXT DEFAULT 'GBP',
  head_count INTEGER,
  area_sqft DECIMAL,
  delivery_cost DECIMAL DEFAULT 0,
  consultancy_cost DECIMAL DEFAULT 0,
  version INTEGER DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE budget_sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  budget_id UUID REFERENCES budgets(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE budget_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  budget_id UUID REFERENCES budgets(id) ON DELETE CASCADE,
  section_id UUID REFERENCES budget_sections(id) ON DELETE SET NULL,
  typology_name TEXT NOT NULL,
  category TEXT,
  bronze_unit_price DECIMAL DEFAULT 0,
  silver_unit_price DECIMAL DEFAULT 0,
  gold_unit_price DECIMAL DEFAULT 0,
  hybrid_selection TEXT,  -- bronze, silver, gold
  quantity INTEGER DEFAULT 0,
  carbon_kg DECIMAL,
  volume_m3 DECIMAL,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE budget_item_quantities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  budget_item_id UUID REFERENCES budget_items(id) ON DELETE CASCADE,
  section_id UUID REFERENCES budget_sections(id) ON DELETE CASCADE,
  quantity INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- QUOTES
-- ============================================

CREATE TABLE quotes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID REFERENCES jobs(id) ON DELETE CASCADE,
  quote_reference TEXT NOT NULL,
  version INTEGER DEFAULT 1,
  is_current BOOLEAN DEFAULT TRUE,
  status TEXT DEFAULT 'Draft',  -- Draft, Issued, Accepted, Declined
  subsidiary_id UUID REFERENCES subsidiaries(id),
  selling_currency TEXT DEFAULT 'GBP',
  vat_rate DECIMAL DEFAULT 20,
  invoice_address TEXT,
  delivery_address TEXT,
  tfp_contact TEXT,
  notes TEXT,
  terms TEXT,
  issued_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE line_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id UUID REFERENCES quotes(id) ON DELETE CASCADE,
  row_type TEXT NOT NULL,  -- heading, subheading, item
  job_number TEXT,
  description TEXT,
  product_code TEXT,
  vendor_id UUID REFERENCES suppliers(id),
  category TEXT,
  quantity INTEGER DEFAULT 1,

  -- Pricing (purchasing side)
  list_price DECIMAL DEFAULT 0,
  discount_percent DECIMAL DEFAULT 0,
  net_price DECIMAL DEFAULT 0,
  purchasing_currency TEXT DEFAULT 'GBP',
  exchange_rate DECIMAL DEFAULT 1,
  net_cost DECIMAL DEFAULT 0,
  supplier_delivery_cost DECIMAL DEFAULT 0,
  supplier_delivery_cost_gbp DECIMAL DEFAULT 0,

  -- Pricing (selling side)
  margin_percent DECIMAL DEFAULT 0,
  unit_price DECIMAL DEFAULT 0,
  margin_value DECIMAL DEFAULT 0,
  gpa_percent DECIMAL DEFAULT 0,
  gpa_value DECIMAL DEFAULT 0,
  total_profit DECIMAL DEFAULT 0,
  revised_margin_percent DECIMAL DEFAULT 0,
  ops_admin_percent DECIMAL DEFAULT 0,
  ops_admin_value DECIMAL DEFAULT 0,
  line_total DECIMAL DEFAULT 0,

  -- Product info
  product_image_url TEXT,
  fabric_image_url TEXT,

  -- Tracking
  ops_complete BOOLEAN DEFAULT FALSE,
  po_reference TEXT,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- PURCHASE ORDERS
-- ============================================

CREATE TABLE purchase_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID REFERENCES jobs(id) ON DELETE CASCADE,
  po_reference TEXT NOT NULL,
  vendor_id UUID REFERENCES suppliers(id),
  status TEXT DEFAULT 'Draft',  -- Draft, Sent, Acknowledged, Received
  order_date DATE,
  required_date DATE,

  -- Addresses
  delivery_address_type TEXT DEFAULT 'warehouse',  -- warehouse, office, client_site, other
  delivery_address TEXT,
  vendor_address TEXT,
  vendor_contact TEXT,
  vendor_email TEXT,
  vendor_phone TEXT,

  -- Totals
  currency TEXT DEFAULT 'GBP',
  subtotal DECIMAL DEFAULT 0,
  vat_amount DECIMAL DEFAULT 0,
  total DECIMAL DEFAULT 0,

  -- Tracking
  sent_at TIMESTAMPTZ,
  acknowledged_at TIMESTAMPTZ,
  received_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE po_line_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_order_id UUID REFERENCES purchase_orders(id) ON DELETE CASCADE,
  line_item_id UUID REFERENCES line_items(id),  -- Link back to quote line
  product_code TEXT,
  description TEXT,
  quantity INTEGER DEFAULT 1,
  unit_price DECIMAL DEFAULT 0,
  total DECIMAL DEFAULT 0,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- FLOOR PLANS
-- ============================================

CREATE TABLE floor_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID REFERENCES jobs(id) ON DELETE CASCADE,
  document_type TEXT DEFAULT 'floor_plan_ga',  -- floor_plan_ga, furniture_layout, power_data, etc.
  version INTEGER DEFAULT 1,
  is_current BOOLEAN DEFAULT TRUE,
  filename TEXT NOT NULL,
  file_url TEXT,
  file_type TEXT,  -- pdf, dwg, png, jpg
  file_size INTEGER,
  revision_ref TEXT,  -- Architect reference e.g., "Rev C"
  source TEXT,  -- Architect firm name
  notes TEXT,
  uploaded_by UUID REFERENCES users(id),
  uploaded_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- TASKS
-- ============================================

CREATE TABLE tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  is_complete BOOLEAN DEFAULT FALSE,
  due_date DATE,
  assigned_to UUID REFERENCES users(id),
  section TEXT DEFAULT 'To Do',
  sort_order INTEGER DEFAULT 0,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- MOODBOARDS
-- ============================================

CREATE TABLE moodboards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  background TEXT DEFAULT 'white',
  view_mode TEXT DEFAULT 'grid',  -- grid, freeform
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE moodboard_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  moodboard_id UUID REFERENCES moodboards(id) ON DELETE CASCADE,
  item_type TEXT NOT NULL,  -- image, note, color, link, header
  content TEXT,  -- URL for images/links, text for notes, hex for colors
  caption TEXT,
  tags TEXT[],
  position_x DECIMAL DEFAULT 0,
  position_y DECIMAL DEFAULT 0,
  width DECIMAL,
  height DECIMAL,
  rotation DECIMAL DEFAULT 0,
  color TEXT,  -- For sticky notes background
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- PROGRAMME (project timeline overrides)
-- ============================================

CREATE TABLE programme_stages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  stage_number INTEGER NOT NULL,  -- 1-6
  name TEXT NOT NULL,
  duration INTEGER,
  duration_unit TEXT DEFAULT 'weeks',
  start_date DATE,
  end_date DATE,
  color TEXT,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE programme_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  stage_id UUID REFERENCES programme_stages(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  has_bar BOOLEAN DEFAULT FALSE,
  start_week INTEGER,
  duration INTEGER,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- INDEXES FOR PERFORMANCE
-- ============================================

CREATE INDEX idx_projects_client ON projects(client_id);
CREATE INDEX idx_projects_status ON projects(status);
CREATE INDEX idx_jobs_project ON jobs(project_id);
CREATE INDEX idx_jobs_job_number ON jobs(job_number);
CREATE INDEX idx_quotes_job ON quotes(job_id);
CREATE INDEX idx_quotes_reference ON quotes(quote_reference);
CREATE INDEX idx_line_items_quote ON line_items(quote_id);
CREATE INDEX idx_line_items_vendor ON line_items(vendor_id);
CREATE INDEX idx_purchase_orders_job ON purchase_orders(job_id);
CREATE INDEX idx_purchase_orders_vendor ON purchase_orders(vendor_id);
CREATE INDEX idx_purchase_orders_reference ON purchase_orders(po_reference);
CREATE INDEX idx_tasks_project ON tasks(project_id);
CREATE INDEX idx_tasks_assigned ON tasks(assigned_to);
CREATE INDEX idx_floor_plans_job ON floor_plans(job_id);
CREATE INDEX idx_budget_items_budget ON budget_items(budget_id);
CREATE INDEX idx_moodboard_items_moodboard ON moodboard_items(moodboard_id);

-- ============================================
-- UPDATED_AT TRIGGER FUNCTION
-- ============================================

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- APPLY TRIGGER TO RELEVANT TABLES
-- ============================================

CREATE TRIGGER update_projects_updated_at
  BEFORE UPDATE ON projects
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_jobs_updated_at
  BEFORE UPDATE ON jobs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_quotes_updated_at
  BEFORE UPDATE ON quotes
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_purchase_orders_updated_at
  BEFORE UPDATE ON purchase_orders
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_budgets_updated_at
  BEFORE UPDATE ON budgets
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_tasks_updated_at
  BEFORE UPDATE ON tasks
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_moodboards_updated_at
  BEFORE UPDATE ON moodboards
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================
-- SEED DATA FOR SUBSIDIARIES
-- ============================================

INSERT INTO subsidiaries (name, currency) VALUES
  ('TFP Limited', 'GBP'),
  ('TFP BV', 'EUR'),
  ('TFP LLC', 'USD'),
  ('TFP India', 'INR');

-- ============================================
-- ROW LEVEL SECURITY (Optional - enable as needed)
-- ============================================

-- Enable RLS on tables (uncomment when ready)
-- ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE quotes ENABLE ROW LEVEL SECURITY;
-- etc.

-- Create policies based on user authentication (implement as needed)
-- CREATE POLICY "Users can view all projects" ON projects FOR SELECT USING (true);
-- etc.
