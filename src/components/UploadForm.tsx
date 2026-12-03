'use client';

import type {
  AccessibilityCheck,
  AccessibilitySourceResult,
} from 'gtfs-accessibility-validator';
import { Fragment, useCallback, useState } from 'react';
import { type FileRejection, useDropzone } from 'react-dropzone';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

import { Loading } from './Loading';

const guidelineLinks: Record<string, string> = {
  tripsWithWheelchairAccessibility: '#issue-0',
  stopsWithWheelchairBoarding: '#issue-1',
  stopsWithTTSStopName: '#issue-2',
  hasLevels: '#issue-3',
  hasPathways: '#issue-4',
  routeColorContrastIsValid: '#issue-5',
};

const Status = ({ status }: { status: AccessibilityCheck['status'] }) => {
  if (status === 'pass') {
    return <span className="text-green-500">✅︎ Pass</span>;
  }

  if (status === 'fail') {
    return <span className="text-red-500">❌ Fail</span>;
  }

  return <span>Not applicable</span>;
};

const UploadForm = () => {
  const [url, setUrl] = useState('');
  const [validationResults, setValidationResults] = useState<
    AccessibilitySourceResult | undefined
  >();
  const [loading, setLoading] = useState(false);

  const onDrop = useCallback(
    async (acceptedFiles: File[], rejectedFiles: FileRejection[]) => {
      if (rejectedFiles.length > 0) {
        toast(
          rejectedFiles
            .flatMap((file) => {
              if (
                file.errors.some((error) => error.code === 'file-too-large')
              ) {
                return [
                  'File is too large. (Maximum file size is 4.5MB). Try loading via URL instead of file upload, or use the GTFS Accessibliity Validator from the command line.',
                ];
              }

              return file.errors.map((fileError) => fileError.message);
            })
            .join(', '),
          { type: 'error' },
        );
        return;
      }

      const file = acceptedFiles[0];
      const formData = new FormData();
      formData.append('file', file);

      setUrl('');
      setLoading(true);

      try {
        const response = await fetch('/api/validate/file', {
          method: 'POST',
          body: formData,
        });

        if (response.ok === false) {
          const data = await response.json();
          toast(
            data.error ??
              'Error processing GTFS. For help, email gtfs@blinktag.com with the GTFS you are trying to use.',
            {
              type: 'error',
            },
          );
          setLoading(false);
          return;
        }

        const data = await response.json();

        if (data.success === false) {
          toast(
            'Error processing GTFS. For help, email gtfs@blinktag.com with the GTFS you are trying to use.',
            { type: 'error' },
          );
          setLoading(false);
          return;
        }

        setValidationResults(data.results);
        setLoading(false);
      } catch (error) {
        console.error('Error:', error);
        toast('Error validating GTFS', { type: 'error' });
        setLoading(false);
      }
    },
    [],
  );
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/x-zip': ['.zip'],
    },
    maxSize: 4.5 * 1024 * 1024,
    maxFiles: 1,
  });

  return (
    <>
      {validationResults ? (
        <>
          <div>
            <h3 className="mb-0">Validation Results</h3>
            {url && <div className="text-sm">GTFS URL: {url}</div>}
            {validationResults.agencies.some(Boolean) && (
              <div className="text-sm">
                Agency:{' '}
                <span className="font-semibold">
                  {validationResults.agencies.filter(Boolean).join(', ')}
                </span>
              </div>
            )}
            {validationResults.feedInfo.map((feed, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: Feed metadata has no row ID and stays in import order for the lifetime of this report.
              <Fragment key={index}>
                {feed.version && (
                  <div className="text-sm">
                    Feed Version:{' '}
                    <span className="font-semibold">{feed.version}</span>
                  </div>
                )}
                {(feed.startDate !== null || feed.endDate !== null) && (
                  <div className="text-sm">
                    Date Range:{' '}
                    <span className="font-semibold">
                      {feed.startDate ?? 'Unspecified'} -{' '}
                      {feed.endDate ?? 'Unspecified'}
                    </span>
                  </div>
                )}
              </Fragment>
            ))}
            <table className="mt-2">
              <thead>
                <tr>
                  <th>Status</th>
                  <th>Item</th>
                  <th>Value</th>
                </tr>
              </thead>
              <tbody>
                {validationResults.checks.map((check) => (
                  <tr key={check.id}>
                    <td>
                      <Status status={check.status} />
                    </td>
                    <td className="leading-4">
                      {check.name}
                      {check.routes && check.routes.length > 0 && (
                        <span>
                          <br />
                          {check.routes
                            .map(
                              (route) =>
                                route.route_short_name ||
                                route.route_long_name ||
                                route.route_id,
                            )
                            .join(', ')}
                        </span>
                      )}
                      {guidelineLinks[check.id] && (
                        <>
                          <br />
                          <a
                            href={guidelineLinks[check.id]}
                            className="text-xs"
                          >
                            Details
                          </a>
                        </>
                      )}
                    </td>
                    <td>{check.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <button
            type="button"
            onClick={() => setValidationResults(undefined)}
            className="mt-3"
          >
            Validate another GTFS URL
          </button>
        </>
      ) : (
        <>
          <h2>Validate GTFS accessibility</h2>
          {loading ? (
            <Loading url={url} />
          ) : (
            <>
              <form
                className="flex flex-row gap-3 items-start"
                onSubmit={async (event) => {
                  event.preventDefault();

                  if (!url) {
                    toast('Please enter a URL', { type: 'error' });
                    return;
                  }

                  setLoading(true);

                  try {
                    const response = await fetch('/api/validate/url', {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                      },
                      body: JSON.stringify({ url }),
                    });

                    if (response.ok === false) {
                      const data = await response.json();
                      toast(
                        data.error ??
                          'Error processing GTFS. For help, email gtfs@blinktag.com with the GTFS you are trying to use.',
                        {
                          type: 'error',
                        },
                      );
                      setLoading(false);
                      return;
                    }

                    const data = await response.json();

                    if (data.success === false) {
                      toast(data.error, { type: 'error' });
                      setLoading(false);
                      return;
                    }

                    setValidationResults(data.results);
                    setLoading(false);
                  } catch (error) {
                    console.error('Error:', error);
                    toast(
                      'Error processing GTFS. For help, email gtfs@blinktag.com with the GTFS you are trying to use.',
                      {
                        type: 'error',
                      },
                    );
                    setLoading(false);
                  }
                }}
              >
                <label className="sr-only" htmlFor="gtfs_url">
                  GTFS URL
                </label>
                <input
                  type="text"
                  id="gtfs_url"
                  placeholder="Enter URL of zipped GTFS file"
                  className="block w-full"
                  value={url}
                  onChange={(event) => {
                    setUrl(event.target.value);
                  }}
                />
                <button type="submit" className="block w-[150px]">
                  Validate
                </button>
              </form>
              <div className="text-center text-2xl my-3">OR</div>
              <div
                className="flex items-center justify-center w-full"
                {...getRootProps()}
              >
                <label
                  htmlFor="dropzone-file"
                  className="flex flex-col items-center justify-center w-full border-2 border-gray-300 border-dashed rounded-lg cursor-pointer bg-gray-50 hover:bg-gray-100"
                >
                  <div className="flex flex-col items-center justify-center pt-5 pb-6">
                    <input {...getInputProps()} />
                    <svg
                      aria-hidden="true"
                      className="w-10 h-10 mb-3 text-gray-400"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                      ></path>
                    </svg>
                    <div className="mb-2 text-sm text-gray-500">
                      {isDragActive ? (
                        <span className="font-semibold">
                          Drag &apos;n&apos; drop a zipped GTFS file here
                        </span>
                      ) : (
                        <span>
                          <span className="font-semibold">
                            Click to upload GTFS
                          </span>{' '}
                          or drag &apos;n&apos; drop
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-gray-500">
                      Zipped GTFS only (MAX. 4.5MB)
                    </div>
                  </div>
                </label>
              </div>
            </>
          )}
        </>
      )}
      <ToastContainer />
    </>
  );
};

export default UploadForm;
