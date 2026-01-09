// Database Types for Supabase
// These types match the schema defined in /src/db/schema.sql

// ============================================
// CORE ENTITIES
// ============================================

export interface Client {
  id: string;
  name: string;
  netsuite_id: string | null;
  created_at: string;
}

export interface Subsidiary {
  id: string;
  name: string; // TFP Limited, TFP BV, TFP LLC, TFP India
  currency: string; // GBP, EUR, USD, INR
  created_at: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  initials: string | null;
  role: string | null; // FC, Ops, Finance, Management, Tech
  created_at: string;
}

export interface Supplier {
  id: string;
  name: string;
  netsuite_id: string | null; // V:XXXXX format
  address: string | null;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  created_at: string;
}

// ============================================
// PROJECTS AND JOBS
// ============================================

export type ProjectStatus = 'Pipeline' | 'Appointed' | 'Won' | 'Delivered';

export interface Project {
  id: string;
  name: string;
  client_id: string | null;
  subsidiary_id: string | null;
  status: ProjectStatus;
  selling_currency: string;
  furniture_consultant_id: string | null;
  project_start_date: string | null;
  order_close_date: string | null;
  client_delivery_date: string | null;
  head_count: number | null;
  area_sqft: number | null;
  invoice_address: string | null;
  delivery_address: string | null;
  ops_closed: boolean;
  finance_closed: boolean;
  created_at: string;
  updated_at: string;
}

export type InstallationDurationUnit = 'days' | 'weeks';
export type InstallationType = 'in_hours' | 'out_of_hours';

export interface Job {
  id: string;
  project_id: string | null;
  job_number: string;
  job_name: string | null;
  value: number;
  margin_percent: number;
  profit: number;
  order_close_date: string | null;
  client_delivery_date: string | null;
  installation_duration: number;
  installation_duration_unit: InstallationDurationUnit;
  installation_type: InstallationType;
  ops_closed: boolean;
  finance_closed: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

// ============================================
// BUDGETS
// ============================================

export type BudgetType = 'standard' | 'multi-floor';
export type BudgetStatus = 'Draft' | 'Issued' | 'Approved';
export type HybridSelection = 'bronze' | 'silver' | 'gold';

export interface Budget {
  id: string;
  project_id: string | null;
  name: string;
  budget_type: BudgetType;
  status: BudgetStatus;
  currency: string;
  head_count: number | null;
  area_sqft: number | null;
  delivery_cost: number;
  consultancy_cost: number;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface BudgetSection {
  id: string;
  budget_id: string | null;
  name: string;
  sort_order: number;
  created_at: string;
}

export interface BudgetItem {
  id: string;
  budget_id: string | null;
  section_id: string | null;
  typology_name: string;
  category: string | null;
  bronze_unit_price: number;
  silver_unit_price: number;
  gold_unit_price: number;
  hybrid_selection: HybridSelection | null;
  quantity: number;
  carbon_kg: number | null;
  volume_m3: number | null;
  sort_order: number;
  created_at: string;
}

export interface BudgetItemQuantity {
  id: string;
  budget_item_id: string | null;
  section_id: string | null;
  quantity: number;
  created_at: string;
}

// ============================================
// QUOTES
// ============================================

export type QuoteStatus = 'Draft' | 'Issued' | 'Accepted' | 'Declined';
export type RowType = 'heading' | 'subheading' | 'item';

export interface Quote {
  id: string;
  job_id: string | null;
  quote_reference: string;
  version: number;
  is_current: boolean;
  status: QuoteStatus;
  subsidiary_id: string | null;
  selling_currency: string;
  vat_rate: number;
  invoice_address: string | null;
  delivery_address: string | null;
  tfp_contact: string | null;
  quote_contact: string | null;
  admin_fixed_cost: number;
  nl_warehouse: string | null;
  uk_warehouse: string | null;
  notes: string | null;
  terms: string | null;
  issued_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ClientContact {
  id: string;
  client_id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: string | null;
  is_primary: boolean;
  created_at: string;
}

export interface LineItem {
  id: string;
  quote_id: string | null;
  row_type: RowType;
  job_number: string | null;
  description: string | null;
  product_code: string | null;
  vendor_id: string | null;
  category: string | null;
  quantity: number;

