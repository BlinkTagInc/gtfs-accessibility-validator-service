import { track } from '@vercel/analytics/server';
import { validateAccessibility } from 'gtfs-accessibility-validator';
import { NextResponse } from 'next/server';

export const maxDuration = 300; // 5 minutes

export const POST = async (request: Request) => {
  const body = await request.json();
  const gtfsUrl = body.url;

  if (typeof gtfsUrl !== 'string' || !gtfsUrl.trim()) {
    return NextResponse.json(
      {
        error: 'Missing URL',
        success: false,
      },
      { status: 400 },
    );
  }

  try {
    const report = await validateAccessibility({
      sources: [{ schedule: { url: gtfsUrl } }],
    });

    await track('GTFS Uploaded', {
      url: gtfsUrl,
    });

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
