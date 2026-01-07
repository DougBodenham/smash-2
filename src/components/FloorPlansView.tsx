'use client';

import { useState, useRef, useCallback, useMemo } from 'react';
import { Project, Job } from '@/types/project';
import {
  FloorPlan,
  DocumentType,
  DOCUMENT_TYPES,
  FILE_TYPE_INFO,
  formatFileSize,
  formatFloorPlanDate,
  getCurrentVersion,
  getVersionHistory,
  isPreviewable,
  getDocumentTypeLabel,
} from '@/types/floorPlan';
import {
  getFloorPlansGroupedByType,
  COMMON_SOURCES,
  UPLOADERS,
} from '@/data/mockFloorPlans';

interface FloorPlansViewProps {
  project: Project;
}

// File Type Badge
function FileTypeBadge({ fileType }: { fileType: FloorPlan['fileType'] }) {
  const info = FILE_TYPE_INFO[fileType];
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
  fileType: FloorPlan['fileType'];
  onClick?: () => void;
}) {
  const info = FILE_TYPE_INFO[fileType];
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
  onUpload,
}: {
  project: Project;
  preselectedJob?: Job;
  onClose: () => void;
  onUpload: (data: {
    jobId: string;
    documentType: DocumentType;
    file: File;
    revisionRef?: string;
    source?: string;
    notes?: string;
  }) => void;
}) {
  const [selectedJob, setSelectedJob] = useState<string>(preselectedJob?.id || '');
  const [documentType, setDocumentType] = useState<DocumentType>('floor_plan_ga');
  const [revisionRef, setRevisionRef] = useState('');
  const [source, setSource] = useState('');
  const [notes, setNotes] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedJob || !selectedFile) return;

    onUpload({
      jobId: selectedJob,
      documentType,
      file: selectedFile,
      revisionRef: revisionRef || undefined,
      source: source || undefined,
      notes: notes || undefined,
    });
    onClose();
  };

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

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!selectedJob || !selectedFile}
              className="px-4 py-2 text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ backgroundColor: '#285742' }}
            >
              Upload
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
}: {
  plans: FloorPlan[];
  documentType: DocumentType;
  onClose: () => void;
  onView: (plan: FloorPlan) => void;
  onRestore: (plan: FloorPlan) => void;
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
                    className="text-xs px-2 py-1 rounded text-green-600 hover:bg-green-100 transition-colors"
                  >
                    Restore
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

// Floor Plan Viewer
function FloorPlanViewer({
  plan,
  onClose,
}: {
  plan: FloorPlan;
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
}: {
  job: Job;
  floorPlans: Record<DocumentType, FloorPlan[]>;
  onUpload: (job: Job, documentType?: DocumentType) => void;
  onView: (plan: FloorPlan) => void;
  onShowHistory: (plans: FloorPlan[], documentType: DocumentType) => void;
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
  const [viewingPlan, setViewingPlan] = useState<FloorPlan | null>(null);
  const [historyState, setHistoryState] = useState<{
    plans: FloorPlan[];
    documentType: DocumentType;
  } | null>(null);

  // Get floor plans for each job
  const jobFloorPlans = useMemo(() => {
    const result: Record<string, Record<DocumentType, FloorPlan[]>> = {};
    for (const job of project.jobs) {
      result[job.id] = getFloorPlansGroupedByType(job.id);
    }
    return result;
  }, [project.jobs]);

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

  const handleUploadSubmit = useCallback((data: {
    jobId: string;
    documentType: DocumentType;
    file: File;
    revisionRef?: string;
    source?: string;
    notes?: string;
  }) => {
    // In production, this would upload to Supabase Storage
    console.log('Upload floor plan:', data);
    // For now, just close the modal
    setShowUploadModal(false);
    setUploadPreselectedJob(undefined);
  }, []);

  const handleRestore = useCallback((plan: FloorPlan) => {
    // In production, this would create a new version from the old one
    console.log('Restore version:', plan);
    setHistoryState(null);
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
            {totalPlans > 0 && (
              <span className="ml-2">· {totalPlans} document{totalPlans !== 1 ? 's' : ''}</span>
            )}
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

      {/* Job Sections */}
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
          />
        ))}
      </div>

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
          onUpload={handleUploadSubmit}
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
        />
      )}

      {/* Floor Plan Viewer */}
      {viewingPlan && (
        <FloorPlanViewer
          plan={viewingPlan}
          onClose={() => setViewingPlan(null)}
        />
      )}
    </div>
  );
}