  // Pricing (purchasing side)
  list_price: number;
  discount_percent: number;
  net_price: number;
  purchasing_currency: string;
  exchange_rate: number;
  net_cost: number;
  supplier_delivery_cost: number;
  supplier_delivery_cost_gbp: number;

  // Pricing (selling side)
  margin_percent: number;
  unit_price: number;
  margin_value: number;
  gpa_percent: number;
  gpa_value: number;
  total_profit: number;
  revised_margin_percent: number;
  ops_admin_percent: number;
  ops_admin_value: number;
  line_total: number;

  // Product info
  product_image_url: string | null;
  fabric_image_url: string | null;

  // Intercompany fields
  is_intercompany: boolean;
  ic_subsidiary_id: string | null;
  ic_job_number: string | null;
  ic_markup_percent: number;
  ic_sales_rate: number;
  ic_sales_rate_total_with_delivery: number;
  ic_purchasing_currency: string | null;
  ic_net_unit_cost: number;
  ic_net_cost_total_with_delivery: number;
  ic_margin_percent: number;
  ic_profit: number;
  ic_delivery_cost_sales_rate: number;
  ic_delivery_cost_net: number;
  revised_sales_margin_percent: number;
  revised_sales_profit: number;
  revised_sales_margin_with_gpa_percent: number;
  revised_sales_profit_with_gpa: number;

  // Intrastat/Customs fields
  // TODO: When censhare integration is built, these fields can be
  // auto-populated from PIM product data on product selection
  origin_country: string | null;
  commodity_code: string | null;
  intrastat_net_weight: number | null;
  intrastat_gross_weight: number | null;
  po_package_count: number | null;
  fsc_mix: string | null;
  fsc_product_type: string | null;

  // Tracking
  ops_complete: boolean;
  po_reference: string | null;
  sort_order: number;
  created_at: string;
}

// ============================================
// PURCHASE ORDERS
// ============================================

export type POStatus = 'Draft' | 'Sent' | 'Acknowledged' | 'Received';
export type DeliveryAddressType = 'warehouse' | 'office' | 'client_site' | 'other';

export interface PurchaseOrder {
  id: string;
  job_id: string | null;
  po_reference: string;
  vendor_id: string | null;
  status: POStatus;
  order_date: string | null;
  required_date: string | null;

  // Addresses
  delivery_address_type: DeliveryAddressType;
  delivery_address: string | null;
  vendor_address: string | null;
  vendor_contact: string | null;
  vendor_email: string | null;
  vendor_phone: string | null;

  // Totals
  currency: string;
  subtotal: number;
  vat_amount: number;
  total: number;

