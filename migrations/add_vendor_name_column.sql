-- Migration: Add vendor_name column to line_items table
-- This stores the vendor display name separately from the vendor_id (UUID)
-- Run this in Supabase SQL Editor

ALTER TABLE line_items ADD COLUMN IF NOT EXISTS vendor_name TEXT;

-- Copy existing vendor display names from vendor_id if they're not UUIDs
-- (This handles any legacy data that might have display names in vendor_id)
UPDATE line_items
SET vendor_name = vendor_id
WHERE vendor_id IS NOT NULL
  AND vendor_id !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';

-- Clear vendor_id for non-UUID values
UPDATE line_items
SET vendor_id = NULL
WHERE vendor_id IS NOT NULL
  AND vendor_id !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
