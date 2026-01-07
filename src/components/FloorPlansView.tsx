'use client';

import { useState, useRef, useCallback, useMemo, useEffect } from 'react';
import { Project, Job } from '@/types/project';
import type { FloorPlan as DBFloorPlan, FloorPlanDocumentType, FloorPlanFileType } from '@/types/database';
import {
  DOCUMENT_TYPES,
  FILE_TYPE_INFO,
  formatFileSize,
  formatFloorPlanDate,
  isPreviewable,
  getDocumentTypeLabel,
} from '@/types/floorPlan';
import type { DocumentType } from '@/types/floorPlan';
import { useFloorPlans, FloorPlanWithUrl, FloorPlansByJob } from '@/hooks/useFloorPlans';
import { useFloorPlanUpload } from '@/hooks/useFloorPlanUpload';
import type { FloorPlanAnalysisResult, FloorPlanItem } from '@/lib/floorPlanAnalyzer';
import { convertPdfToImage } from '@/lib/pdfToImage';
import { TFPLoader } from '@/components/TFPLoader';
import { AddToBudgetModal } from '@/components/AddToBudgetModal';
import type { AnalysisItem } from '@/hooks/useBudgetFromAnalysis';

// Common sources for autocomplete
const COMMON_SOURCES = [
  'Gensler',
  'HLW',
  'Perkins+Will',
  'HOK',
  'IA Interior Architects',
  'TPG Architecture',
  'Studios Architecture',
  'Vocon',
  'M Moser Associates',
  'Client',
];

// Adapter: Convert DB FloorPlan to UI-friendly format
interface UIFloorPlan {
  id: string;
  jobId: string;
  documentType: DocumentType;
  version: number;
  filename: string;
  fileUrl: string;
  signedUrl?: string;
  fileType: FloorPlanFileType;
  fileSize: number;
  uploadedAt: string;
  uploadedBy: string;
  isCurrent: boolean;
  notes?: string;
  source?: string;
  revisionRef?: string;
}

function dbToUIFloorPlan(dbPlan: FloorPlanWithUrl): UIFloorPlan {
  return {
    id: dbPlan.id,
    jobId: dbPlan.job_id || '',
    documentType: dbPlan.document_type as DocumentType,
    version: dbPlan.version,
    filename: dbPlan.filename,
    fileUrl: dbPlan.signedUrl || dbPlan.file_url || '',
    signedUrl: dbPlan.signedUrl,
    fileType: (dbPlan.file_type || 'pdf') as FloorPlanFileType,
    fileSize: dbPlan.file_size || 0,
    uploadedAt: dbPlan.uploaded_at,
    uploadedBy: dbPlan.uploaded_by || 'Unknown',
    isCurrent: dbPlan.is_current,
    notes: dbPlan.notes || undefined,
    source: dbPlan.source || undefined,
    revisionRef: dbPlan.revision_ref || undefined,
  };
}

// Get current version for a document type in a job
function getCurrentVersion(documents: UIFloorPlan[]): UIFloorPlan | undefined {
  return documents.find((d) => d.isCurrent);
}

// Get version history for a document type
function getVersionHistory(documents: UIFloorPlan[]): UIFloorPlan[] {
  return [...documents].sort((a, b) => b.version - a.version);
}

interface FloorPlansViewProps {
  project: Project;
}

// File Type Badge
function FileTypeBadge({ fileType }: { fileType: FloorPlanFileType }) {
  const info = FILE_TYPE_INFO[fileType];
  if (!info) return null;
  return (
    <span
      className="text-xs font-medium px-1.5 py-0.5 rounded uppercase"
      style={{ backgroundColor: `${info.color}15`, color: info.color }}
    >
      {info.label}
    </span>
  );
}

// PDF Thumbnail Placeholder
function FileThumbnail({
  fileType,
  onClick,
}: {
  fileType: FloorPlanFileType;
  onClick?: () => void;
}) {
  const info = FILE_TYPE_INFO[fileType];
  if (!info) return null;
  const canPreview = isPreviewable(fileType);

  return (
    <button
      onClick={onClick}
      disabled={!canPreview}
      className={`w-24 h-32 rounded-lg border-2 flex flex-col items-center justify-center gap-2 transition-all ${
        canPreview
          ? 'border-gray-200 hover:border-gray-300 hover:shadow-md cursor-pointer bg-gray-50'
          : 'border-gray-200 bg-gray-100 cursor-not-allowed'
      }`}
    >
      <span className="text-3xl">{info.icon}</span>
      <span
        className="text-xs font-bold"
        style={{ color: info.color }}
      >
        {info.label}
      </span>
      {canPreview && (
        <span className="text-xs text-gray-400">Click to view</span>
      )}
    </button>
  );
}

