'use client';

import { useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import type { FloorPlan, FloorPlanDocumentType, FloorPlanFileType } from '@/types/database';

// Type-safe Supabase operations (working around inference issues)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

export interface UploadFloorPlanParams {
  file: File;
  projectId: string;
  jobId: string;
  documentType: FloorPlanDocumentType;
  revisionRef?: string;
  source?: string;
  notes?: string;
}

export interface UploadProgress {
  percent: number;
  status: 'idle' | 'uploading' | 'processing' | 'complete' | 'error';
  message: string;
}

// Get file type from extension
function getFileType(filename: string): FloorPlanFileType | null {
  const ext = filename.toLowerCase().split('.').pop();
  switch (ext) {
    case 'pdf':
      return 'pdf';
    case 'dwg':
      return 'dwg';
    case 'png':
      return 'png';
    case 'jpg':
    case 'jpeg':
      return 'jpg';
    default:
      return null;
  }
}

// Get content type for upload
function getContentType(fileType: FloorPlanFileType | null): string {
  switch (fileType) {
    case 'pdf':
      return 'application/pdf';
    case 'png':
      return 'image/png';
    case 'jpg':
      return 'image/jpeg';
    case 'dwg':
      return 'application/x-dwg';
    default:
      return 'application/octet-stream';
  }
}

export function useFloorPlanUpload() {
  const [progress, setProgress] = useState<UploadProgress>({
    percent: 0,
    status: 'idle',
    message: '',
  });
  const [uploading, setUploading] = useState(false);

  /**
   * Upload a floor plan file to storage and create database record
   */
  const uploadFloorPlan = useCallback(
    async (params: UploadFloorPlanParams): Promise<FloorPlan | null> => {
      const { file, projectId, jobId, documentType, revisionRef, source, notes } = params;

      setUploading(true);
      setProgress({ percent: 0, status: 'uploading', message: 'Preparing upload...' });

      try {
        // Validate file
        const fileType = getFileType(file.name);
        if (!fileType) {
          throw new Error('Unsupported file type. Please upload PDF, PNG, JPG, or DWG files.');
        }

        setProgress({ percent: 10, status: 'uploading', message: 'Checking existing versions...' });

        // Get current max version for this job and document type
        const { data: existingPlans, error: fetchError } = await db
          .from('floor_plans')
          .select('version')
          .eq('job_id', jobId)
          .eq('document_type', documentType)
          .order('version', { ascending: false })
          .limit(1);

        if (fetchError) {
          throw new Error(`Failed to check existing versions: ${fetchError.message}`);
        }

        const plans = existingPlans as { version: number }[] | null;
        const newVersion = plans && plans.length > 0 ? plans[0].version + 1 : 1;

        setProgress({ percent: 20, status: 'uploading', message: 'Uploading file...' });

        // Generate storage path: {projectId}/{jobId}/{documentType}/v{version}_{filename}
        const timestamp = Date.now();
        const safeFilename = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
        const storagePath = `${projectId}/${jobId}/${documentType}/v${newVersion}_${timestamp}_${safeFilename}`;

        // Upload to storage
        const { error: uploadError } = await db.storage
          .from('floor-plans')
          .upload(storagePath, file, {
            contentType: getContentType(fileType),
            upsert: false,
          });

        if (uploadError) {
          throw new Error(`Upload failed: ${uploadError.message}`);
        }

        setProgress({ percent: 60, status: 'processing', message: 'Updating database...' });

        // Mark all existing versions as not current
        if (newVersion > 1) {
          const { error: updateError } = await db
            .from('floor_plans')
            .update({ is_current: false })
            .eq('job_id', jobId)
            .eq('document_type', documentType);

          if (updateError) {
            console.error('Error marking old versions:', updateError);
            // Don't throw - continue with insert
          }
        }

        setProgress({ percent: 80, status: 'processing', message: 'Creating record...' });

        // Create database record
        const { data: newPlan, error: insertError } = await db
          .from('floor_plans')
          .insert({
            job_id: jobId,
            document_type: documentType,
            version: newVersion,
            is_current: true,
            filename: file.name,
            file_url: storagePath,
            file_type: fileType,
            file_size: file.size,
            revision_ref: revisionRef || null,
            source: source || null,
            notes: notes || null,
            uploaded_by: null, // TODO: Get current user ID
          })
          .select()
          .single();

        if (insertError) {
          // Try to clean up uploaded file
          await db.storage.from('floor-plans').remove([storagePath]);
          throw new Error(`Failed to create record: ${insertError.message}`);
        }

        setProgress({ percent: 100, status: 'complete', message: 'Upload complete!' });
        return newPlan;
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Upload failed';
        setProgress({ percent: 0, status: 'error', message });
        console.error('Floor plan upload error:', error);
        return null;
      } finally {
        setUploading(false);
      }
    },
    []
  );

  /**
   * Generate a signed URL for viewing a floor plan
   * URLs expire after 1 hour by default
   */
  const getFloorPlanUrl = useCallback(
    async (floorPlan: FloorPlan, expiresIn: number = 3600): Promise<string | null> => {
      if (!floorPlan.file_url) {
        return null;
      }

      try {
        const { data, error } = await db.storage
          .from('floor-plans')
          .createSignedUrl(floorPlan.file_url, expiresIn);

        if (error) {
          console.error('Error generating signed URL:', error);
          return null;
        }

        return data.signedUrl;
      } catch (error) {
        console.error('Error getting floor plan URL:', error);
        return null;
      }
    },
    []
  );

  /**
   * Download a floor plan file
   */
  const downloadFloorPlan = useCallback(async (floorPlan: FloorPlan): Promise<Blob | null> => {
    if (!floorPlan.file_url) {
      return null;
    }

    try {
      const { data, error } = await db.storage
        .from('floor-plans')
        .download(floorPlan.file_url);

      if (error) {
        console.error('Error downloading floor plan:', error);
        return null;
      }

      return data;
    } catch (error) {
      console.error('Error downloading floor plan:', error);
      return null;
    }
  }, []);

  /**
   * Delete a floor plan (both from storage and database)
   */
  const deleteFloorPlan = useCallback(async (floorPlan: FloorPlan): Promise<boolean> => {
    try {
      // Delete from storage first
      if (floorPlan.file_url) {
        const { error: storageError } = await db.storage
          .from('floor-plans')
          .remove([floorPlan.file_url]);

        if (storageError) {
          console.error('Error deleting from storage:', storageError);
          // Continue to delete database record anyway
        }
      }

      // Delete database record
      const { error: dbError } = await db
        .from('floor_plans')
        .delete()
        .eq('id', floorPlan.id);

      if (dbError) {
        throw new Error(`Failed to delete record: ${dbError.message}`);
      }

      // If this was the current version, make the previous version current
      if (floorPlan.is_current && floorPlan.version > 1) {
        const { error: updateError } = await db
          .from('floor_plans')
          .update({ is_current: true })
          .eq('job_id', floorPlan.job_id)
          .eq('document_type', floorPlan.document_type)
          .eq('version', floorPlan.version - 1);

        if (updateError) {
          console.error('Error updating previous version:', updateError);
        }
      }

      return true;
    } catch (error) {
      console.error('Error deleting floor plan:', error);
      return false;
    }
  }, []);

  /**
   * Restore a previous version as the current version
   */
  const restoreVersion = useCallback(
    async (floorPlan: FloorPlan): Promise<FloorPlan | null> => {
      if (!floorPlan.file_url || !floorPlan.job_id) {
        return null;
      }

      try {
        // Get current max version
        const { data: existingPlans, error: fetchError } = await db
          .from('floor_plans')
          .select('version')
          .eq('job_id', floorPlan.job_id)
          .eq('document_type', floorPlan.document_type)
          .order('version', { ascending: false })
          .limit(1);

        if (fetchError) {
          throw new Error(`Failed to fetch versions: ${fetchError.message}`);
        }

        const plans = existingPlans as { version: number }[] | null;
        const newVersion = plans && plans.length > 0 ? plans[0].version + 1 : 1;

        // Download the old file
        const { data: fileBlob, error: downloadError } = await db.storage
          .from('floor-plans')
          .download(floorPlan.file_url);

        if (downloadError || !fileBlob) {
          throw new Error('Failed to download original file');
        }

        // Generate new storage path
        const timestamp = Date.now();
        const ext = floorPlan.filename.split('.').pop() || '';
        const baseName = floorPlan.filename.replace(`.${ext}`, '');
        const newStoragePath = `${floorPlan.file_url.split('/').slice(0, 2).join('/')}/${floorPlan.document_type}/v${newVersion}_${timestamp}_${baseName}_restored.${ext}`;

        // Upload as new version
        const { error: uploadError } = await db.storage
          .from('floor-plans')
          .upload(newStoragePath, fileBlob, {
            contentType: getContentType(floorPlan.file_type),
          });

        if (uploadError) {
          throw new Error(`Failed to upload restored file: ${uploadError.message}`);
        }

        // Mark all existing versions as not current
        await db
          .from('floor_plans')
          .update({ is_current: false })
          .eq('job_id', floorPlan.job_id)
          .eq('document_type', floorPlan.document_type);

        // Create new record
        const { data: newPlan, error: insertError } = await db
          .from('floor_plans')
          .insert({
            job_id: floorPlan.job_id,
            document_type: floorPlan.document_type,
            version: newVersion,
            is_current: true,
            filename: floorPlan.filename,
            file_url: newStoragePath,
            file_type: floorPlan.file_type,
            file_size: floorPlan.file_size,
            revision_ref: floorPlan.revision_ref,
            source: floorPlan.source,
            notes: `Restored from v${floorPlan.version}`,
            uploaded_by: null,
          })
          .select()
          .single();

        if (insertError) {
          throw new Error(`Failed to create restored record: ${insertError.message}`);
        }

        return newPlan;
      } catch (error) {
        console.error('Error restoring version:', error);
        return null;
      }
    },
    []
  );

  const resetProgress = useCallback(() => {
    setProgress({ percent: 0, status: 'idle', message: '' });
  }, []);

  return {
    uploadFloorPlan,
    getFloorPlanUrl,
    downloadFloorPlan,
    deleteFloorPlan,
    restoreVersion,
    progress,
    uploading,
    resetProgress,
  };
}
