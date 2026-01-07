// Floor Plan Types

// STORAGE STRATEGY:
// Production: Supabase Storage
// Bucket: 'floor-plans'
// Path: {project_id}/{job_id}/{version}/filename.ext
//
// Table: floor_plan_versions
// - id, job_id, version, filename, storage_path,
//   file_size, mime_type, revision_ref, source,
//   notes, uploaded_by, uploaded_at, is_current
//
// On new upload:
// 1. Set is_current=false on all existing versions for this job
// 2. Upload file to storage
// 3. Create new record with is_current=true, version=max+1
//
// On restore:
// 1. Copy old file to new version folder
// 2. Create new record with incremented version
// 3. Set as current

export type FloorPlanFileType = 'pdf' | 'dwg' | 'png' | 'jpg';

export type DocumentType =
  | 'floor_plan_ga'
  | 'furniture_layout'
  | 'power_data'
  | 'reflected_ceiling'
  | 'finishes'
  | 'other';

export interface FloorPlan {
  id: string;
  jobId: string;
  documentType: DocumentType;
  version: number;
  filename: string;
  fileUrl: string; // Will be Supabase Storage URL in production
  fileType: FloorPlanFileType;
  fileSize: number; // bytes
  uploadedAt: string;
  uploadedBy: string;
  isCurrent: boolean; // true for latest version
  notes?: string;
  source?: string; // e.g., "Gensler", "Client", "HLW"
  revisionRef?: string; // Architect's revision reference e.g., "Rev C"
}

export interface JobFloorPlans {
  jobId: string;
  jobNumber: string;
  jobName: string;
  documents: Record<DocumentType, FloorPlan[]>; // Grouped by document type
}

// Document type configuration
export const DOCUMENT_TYPES: { id: DocumentType; label: string; shortLabel: string }[] = [
  { id: 'floor_plan_ga', label: 'Floor Plan (GA)', shortLabel: 'GA' },
  { id: 'furniture_layout', label: 'Furniture Layout Plan', shortLabel: 'Furniture' },
  { id: 'power_data', label: 'Power & Data Plan', shortLabel: 'Power/Data' },
  { id: 'reflected_ceiling', label: 'Reflected Ceiling Plan', shortLabel: 'RCP' },
  { id: 'finishes', label: 'Finishes Plan', shortLabel: 'Finishes' },
  { id: 'other', label: 'Other', shortLabel: 'Other' },
];

// Get document type label
export function getDocumentTypeLabel(type: DocumentType): string {
  return DOCUMENT_TYPES.find((t) => t.id === type)?.label || type;
}

// File type icons and labels
export const FILE_TYPE_INFO: Record<FloorPlanFileType, { label: string; icon: string; color: string }> = {
  pdf: { label: 'PDF', icon: '📄', color: '#dc2626' },
  dwg: { label: 'DWG', icon: '📐', color: '#7c3aed' },
  png: { label: 'PNG', icon: '🖼️', color: '#059669' },
  jpg: { label: 'JPG', icon: '🖼️', color: '#0891b2' },
};

// Format file size
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

// Format date for display
export function formatFloorPlanDate(dateStr: string): string {
  const date = new Date(dateStr);
  const day = date.getDate();
  const month = date.toLocaleDateString('en-GB', { month: 'short' });
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
}

// Get current version for a document type in a job
export function getCurrentVersion(documents: FloorPlan[]): FloorPlan | undefined {
  return documents.find((d) => d.isCurrent);
}

// Get version history for a document type
export function getVersionHistory(documents: FloorPlan[]): FloorPlan[] {
  return [...documents].sort((a, b) => b.version - a.version);
}

// Create a new floor plan record
export function createFloorPlan(
  jobId: string,
  documentType: DocumentType,
  filename: string,
  fileType: FloorPlanFileType,
  fileSize: number,
  uploadedBy: string,
  version: number,
  options?: {
    revisionRef?: string;
    source?: string;
    notes?: string;
  }
): FloorPlan {
  return {
    id: `fp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    jobId,
    documentType,
    version,
    filename,
    fileUrl: `/mock-files/${filename}`, // Mock URL
    fileType,
    fileSize,
    uploadedAt: new Date().toISOString(),
    uploadedBy,
    isCurrent: true,
    revisionRef: options?.revisionRef,
    source: options?.source,
    notes: options?.notes,
  };
}

// Check if file type is previewable
export function isPreviewable(fileType: FloorPlanFileType): boolean {
  return fileType === 'pdf' || fileType === 'png' || fileType === 'jpg';
}

// Get file extension from filename
export function getFileExtension(filename: string): FloorPlanFileType | null {
  const ext = filename.split('.').pop()?.toLowerCase();
  if (ext === 'pdf' || ext === 'dwg' || ext === 'png' || ext === 'jpg' || ext === 'jpeg') {
    return ext === 'jpeg' ? 'jpg' : (ext as FloorPlanFileType);
  }
  return null;
}

// Validate file type
export function isValidFileType(filename: string): boolean {
  const validExtensions = ['pdf', 'dwg', 'png', 'jpg', 'jpeg'];
  const ext = filename.split('.').pop()?.toLowerCase();
  return ext ? validExtensions.includes(ext) : false;
}
