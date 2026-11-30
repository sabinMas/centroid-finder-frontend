// The "Export" menu shown next to a finished job: download the results as CSV, JSON, TSV, or a
// PNG of the path drawn over the video's first frame.
//
// HOW THE EXPORT WORKS (nothing here needs a backend change, everything is built in the browser):
//   1. Fetch the job's CSV from the backend (the same /results/<uuid>.csv the "Download CSV"
//      button links to).
//   2. src/lib/export/parseCsv.js reads it into rows.
//   3. toJson.js / toTsv.js turn the rows into text, or trajectoryPng.js draws the picture
//      (using the plan from trajectory.js and the first frame from api/thumbnail.js).
//   4. download.js saves the result as `<video>-<jobId>.<ext>` (fileName.js).
//
// WHERE IT IS USED: src/components/JobStatusPanel.jsx mounts it once a job is done.
import { useState } from 'react';
import { Alert, Button, Menu, MenuItem, Portal, Snackbar } from '@mui/material';
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown';
import FileDownloadIcon from '@mui/icons-material/FileDownload';
import { useParams } from 'react-router-dom';
import { getThumbnailUrl } from '../../api/thumbnail.js';
import { exportFileName, jobIdFromResultLink } from '../../lib/export/fileName.js';
import { parseCsv } from '../../lib/export/parseCsv.js';
import { toJson } from '../../lib/export/toJson.js';
import { toTsv } from '../../lib/export/toTsv.js';
import { downloadBlob } from './download.js';
import { renderTrajectoryPng } from './trajectoryPng.js';

/** The formats offered, in menu order. `build` makes the file's Blob from the CSV text. */
const FORMATS = [
  {
    id: 'csv',
    label: 'CSV (original)',
    extension: 'csv',
    build: async function buildCsv(csvText) {
      return new Blob([csvText], { type: 'text/csv' });
    },
  },
  {
    id: 'json',
    label: 'JSON',
    extension: 'json',
    build: async function buildJson(csvText) {
      return new Blob([toJson(parseCsv(csvText))], { type: 'application/json' });
    },
  },
  {
    id: 'tsv',
    label: 'TSV (with header row)',
    extension: 'tsv',
    build: async function buildTsv(csvText) {
      return new Blob([toTsv(parseCsv(csvText))], { type: 'text/tab-separated-values' });
    },
  },
  {
    id: 'png',
    label: 'PNG (path over the first frame)',
    extension: 'png',
    build: async function buildPng(csvText, videoFilename) {
      return renderTrajectoryPng(getThumbnailUrl(videoFilename), parseCsv(csvText));
    },
  },
];

/**
 * Downloads the job's CSV text from the backend.
 *
 * @param {string} resultLink - "/results/<uuid>.csv"
 * @returns {Promise<string>}
 * @throws {Error} when the request fails or the server answers with an error status
 */
async function fetchCsvText(resultLink) {
  const response = await fetch(resultLink);
  if (!response.ok) {
    throw new Error(`Could not download the results (the server answered ${response.status}).`);
  }
  return response.text();
}

/**
 * The Export button and its menu.
 *
 * The video's name comes from `videoFilename`, or, when that is left out, from the page's
 * `/preview/:filename` address, because the menu is shown inside that page.
 *
 * @param {{ resultLink: string, videoFilename?: string }} props
 *   `resultLink` must already be checked with isSafeResultLink (JobStatusPanel does this).
 * @returns {JSX.Element}
 */
export function ExportMenu({ resultLink, videoFilename }) {
  const { filename: filenameFromRoute } = useParams();
  const video = videoFilename ?? filenameFromRoute ?? 'video';
  const jobId = jobIdFromResultLink(resultLink) ?? 'job';

  const [anchor, setAnchor] = useState(null);
  const [busyFormatId, setBusyFormatId] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);

  async function handleFormatClick(format) {
    setAnchor(null);
    setErrorMessage(null);
    setBusyFormatId(format.id);
    try {
      const csvText = await fetchCsvText(resultLink);
      const blob = await format.build(csvText, video);
      downloadBlob(blob, exportFileName(video, jobId, format.extension));
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setBusyFormatId(null);
    }
  }

  return (
    <>
      <Button
        color="inherit"
        size="small"
        startIcon={<FileDownloadIcon />}
        endIcon={<ArrowDropDownIcon />}
        disabled={busyFormatId !== null}
        aria-haspopup="menu"
        aria-expanded={anchor ? 'true' : undefined}
        onClick={function openMenu(event) { setAnchor(event.currentTarget); }}
      >
        {busyFormatId ? 'Preparing…' : 'Export'}
      </Button>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={function closeMenu() { setAnchor(null); }}>
        {FORMATS.map(function renderFormat(format) {
          return (
            <MenuItem key={format.id} onClick={function pick() { handleFormatClick(format); }}>
              {format.label}
            </MenuItem>
          );
        })}
      </Menu>
      {/* The error floats at the bottom of the screen. It is moved to the end of the page (Portal)
          because this menu sits inside the job's success banner, and an alert nested inside
          another alert would be announced by screen readers twice. */}
      <Portal>
        <Snackbar
          open={errorMessage !== null}
          autoHideDuration={8000}
          onClose={function dismiss() { setErrorMessage(null); }}
        >
          <Alert severity="error" onClose={function dismissAlert() { setErrorMessage(null); }}>
            {errorMessage}
          </Alert>
        </Snackbar>
      </Portal>
    </>
  );
}