// Upload Modal
function UploadModal({
  project,
  preselectedJob,
  onClose,
  onUploadSuccess,
}: {
  project: Project;
  preselectedJob?: Job;
  onClose: () => void;
  onUploadSuccess: () => void;
}) {
  const [selectedJob, setSelectedJob] = useState<string>(preselectedJob?.id || '');
  const [documentType, setDocumentType] = useState<DocumentType>('floor_plan_ga');
  const [revisionRef, setRevisionRef] = useState('');
  const [source, setSource] = useState('');
  const [notes, setNotes] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { uploadFloorPlan, progress, uploading, resetProgress } = useFloorPlanUpload();

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setSelectedFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedJob || !selectedFile) return;

    const result = await uploadFloorPlan({
      file: selectedFile,
      projectId: project.id,
      jobId: selectedJob,
      documentType: documentType as FloorPlanDocumentType,
      revisionRef: revisionRef || undefined,
      source: source || undefined,
      notes: notes || undefined,
    });

    if (result) {
      onUploadSuccess();
      onClose();
    }
  };

  // Reset progress when modal closes
  useEffect(() => {
    return () => resetProgress();
  }, [resetProgress]);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div
        className="bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold">Upload Floor Plan</h3>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-500" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          {/* Job Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Job</label>
            <select
              value={selectedJob}
              onChange={(e) => setSelectedJob(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
              required
            >
              <option value="">Select a job...</option>
              {project.jobs.map((job) => (
                <option key={job.id} value={job.id}>
                  {job.jobNumber} - {job.jobName}
                </option>
              ))}
            </select>
          </div>

          {/* Document Type */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Document Type</label>
            <select
              value={documentType}
              onChange={(e) => setDocumentType(e.target.value as DocumentType)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
            >
              {DOCUMENT_TYPES.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.label}
                </option>
              ))}
            </select>
          </div>

          {/* Drop Zone */}
          <div
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
              dragActive
                ? 'border-green-500 bg-green-50'
                : selectedFile
                ? 'border-green-500 bg-green-50'
                : 'border-gray-300 hover:border-gray-400'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.dwg,.png,.jpg,.jpeg"
              onChange={handleFileSelect}
              className="hidden"
            />
            {selectedFile ? (
              <div className="space-y-2">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 mx-auto text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <p className="text-sm font-medium text-gray-800">{selectedFile.name}</p>
                <p className="text-xs text-gray-500">{formatFileSize(selectedFile.size)}</p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedFile(null);
                  }}
                  className="text-xs text-red-500 hover:text-red-700"
                >
                  Remove
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 mx-auto text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
                <p className="text-sm text-gray-600">
                  Drag and drop floor plan here<br />
                  or <span className="text-green-600 font-medium">click to browse</span>
                </p>
                <p className="text-xs text-gray-400">
                  Accepts: PDF, DWG, PNG, JPG
                </p>
              </div>
            )}
          </div>

          {/* Revision Reference */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Architect Revision Ref
              <span className="text-gray-400 font-normal ml-1">(optional)</span>
            </label>
            <input
              type="text"
              value={revisionRef}
              onChange={(e) => setRevisionRef(e.target.value)}
              placeholder="e.g., Rev D"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
            />
          </div>

          {/* Source */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Source / Architect
              <span className="text-gray-400 font-normal ml-1">(optional)</span>
            </label>
            <input
              type="text"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="e.g., Gensler"
              list="sources"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
            />
            <datalist id="sources">
              {COMMON_SOURCES.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Notes
              <span className="text-gray-400 font-normal ml-1">(optional)</span>
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any notes about this version..."
              rows={2}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 resize-none"
            />
          </div>

          {/* Upload Progress */}
          {uploading && (
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-gray-700">{progress.message}</span>
                <span className="text-sm text-gray-500">{progress.percent}%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="h-2 rounded-full transition-all duration-300"
                  style={{ width: `${progress.percent}%`, backgroundColor: '#285742' }}
                />
              </div>
            </div>
          )}

          {/* Error Message */}
          {progress.status === 'error' && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3">
              <p className="text-sm text-red-700">{progress.message}</p>
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={uploading}
              className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!selectedJob || !selectedFile || uploading}
              className="px-4 py-2 text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ backgroundColor: '#285742' }}
            >
              {uploading ? 'Uploading...' : 'Upload'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Version History Panel
function VersionHistoryPanel({
  plans,
  documentType,
  onClose,
  onView,
  onRestore,
  restoring,
}: {
  plans: UIFloorPlan[];
  documentType: DocumentType;
  onClose: () => void;
  onView: (plan: UIFloorPlan) => void;
  onRestore: (plan: UIFloorPlan) => void;
  restoring?: boolean;
}) {
  const history = getVersionHistory(plans);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div
        className="bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[80vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold">Version History - {getDocumentTypeLabel(documentType)}</h3>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-500" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </div>

        <div className="p-4 space-y-4 max-h-[60vh] overflow-y-auto">
          {history.map((plan, index) => (
            <div
              key={plan.id}
              className={`p-4 rounded-lg ${
                plan.isCurrent ? 'bg-green-50 border border-green-200' : 'bg-gray-50'
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">v{plan.version}</span>
                    {plan.isCurrent && (
                      <span className="text-xs px-1.5 py-0.5 rounded bg-green-100 text-green-700">Current</span>
                    )}
                    {plan.revisionRef && (
                      <span className="text-sm text-gray-500">· {plan.revisionRef}</span>
                    )}
                    <span className="text-sm text-gray-500">· {formatFloorPlanDate(plan.uploadedAt)}</span>
                  </div>
                  <p className="text-sm text-gray-500 mt-1">
                    Uploaded by {plan.uploadedBy}
                    {plan.source && <> · Source: {plan.source}</>}
                  </p>
                  {plan.notes && (
                    <p className="text-sm text-gray-600 mt-2 italic">&quot;{plan.notes}&quot;</p>
                  )}
                </div>
                <FileTypeBadge fileType={plan.fileType} />
              </div>

              <div className="flex items-center gap-2 mt-3">
                <button
                  onClick={() => onView(plan)}
                  className="text-xs px-2 py-1 rounded text-gray-600 hover:bg-gray-200 transition-colors"
                >
                  View
                </button>
                <a
                  href={plan.fileUrl}
                  download={plan.filename}
                  className="text-xs px-2 py-1 rounded text-gray-600 hover:bg-gray-200 transition-colors"
                >
                  Download
                </a>
                {!plan.isCurrent && (
                  <button
                    onClick={() => onRestore(plan)}
                    disabled={restoring}
                    className="text-xs px-2 py-1 rounded text-green-600 hover:bg-green-100 transition-colors disabled:opacity-50"
                  >
                    {restoring ? 'Restoring...' : 'Restore'}
                  </button>
                )}
              </div>

              {index < history.length - 1 && (
                <div className="border-t border-gray-200 mt-4" />
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// AI Analysis Modal
function AIAnalysisModal({
  plan,
  projectId,
  onClose,
  onAddToBudget,
}: {
  plan: UIFloorPlan;
  projectId: string;
  onClose: () => void;
  onAddToBudget: (items: FloorPlanItem[]) => void;
}) {
  const [status, setStatus] = useState<'idle' | 'loading' | 'complete' | 'error'>('idle');
  const [progress, setProgress] = useState({ current: 0, total: 16, message: 'Initializing...' });
  const [results, setResults] = useState<FloorPlanAnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<'quantity' | 'code' | 'typology'>('quantity');

  const startAnalysis = async () => {
    setStatus('loading');
    setError(null);
    setProgress({ current: 0, total: 16, message: 'Loading floor plan...' });

    try {
      let imageBase64: string;
      let mediaType: string;

      if (plan.fileType === 'pdf') {
        // Handle PDF - convert to image using client-side pdf.js
        setProgress({ current: 0, total: 16, message: 'Converting PDF to image...' });

        try {
          const pdfResult = await convertPdfToImage(plan.fileUrl, {
            pageNumber: 1,
            scale: 1.5, // Reduced scale to keep file size under 5MB limit
            maxSizeBytes: 4 * 1024 * 1024, // 4MB max to leave room for API overhead
            compressionQuality: 0.85,
          });

          imageBase64 = pdfResult.imageBase64;
          mediaType = pdfResult.mediaType; // Use the actual media type from conversion

          console.log(`PDF converted: ${pdfResult.width}x${pdfResult.height}, ${pdfResult.pageCount} pages, format: ${mediaType}, size: ${Math.round(imageBase64.length * 0.75 / 1024)}KB`);
        } catch (pdfError) {
          console.error('PDF conversion error:', pdfError);
          const errorMsg = pdfError instanceof Error ? pdfError.message : 'Unknown error';
          throw new Error(`Failed to convert PDF to image: ${errorMsg}`);
        }
      } else {
        // Handle image files (PNG/JPG)
        const response = await fetch(plan.fileUrl);
        const blob = await response.blob();

        // Convert to base64
        const reader = new FileReader();
        const base64Promise = new Promise<string>((resolve, reject) => {
          reader.onloadend = () => {
            const result = reader.result as string;
            // Remove data URL prefix
            const base64 = result.split(',')[1];
            resolve(base64);
          };
          reader.onerror = reject;
        });
        reader.readAsDataURL(blob);
        imageBase64 = await base64Promise;
        mediaType = plan.fileType === 'png' ? 'image/png' : 'image/jpeg';
      }

      // Check image size to determine analysis mode
      const imageSizeBytes = Math.ceil(imageBase64.length * 0.75);
      const isLargeImage = imageSizeBytes > 4 * 1024 * 1024; // > 4MB

      if (isLargeImage) {
        setProgress({ current: 1, total: 16, message: 'Large image detected - using tiled analysis...' });
        console.log(`Large image (${Math.round(imageSizeBytes / 1024)}KB) - using tiled analysis`);
      } else {
        setProgress({ current: 1, total: 16, message: 'Sending to AI for analysis...' });
      }

      // Call the API - use simple mode for smaller images, tiled for larger
      const apiResponse = await fetch('/api/analyze-floor-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64,
          mediaType,
          gridSize: isLargeImage ? 4 : 4, // Use 4x4 grid for tiled analysis
          simple: !isLargeImage, // Use simple mode only for smaller images
        }),
      });

      const data = await apiResponse.json();

      if (!data.success) {
        throw new Error(data.error || 'Analysis failed');
      }

      setResults(data.results);
      setStatus('complete');
    } catch (err) {
      console.error('Analysis error:', err);
      setError(err instanceof Error ? err.message : 'Analysis failed');
      setStatus('error');
    }
  };

  // Export to CSV
  const exportToCSV = () => {
    if (!results) return;

    const headers = ['Code', 'Quantity', 'Typology', 'Auto-Coded'];
    const rows = results.items.map(item => [
      item.code,
      item.quantity.toString(),
      item.typology,
      item.autoCoded ? 'Yes' : 'No',
    ]);

    const csvContent = [headers, ...rows].map(row => row.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${plan.filename}_analysis.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Sort items
  const sortedItems = useMemo(() => {
    if (!results) return [];
    const items = [...results.items];
    switch (sortBy) {
      case 'code':
        return items.sort((a, b) => a.code.localeCompare(b.code));
      case 'typology':
        return items.sort((a, b) => a.typology.localeCompare(b.typology));
      case 'quantity':
      default:
        return items.sort((a, b) => b.quantity - a.quantity);
    }
  }, [results, sortBy]);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div
        className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <div>
            <h3 className="text-lg font-semibold">AI Floor Plan Analysis</h3>
            <p className="text-sm text-gray-500">{plan.filename}</p>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-500" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4">
          {/* Idle State - Start Analysis */}
          {status === 'idle' && (
            <div className="text-center py-12">
              <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-purple-100 flex items-center justify-center">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-purple-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                </svg>
              </div>
              <h4 className="text-lg font-semibold text-gray-800 mb-2">Analyze with Claude Vision</h4>
              <p className="text-gray-600 mb-6 max-w-md mx-auto">
                Extract furniture codes, quantities, and typologies from this floor plan using AI.
                Large plans are automatically split into tiles for better accuracy.
              </p>
              <button
                onClick={startAnalysis}
                className="px-6 py-3 text-white font-medium rounded-lg transition-colors"
                style={{ backgroundColor: '#285742' }}
              >
                Start Analysis
              </button>
            </div>
          )}

          {/* Loading State */}
          {status === 'loading' && (
            <div className="text-center py-12">
              <TFPLoader size="lg" variant="rotate" />
              <h4 className="text-lg font-semibold text-gray-800 mt-6 mb-2">Analyzing Floor Plan...</h4>
              <p className="text-gray-600">{progress.message}</p>
              <div className="mt-4 w-64 mx-auto bg-gray-200 rounded-full h-2">
                <div
                  className="h-2 rounded-full transition-all duration-300"
                  style={{
                    width: `${(progress.current / progress.total) * 100}%`,
                    backgroundColor: '#285742',
                  }}
                />
              </div>
              <p className="text-sm text-gray-400 mt-2">
                Section {progress.current} of {progress.total}
              </p>
            </div>
          )}

          {/* Error State */}
          {status === 'error' && (
            <div className="text-center py-12">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-100 flex items-center justify-center">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h4 className="text-lg font-semibold text-red-800 mb-2">Analysis Failed</h4>
              <p className="text-gray-600 mb-4">{error}</p>
              <button
                onClick={startAnalysis}
                className="px-4 py-2 text-white font-medium rounded-lg transition-colors"
                style={{ backgroundColor: '#285742' }}
              >
                Try Again
              </button>
            </div>
          )}

          {/* Results */}
          {status === 'complete' && results && (
            <div className="space-y-6">
              {/* Summary Cards */}
              <div className="grid grid-cols-4 gap-4">
                <div className="bg-gray-50 rounded-lg p-4">
                  <p className="text-2xl font-bold text-gray-800">{results.summary.totalItems}</p>
                  <p className="text-sm text-gray-500">Total Items</p>
                </div>
                <div className="bg-gray-50 rounded-lg p-4">
                  <p className="text-2xl font-bold text-gray-800">{results.summary.totalUniqueCodes}</p>
                  <p className="text-sm text-gray-500">Unique Codes</p>
                </div>
                <div className="bg-gray-50 rounded-lg p-4">
                  <p className="text-2xl font-bold text-gray-800">{Object.keys(results.summary.byCategory).length}</p>
                  <p className="text-sm text-gray-500">Categories</p>
                </div>
                <div className="bg-gray-50 rounded-lg p-4">
                  <div className="flex items-center gap-2">
                    <span className={`w-3 h-3 rounded-full ${
                      results.confidence === 'high' ? 'bg-green-500' :
                      results.confidence === 'medium' ? 'bg-yellow-500' : 'bg-red-500'
                    }`}></span>
                    <p className="text-lg font-semibold text-gray-800 capitalize">{results.confidence}</p>
                  </div>
                  <p className="text-sm text-gray-500">Confidence</p>
                </div>
              </div>

              {/* Category Breakdown */}
              <div className="bg-gray-50 rounded-lg p-4">
                <h5 className="font-medium text-gray-800 mb-3">By Category</h5>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(results.summary.byCategory).map(([category, count]) => (
                    <span
                      key={category}
                      className="px-3 py-1 bg-white rounded-full text-sm border border-gray-200"
                    >
                      {category}: <strong>{count}</strong>
                    </span>
                  ))}
                </div>
              </div>

              {/* Items Table */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h5 className="font-medium text-gray-800">Extracted Items</h5>
                  <div className="flex items-center gap-2">
                    <label className="text-sm text-gray-500">Sort by:</label>
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as 'quantity' | 'code' | 'typology')}
                      className="text-sm px-2 py-1 border border-gray-300 rounded"
                    >
                      <option value="quantity">Quantity</option>
                      <option value="code">Code</option>
                      <option value="typology">Typology</option>
                    </select>
                  </div>
                </div>
                <div className="border border-gray-200 rounded-lg overflow-hidden">
                  <table className="w-full">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Code</th>
                        <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">Qty</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Typology</th>
                        <th className="px-4 py-2 text-center text-xs font-medium text-gray-500 uppercase">Auto-Coded</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {sortedItems.map((item, idx) => (
                        <tr key={idx} className="hover:bg-gray-50">
                          <td className="px-4 py-2 font-mono font-medium text-gray-800">{item.code}</td>
                          <td className="px-4 py-2 text-right font-semibold text-gray-800">{item.quantity}</td>
                          <td className="px-4 py-2 text-sm text-gray-600">{item.typology}</td>
                          <td className="px-4 py-2 text-center">
                            {item.autoCoded && (
                              <span className="px-2 py-0.5 text-xs bg-amber-100 text-amber-700 rounded">
                                Auto
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Notes */}
              {results.notes && results.notes.length > 0 && (
                <div className="bg-amber-50 rounded-lg p-4">
                  <h5 className="font-medium text-amber-800 mb-2">Notes</h5>
                  <ul className="text-sm text-amber-700 space-y-1">
                    {results.notes.map((note, idx) => (
                      <li key={idx}>• {note}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        {status === 'complete' && results && (
          <div className="flex items-center justify-between p-4 border-t border-gray-200 bg-gray-50">
            <button
              onClick={startAnalysis}
              className="px-4 py-2 text-gray-600 hover:bg-gray-200 rounded-lg transition-colors text-sm"
            >
              Re-analyze
            </button>
            <div className="flex items-center gap-2">
              <button
                onClick={exportToCSV}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-100 transition-colors text-sm font-medium"
              >
                Export CSV
              </button>
              <button
                onClick={() => onAddToBudget(results.items)}
                className="px-4 py-2 text-white rounded-lg transition-colors text-sm font-medium"
                style={{ backgroundColor: '#285742' }}
              >
                Add to Budget
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Floor Plan Viewer
function FloorPlanViewer({
  plan,
  onClose,
}: {
  plan: UIFloorPlan;
  onClose: () => void;
}) {
  const canPreview = isPreviewable(plan.fileType);

  return (
    <div className="fixed inset-0 bg-black/90 flex flex-col z-50" onClick={onClose}>
      {/* Header */}
      <div className="flex items-center justify-between p-4 bg-black/50">
        <div className="text-white">
          <h3 className="font-medium">{plan.filename}</h3>
          <p className="text-sm text-gray-400">
            v{plan.version} {plan.revisionRef && `· ${plan.revisionRef}`} · {formatFloorPlanDate(plan.uploadedAt)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href={plan.fileUrl}
            download={plan.filename}
            className="px-3 py-1.5 text-sm bg-white/20 text-white rounded hover:bg-white/30 transition-colors"
            onClick={(e) => e.stopPropagation()}
          >
            Download
          </a>
          <button onClick={onClose} className="p-2 text-white hover:bg-white/20 rounded transition-colors">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 flex items-center justify-center p-4" onClick={(e) => e.stopPropagation()}>
        {canPreview ? (
          plan.fileType === 'pdf' ? (
            <div className="w-full max-w-4xl h-full bg-white rounded-lg overflow-hidden">
              {/* PDF would be embedded here - using placeholder for now */}
              <div className="w-full h-full flex items-center justify-center bg-gray-100">
                <div className="text-center">
                  <span className="text-6xl">📄</span>
                  <p className="text-gray-600 mt-4">PDF Preview</p>
                  <p className="text-sm text-gray-400 mt-1">{plan.filename}</p>
                  <p className="text-xs text-gray-400 mt-4">
                    In production, PDF would be embedded using a PDF viewer component
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <img
              src={plan.fileUrl}
              alt={plan.filename}
              className="max-w-full max-h-full object-contain rounded-lg"
            />
          )
        ) : (
          <div className="text-center text-white">
            <span className="text-6xl">📐</span>
            <p className="text-xl mt-4">DWG Preview not available</p>
            <p className="text-gray-400 mt-2">Download to open in AutoCAD or a free DWG viewer</p>
            <a
              href={plan.fileUrl}
              download={plan.filename}
              className="inline-block mt-4 px-4 py-2 bg-white text-gray-800 rounded-lg hover:bg-gray-100 transition-colors"
            >
              Download {plan.filename}
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

// Job Floor Plans Section
function JobFloorPlansSection({
  job,
  floorPlans,
  onUpload,
  onView,
  onShowHistory,
  onAnalyze,
}: {
  job: Job;
  floorPlans: Record<DocumentType, UIFloorPlan[]>;
  onUpload: (job: Job, documentType?: DocumentType) => void;
  onView: (plan: UIFloorPlan) => void;
  onShowHistory: (plans: UIFloorPlan[], documentType: DocumentType) => void;
  onAnalyze: (plan: UIFloorPlan) => void;
}) {
  const [isExpanded, setIsExpanded] = useState(true);

  // Get document types that have plans
  const hasPlans = Object.values(floorPlans).some((plans) => plans.length > 0);

  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
      {/* Job Header */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
      >
        <div className="flex items-center gap-2">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className={`h-4 w-4 text-gray-400 transition-transform ${isExpanded ? 'rotate-90' : ''}`}
            viewBox="0 0 20 20"
            fill="currentColor"
          >
            <path
              fillRule="evenodd"
              d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z"
              clipRule="evenodd"
            />
          </svg>
          <span className="font-medium text-gray-800">
            {job.jobNumber} - {job.jobName}
          </span>
          {hasPlans && (
            <span className="text-xs text-gray-400">
              ({Object.values(floorPlans).filter((p) => p.length > 0).length} document types)
            </span>
          )}
        </div>
      </button>

      {/* Content */}
      {isExpanded && (
        <div className="border-t border-gray-200 p-4">
          {!hasPlans ? (
            // Empty state
            <div className="text-center py-8">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-12 w-12 mx-auto text-gray-300 mb-3"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M9 13h6m-3-3v6m5 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
              <p className="text-gray-500 mb-3">No floor plans uploaded</p>
              <button
                onClick={() => onUpload(job)}
                className="px-4 py-2 text-sm font-medium rounded-lg transition-colors"
                style={{ backgroundColor: '#285742', color: '#ffffff' }}
              >
                Upload Floor Plan
              </button>
            </div>
          ) : (
            // Show plans by document type
            <div className="space-y-4">
              {DOCUMENT_TYPES.map((docType) => {
                const plans = floorPlans[docType.id];
                const currentPlan = getCurrentVersion(plans);

                if (!currentPlan) return null;

                return (
                  <div key={docType.id} className="flex gap-4 p-4 bg-gray-50 rounded-lg">
                    {/* Thumbnail */}
                    <FileThumbnail
                      fileType={currentPlan.fileType}
                      onClick={() => onView(currentPlan)}
                    />

                    {/* Info */}
                    <div className="flex-1">
                      <div className="flex items-start justify-between">
                        <div>
                          <h4 className="font-medium text-gray-800">{docType.label}</h4>
                          <p className="text-sm text-gray-500 mt-1">
                            Current: {currentPlan.revisionRef || `v${currentPlan.version}`} (v{currentPlan.version})
                            <span className="mx-1">·</span>
                            Uploaded {formatFloorPlanDate(currentPlan.uploadedAt)}
                          </p>
                          {currentPlan.source && (
                            <p className="text-sm text-gray-500">Source: {currentPlan.source}</p>
                          )}
                        </div>
                        <FileTypeBadge fileType={currentPlan.fileType} />
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-2 mt-3">
                        <button
                          onClick={() => onView(currentPlan)}
                          className="px-3 py-1.5 text-sm font-medium rounded-lg transition-colors"
                          style={{ backgroundColor: '#285742', color: '#ffffff' }}
                        >
                          View
                        </button>
                        <a
                          href={currentPlan.fileUrl}
                          download={currentPlan.filename}
                          className="px-3 py-1.5 text-sm font-medium rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 transition-colors"
                        >
                          Download
                        </a>
                        {/* AI Analyze Button - for image and PDF files */}
                        {(currentPlan.fileType === 'png' || currentPlan.fileType === 'jpg' || currentPlan.fileType === 'pdf') && (
                          <button
                            onClick={() => onAnalyze(currentPlan)}
                            className="px-3 py-1.5 text-sm font-medium rounded-lg border border-purple-300 text-purple-700 hover:bg-purple-50 transition-colors flex items-center gap-1.5"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                            </svg>
                            Analyze with AI
                          </button>
                        )}
                        <button
                          onClick={() => onUpload(job, docType.id)}
                          className="px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                        >
                          Upload New Version
                        </button>
                        {plans.length > 1 && (
                          <button
                            onClick={() => onShowHistory(plans, docType.id)}
                            className="px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                          >
                            History ({plans.length})
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Add another document type */}
              <button
                onClick={() => onUpload(job)}
                className="w-full py-3 text-sm text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg border border-dashed border-gray-300 transition-colors"
              >
                + Add another document type
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Main Component
export function FloorPlansView({ project }: FloorPlansViewProps) {
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadPreselectedJob, setUploadPreselectedJob] = useState<Job | undefined>();
  const [viewingPlan, setViewingPlan] = useState<UIFloorPlan | null>(null);
  const [historyState, setHistoryState] = useState<{
    plans: UIFloorPlan[];
    documentType: DocumentType;
  } | null>(null);
  const [analyzingPlan, setAnalyzingPlan] = useState<UIFloorPlan | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [budgetModalState, setBudgetModalState] = useState<{
    isOpen: boolean;
    items: AnalysisItem[];
    jobName: string;
    floorPlanId?: string;
  }>({ isOpen: false, items: [], jobName: '' });

  // Fetch floor plans from Supabase
  const { floorPlansByJob, loading, error, refetch } = useFloorPlans(project.id);
  const { restoreVersion } = useFloorPlanUpload();

  // Transform DB floor plans to UI format, grouped by job and document type
  const jobFloorPlans = useMemo(() => {
    const result: Record<string, Record<DocumentType, UIFloorPlan[]>> = {};

    // Initialize empty records for all jobs
    for (const job of project.jobs) {
      result[job.id] = {
        floor_plan_ga: [],
        furniture_layout: [],
        power_data: [],
        reflected_ceiling: [],
        finishes: [],
        other: [],
      };
    }

    // Transform and add DB floor plans
    for (const [jobId, docTypes] of Object.entries(floorPlansByJob)) {
      if (!result[jobId]) continue;

      for (const [docType, plans] of Object.entries(docTypes)) {
        result[jobId][docType as DocumentType] = plans.map(dbToUIFloorPlan);
      }
    }

    return result;
  }, [project.jobs, floorPlansByJob]);

  // Count total floor plans
  const totalPlans = useMemo(() => {
    let count = 0;
    for (const jobPlans of Object.values(jobFloorPlans)) {
      for (const plans of Object.values(jobPlans)) {
        if (plans.some((p) => p.isCurrent)) count++;
      }
    }
    return count;
  }, [jobFloorPlans]);

  const handleUpload = useCallback((job: Job, documentType?: DocumentType) => {
    setUploadPreselectedJob(job);
    setShowUploadModal(true);
  }, []);

  const handleUploadSuccess = useCallback(() => {
    // Refresh the floor plans list
    refetch();
    setShowUploadModal(false);
    setUploadPreselectedJob(undefined);
  }, [refetch]);

  const handleRestore = useCallback(async (plan: UIFloorPlan) => {
    setRestoring(true);
    try {
      // Convert back to DB format for the restore function
      const dbPlan: FloorPlanWithUrl = {
        id: plan.id,
        job_id: plan.jobId,
        document_type: plan.documentType as FloorPlanDocumentType,
        version: plan.version,
        is_current: plan.isCurrent,
        filename: plan.filename,
        file_url: plan.fileUrl,
        file_type: plan.fileType as FloorPlanFileType,
        file_size: plan.fileSize,
        revision_ref: plan.revisionRef || null,
        source: plan.source || null,
        notes: plan.notes || null,
        uploaded_by: plan.uploadedBy || null,
        uploaded_at: plan.uploadedAt,
        signedUrl: plan.signedUrl,
      };

      const result = await restoreVersion(dbPlan);
      if (result) {
        await refetch();
        setHistoryState(null);
      }
    } finally {
      setRestoring(false);
    }
  }, [restoreVersion, refetch]);

  const handleAddToBudget = useCallback((items: FloorPlanItem[]) => {
    if (!analyzingPlan) return;

    // Get job name from the plan's job_id
    const job = project.jobs.find(j => j.id === analyzingPlan.jobId);
    const jobName = job?.jobName || job?.jobNumber || 'Unknown Floor';

    // Convert FloorPlanItem to AnalysisItem
    const analysisItems: AnalysisItem[] = items.map(item => ({
      code: item.code,
      typology: item.typology,
      quantity: item.quantity,
      autoCoded: item.autoCoded,
    }));

    setBudgetModalState({
      isOpen: true,
      items: analysisItems,
      jobName,
      floorPlanId: analyzingPlan.id,
    });
  }, [analyzingPlan, project.jobs]);

  const handleBudgetModalClose = useCallback(() => {
    setBudgetModalState({ isOpen: false, items: [], jobName: '' });
  }, []);

  const handleBudgetSuccess = useCallback((budgetId: string, sectionId: string) => {
    // Close the analysis modal
    setAnalyzingPlan(null);
    setBudgetModalState({ isOpen: false, items: [], jobName: '' });
    // Could navigate to budget tab here if needed
    console.log('Budget updated:', budgetId, 'Section:', sectionId);
  }, []);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-xl font-bold" style={{ color: '#100c08' }}>
            Floor Plans
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            Reference drawings organized by project phase
            {!loading && totalPlans > 0 && (
              <span className="ml-2">· {totalPlans} document{totalPlans !== 1 ? 's' : ''}</span>
            )}
            {loading && <span className="ml-2">· Loading...</span>}
          </p>
        </div>

        <button
          onClick={() => {
            setUploadPreselectedJob(undefined);
            setShowUploadModal(true);
          }}
          className="px-4 py-2 text-sm font-medium rounded-lg transition-colors flex items-center gap-2"
          style={{ backgroundColor: '#285742', color: '#ffffff' }}
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zM6.293 6.707a1 1 0 010-1.414l3-3a1 1 0 011.414 0l3 3a1 1 0 01-1.414 1.414L11 5.414V13a1 1 0 11-2 0V5.414L7.707 6.707a1 1 0 01-1.414 0z" clipRule="evenodd" />
          </svg>
          Upload Plans
        </button>
      </div>

      {/* Error State */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-700">{error}</p>
          <button
            onClick={refetch}
            className="mt-2 text-sm text-red-600 hover:text-red-800 underline"
          >
            Try again
          </button>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="flex flex-col items-center justify-center py-16">
          <TFPLoader size="lg" variant="rotate" message="Loading floor plans..." />
        </div>
      )}

      {/* Job Sections */}
      {!loading && (
        <div className="space-y-4">
          {project.jobs.map((job) => (
            <JobFloorPlansSection
              key={job.id}
              job={job}
              floorPlans={jobFloorPlans[job.id] || {
                floor_plan_ga: [],
                furniture_layout: [],
                power_data: [],
                reflected_ceiling: [],
                finishes: [],
                other: [],
              }}
              onUpload={handleUpload}
              onView={setViewingPlan}
              onShowHistory={(plans, docType) => setHistoryState({ plans, documentType: docType })}
              onAnalyze={setAnalyzingPlan}
            />
          ))}
        </div>
      )}

      {/* Empty state if no jobs */}
      {project.jobs.length === 0 && (
        <div className="text-center py-12 bg-gray-50 rounded-lg">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-12 w-12 mx-auto text-gray-300 mb-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M9 13h6m-3-3v6m5 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
            />
          </svg>
          <p className="text-gray-500">No jobs in this project yet</p>
          <p className="text-sm text-gray-400 mt-1">Add jobs to start uploading floor plans</p>
        </div>
      )}

      {/* Upload Modal */}
      {showUploadModal && (
        <UploadModal
          project={project}
          preselectedJob={uploadPreselectedJob}
          onClose={() => {
            setShowUploadModal(false);
            setUploadPreselectedJob(undefined);
          }}
          onUploadSuccess={handleUploadSuccess}
        />
      )}

      {/* Version History Panel */}
      {historyState && (
        <VersionHistoryPanel
          plans={historyState.plans}
          documentType={historyState.documentType}
          onClose={() => setHistoryState(null)}
          onView={setViewingPlan}
          onRestore={handleRestore}
          restoring={restoring}
        />
      )}

      {/* Floor Plan Viewer */}
      {viewingPlan && (
        <FloorPlanViewer
          plan={viewingPlan}
          onClose={() => setViewingPlan(null)}
        />
      )}

      {/* AI Analysis Modal */}
      {analyzingPlan && (
        <AIAnalysisModal
          plan={analyzingPlan}
          projectId={project.id}
          onClose={() => setAnalyzingPlan(null)}
          onAddToBudget={handleAddToBudget}
        />
      )}

      {/* Add to Budget Modal */}
      <AddToBudgetModal
        isOpen={budgetModalState.isOpen}
        onClose={handleBudgetModalClose}
        projectId={project.id}
        jobName={budgetModalState.jobName}
        floorPlanId={budgetModalState.floorPlanId}
        items={budgetModalState.items}
        onSuccess={handleBudgetSuccess}
      />
    </div>
  );
}
