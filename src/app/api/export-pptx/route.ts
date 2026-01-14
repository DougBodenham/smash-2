import { NextRequest, NextResponse } from 'next/server';
import { exec } from 'child_process';
import { promisify } from 'util';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';

const execAsync = promisify(exec);

// Export data interface matching what the frontend sends
export interface ExportData {
  projectName: string;
  clientName: string;
  currency?: string;
  consultantName?: string;
  consultantRole?: string;
  consultantEmail?: string;
  consultantPhone?: string;
  officeAddress?: string;
  sections: {
    name: string;
    items: {
      category: string;
      code: string;
      budgetPrice: number;
      quantity: number;
      options: {
        tier: 'bronze' | 'silver' | 'gold';
        productName: string;
        manufacturer: string;
        price: number;
        imageUrl?: string | null;
      }[];
    }[];
  }[];
}

export async function POST(request: NextRequest) {
  // Create temp directory for this export
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'pptx-export-'));
  const inputJsonPath = path.join(tempDir, 'input.json');
  const outputPptxPath = path.join(tempDir, 'output.pptx');

  try {
    const data: ExportData = await request.json();

    // Validate required fields
    if (!data.projectName) {
      return NextResponse.json(
        { error: 'Project name is required' },
        { status: 400 }
      );
    }

    if (!data.sections || data.sections.length === 0) {
      return NextResponse.json(
        { error: 'At least one section is required' },
        { status: 400 }
      );
    }

    // Write input JSON to temp file
    await fs.writeFile(inputJsonPath, JSON.stringify(data, null, 2));

    // Get absolute paths
    const projectRoot = process.cwd();
    const scriptPath = path.join(projectRoot, 'scripts/pptx/export_options.py');
    const templatePath = path.join(projectRoot, 'public/templates/TFP_Image Document_Template_ExtraWide_v5.pptx');

    // Verify template exists
    try {
      await fs.access(templatePath);
    } catch {
      return NextResponse.json(
        { error: 'Template file not found' },
        { status: 500 }
      );
    }

    // Execute Python script
    const command = `python3 "${scriptPath}" "${inputJsonPath}" "${templatePath}" "${outputPptxPath}"`;

    console.log('[export-pptx] Running command:', command);

    try {
      const { stdout, stderr } = await execAsync(command, {
        timeout: 60000, // 60 second timeout
        cwd: projectRoot,
      });

      if (stdout) console.log('[export-pptx] stdout:', stdout);
      if (stderr) console.log('[export-pptx] stderr:', stderr);
    } catch (execError: unknown) {
      const error = execError as { message?: string; stderr?: string; stdout?: string };
      console.error('[export-pptx] Python script error:', error);
      return NextResponse.json(
        { error: `Python script failed: ${error.stderr || error.message}` },
        { status: 500 }
      );
    }

    // Read the generated PPTX file
    const pptxBuffer = await fs.readFile(outputPptxPath);

    // Create a safe filename
    const safeProjectName = data.projectName
      .replace(/[^a-zA-Z0-9\s-]/g, '')
      .replace(/\s+/g, '_')
      .substring(0, 50);
    const filename = `${safeProjectName}_Product_Options.pptx`;

    // Return as downloadable file
    return new NextResponse(pptxBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': pptxBuffer.length.toString(),
      },
    });
  } catch (error) {
    console.error('[export-pptx] Error generating presentation:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to generate presentation' },
      { status: 500 }
    );
  } finally {
    // Clean up temp files
    try {
      await fs.rm(tempDir, { recursive: true, force: true });
    } catch (cleanupError) {
      console.error('[export-pptx] Failed to clean up temp files:', cleanupError);
    }
  }
}