  // Tracking
  sent_at: string | null;
  acknowledged_at: string | null;
  received_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface POLineItem {
  id: string;
  purchase_order_id: string | null;
  line_item_id: string | null;
  product_code: string | null;
  description: string | null;
  quantity: number;
  unit_price: number;
  total: number;
  sort_order: number;
  created_at: string;
}

// ============================================
// FLOOR PLANS
// ============================================

export type FloorPlanDocumentType =
  | 'floor_plan_ga'
  | 'furniture_layout'
  | 'power_data'
  | 'reflected_ceiling'
  | 'finishes'
  | 'other';

export type FloorPlanFileType = 'pdf' | 'dwg' | 'png' | 'jpg';

export interface FloorPlan {
  id: string;
  job_id: string | null;
  document_type: FloorPlanDocumentType;
  version: number;
  is_current: boolean;
  filename: string;
  file_url: string | null;
  file_type: FloorPlanFileType | null;
  file_size: number | null;
  revision_ref: string | null;
  source: string | null;
  notes: string | null;
  uploaded_by: string | null;
  uploaded_at: string;
}

// ============================================
// TASKS
// ============================================

export interface Task {
  id: string;
  project_id: string | null;
  description: string;
  is_complete: boolean;
  due_date: string | null;
  assigned_to: string | null;
  section: string;
  sort_order: number;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

// ============================================
// MOODBOARDS
// ============================================

export type MoodboardBackground = 'cork' | 'white' | 'dark' | 'grid';
export type MoodboardViewMode = 'grid' | 'freeform';
export type MoodboardItemType = 'image' | 'note' | 'color' | 'link' | 'header';

export interface Moodboard {
  id: string;
  project_id: string | null;
  name: string;
  background: MoodboardBackground;
  view_mode: MoodboardViewMode;
  created_at: string;
  updated_at: string;
}

export interface MoodboardItem {
  id: string;
  moodboard_id: string | null;
  item_type: MoodboardItemType;
  content: string | null;
  caption: string | null;
  tags: string[] | null;
  position_x: number;
  position_y: number;
  width: number | null;
  height: number | null;
  rotation: number;
  color: string | null;
  sort_order: number;
  created_at: string;
}

// ============================================
// PROGRAMME
// ============================================

export interface ProgrammeStage {
  id: string;
  project_id: string | null;
  stage_number: number;
  name: string;
  duration: number | null;
  duration_unit: string;
  start_date: string | null;
  end_date: string | null;
  color: string | null;
  sort_order: number;
  created_at: string;
}

export interface ProgrammeTask {
  id: string;
  stage_id: string | null;
  name: string;
  has_bar: boolean;
  start_week: number | null;
  duration: number | null;
  sort_order: number;
  created_at: string;
}

// ============================================
// DATABASE SCHEMA TYPE (for Supabase client)
// ============================================

export interface Database {
  public: {
    Tables: {
      clients: {
        Row: Client;
        Insert: Omit<Client, 'id' | 'created_at'> & { id?: string; created_at?: string };
        Update: Partial<Omit<Client, 'id'>>;
      };
      subsidiaries: {
        Row: Subsidiary;
        Insert: Omit<Subsidiary, 'id' | 'created_at'> & { id?: string; created_at?: string };
        Update: Partial<Omit<Subsidiary, 'id'>>;
      };
      users: {
        Row: User;
        Insert: Omit<User, 'id' | 'created_at'> & { id?: string; created_at?: string };
        Update: Partial<Omit<User, 'id'>>;
      };
      suppliers: {
        Row: Supplier;
        Insert: Omit<Supplier, 'id' | 'created_at'> & { id?: string; created_at?: string };
        Update: Partial<Omit<Supplier, 'id'>>;
      };
      projects: {
        Row: Project;
        Insert: Omit<Project, 'id' | 'created_at' | 'updated_at'> & { id?: string; created_at?: string; updated_at?: string };
        Update: Partial<Omit<Project, 'id'>>;
      };
      jobs: {
        Row: Job;
        Insert: Omit<Job, 'id' | 'created_at' | 'updated_at'> & { id?: string; created_at?: string; updated_at?: string };
        Update: Partial<Omit<Job, 'id'>>;
      };
      budgets: {
        Row: Budget;
        Insert: Omit<Budget, 'id' | 'created_at' | 'updated_at'> & { id?: string; created_at?: string; updated_at?: string };
        Update: Partial<Omit<Budget, 'id'>>;
      };
      budget_sections: {
        Row: BudgetSection;
        Insert: Omit<BudgetSection, 'id' | 'created_at'> & { id?: string; created_at?: string };
        Update: Partial<Omit<BudgetSection, 'id'>>;
      };
      budget_items: {
        Row: BudgetItem;
        Insert: Omit<BudgetItem, 'id' | 'created_at'> & { id?: string; created_at?: string };
        Update: Partial<Omit<BudgetItem, 'id'>>;
      };
      budget_item_quantities: {
        Row: BudgetItemQuantity;
        Insert: Omit<BudgetItemQuantity, 'id' | 'created_at'> & { id?: string; created_at?: string };
        Update: Partial<Omit<BudgetItemQuantity, 'id'>>;
      };
      quotes: {
        Row: Quote;
        Insert: Omit<Quote, 'id' | 'created_at' | 'updated_at'> & { id?: string; created_at?: string; updated_at?: string };
        Update: Partial<Omit<Quote, 'id'>>;
      };
      line_items: {
        Row: LineItem;
        Insert: Omit<LineItem, 'id' | 'created_at'> & { id?: string; created_at?: string };
        Update: Partial<Omit<LineItem, 'id'>>;
      };
      purchase_orders: {
        Row: PurchaseOrder;
        Insert: Omit<PurchaseOrder, 'id' | 'created_at' | 'updated_at'> & { id?: string; created_at?: string; updated_at?: string };
        Update: Partial<Omit<PurchaseOrder, 'id'>>;
      };
      po_line_items: {
        Row: POLineItem;
        Insert: Omit<POLineItem, 'id' | 'created_at'> & { id?: string; created_at?: string };
        Update: Partial<Omit<POLineItem, 'id'>>;
      };
      floor_plans: {
        Row: FloorPlan;
        Insert: Omit<FloorPlan, 'id' | 'uploaded_at'> & { id?: string; uploaded_at?: string };
        Update: Partial<Omit<FloorPlan, 'id'>>;
      };
      tasks: {
        Row: Task;
        Insert: Omit<Task, 'id' | 'created_at' | 'updated_at'> & { id?: string; created_at?: string; updated_at?: string };
        Update: Partial<Omit<Task, 'id'>>;
      };
      moodboards: {
        Row: Moodboard;
        Insert: Omit<Moodboard, 'id' | 'created_at' | 'updated_at'> & { id?: string; created_at?: string; updated_at?: string };
        Update: Partial<Omit<Moodboard, 'id'>>;
      };
      moodboard_items: {
        Row: MoodboardItem;
        Insert: Omit<MoodboardItem, 'id' | 'created_at'> & { id?: string; created_at?: string };
        Update: Partial<Omit<MoodboardItem, 'id'>>;
      };
      programme_stages: {
        Row: ProgrammeStage;
        Insert: Omit<ProgrammeStage, 'id' | 'created_at'> & { id?: string; created_at?: string };
        Update: Partial<Omit<ProgrammeStage, 'id'>>;
      };
      programme_tasks: {
        Row: ProgrammeTask;
        Insert: Omit<ProgrammeTask, 'id' | 'created_at'> & { id?: string; created_at?: string };
        Update: Partial<Omit<ProgrammeTask, 'id'>>;
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
  };
}

// ============================================
// RESOURCE SCHEDULE
// ============================================

export interface TeamMember {
  id: string;
  name: string;
  email: string | null;
  role: string;
  default_day_rate: number;
  is_active: boolean;
  sort_order: number;
  created_at: string;
}

export interface RoleDayRate {
  id: string;
  role_name: string;
  day_rate: number;
  created_at: string;
}

export interface ResourceSchedule {
  id: string;
  project_id: string;
  name: string;
  created_at: string;
  updated_at: string;
}

export interface ResourceAllocation {
  id: string;
  resource_schedule_id: string;
  team_member_id: string;
  phase: string;
  days: number;
  day_rate: number | null;
  notes: string | null;
  created_at: string;
}

// ============================================
// HELPER TYPES
// ============================================

// For joined queries
export interface ProjectWithRelations extends Project {
  client?: Client;
  subsidiary?: Subsidiary;
  furniture_consultant?: User;
  jobs?: Job[];
}

export interface JobWithRelations extends Job {
  project?: Project;
  quotes?: Quote[];
  purchase_orders?: PurchaseOrder[];
  floor_plans?: FloorPlan[];
}

export interface QuoteWithRelations extends Quote {
  job?: Job;
  subsidiary?: Subsidiary;
  line_items?: LineItem[];
}

export interface PurchaseOrderWithRelations extends PurchaseOrder {
  job?: Job;
  vendor?: Supplier;
  line_items?: POLineItem[];
}
