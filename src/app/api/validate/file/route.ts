import { writeFile } from 'node:fs/promises';
import { track } from '@vercel/analytics/server';
import { validateAccessibility } from 'gtfs-accessibility-validator';
import { NextResponse } from 'next/server';
import { temporaryFileTask } from 'tempy';

export const maxDuration = 300; // 5 minutes

export const POST = async (request: Request) => {
  const formData = await request.formData();
  const file = formData.get('file');

  if (!(file instanceof File)) {
    return NextResponse.json(
      {
        error: 'No files received',
        success: false,
      },
      { status: 400 },
    );
  }

  try {
    const report = await temporaryFileTask(
      async (path) => {
        await writeFile(path, new Uint8Array(await file.arrayBuffer()));
        return validateAccessibility({ sources: [{ schedule: { path } }] });
      },
      { extension: 'zip' },
    );

    await track('GTFS Uploaded');

    return NextResponse.json({
      success: true,
      results: report.sources[0],
    });
  } catch (error) {
    console.log('Error occurred ', error);
    return NextResponse.json(
      {
        error: 'Unable to process GTFS',
        success: false,
      },
      { status: 400 },
    );
  }
};
