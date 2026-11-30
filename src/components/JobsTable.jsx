// OWNED BY onjamm-dev. See TASKS.md "onjamm's tasks" before editing.
// Displays the user's saved jobs in a MUI table. Accepts normalized rows so it can render
// both API jobs (signed-in) and local recent jobs (guest) with no knowledge of the source.
import { Link as RouterLink } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Chip,
  Link,
  Paper,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';

const STATUS_COLORS = { processing: 'warning', done: 'success', error: 'error' };

/**
 * @typedef {{
 *   jobId: string,
 *   filename: string,
 *   colorHex: string | null,
 *   threshold: number,
 *   status: 'processing' | 'done' | 'error' | null,
 *   result: string | null,
 *   createdAt: string,
 * }} JobRow
 */

/**
 * @param {object} props
 * @param {JobRow[]} props.rows
 * @param {boolean}  props.loading
 * @param {string|null} props.error
 * @param {Function} props.onRetry
 */
export function JobsTable({ rows, loading, error, onRetry }) {
  if (loading) {
    return (
      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Video</TableCell>
              <TableCell>Color</TableCell>
              <TableCell>Threshold</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Started</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {[0, 1, 2].map(function renderSkeletonRow(i) {
              return (
                <TableRow key={i}>
                  <TableCell><Skeleton width={160} /></TableCell>
                  <TableCell><Skeleton width={80} /></TableCell>
                  <TableCell><Skeleton width={36} /></TableCell>
                  <TableCell><Skeleton width={76} /></TableCell>
                  <TableCell><Skeleton width={130} /></TableCell>
                  <TableCell align="right"><Skeleton width={80} /></TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
    );
  }

  if (error) {
    return (
      <Box>
        <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>
        <Button variant="outlined" onClick={onRetry}>Retry</Button>
      </Box>
    );
  }

  if (rows.length === 0) {
    return (
      <Typography color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
        No jobs yet. Process a video to see it here.
      </Typography>
    );
  }

  return (
    <TableContainer component={Paper} variant="outlined">
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell>Video</TableCell>
            <TableCell>Color</TableCell>
            <TableCell>Threshold</TableCell>
            <TableCell>Status</TableCell>
            <TableCell>Started</TableCell>
            <TableCell align="right">Actions</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map(function renderRow(row) {
            return <JobRow key={row.jobId} row={row} />;
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

function formatDate(dateString) {
  if (!dateString) return '—';
  const d = new Date(dateString);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString();
}

/**
 * @param {{ row: JobRow }} props
 */
function JobRow({ row }) {
  const previewHref = buildPreviewHref(row);
  const startedLabel = formatDate(row.createdAt);

  return (
    <TableRow>
      <TableCell sx={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {row.filename}
      </TableCell>
      <TableCell>
        {row.colorHex ? (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Box
              sx={{ width: 16, height: 16, borderRadius: '50%', bgcolor: `#${row.colorHex}`, flexShrink: 0 }}
              aria-label={`Color #${row.colorHex}`}
            />
            <Typography variant="caption" sx={{ fontFamily: 'monospace' }}>
              {row.colorHex}
            </Typography>
          </Box>
        ) : '—'}
      </TableCell>
      <TableCell>{row.threshold}</TableCell>
      <TableCell>
        {row.status ? (
          <Chip
            label={row.status}
            color={STATUS_COLORS[row.status] ?? 'default'}
            size="small"
          />
        ) : '—'}
      </TableCell>
      <TableCell sx={{ whiteSpace: 'nowrap' }}>{startedLabel}</TableCell>
      <TableCell align="right">
        <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          {row.result && (
            <Link href={row.result} target="_blank" rel="noreferrer" underline="hover" variant="body2">
              Download CSV
            </Link>
          )}
          {previewHref && (
            <Button component={RouterLink} to={previewHref} size="small" variant="outlined">
              Open
            </Button>
          )}
        </Box>
      </TableCell>
    </TableRow>
  );
}

/**
 * Builds the preview href with color and threshold params, or returns null if the
 * filename is missing.
 *
 * @param {JobRow} row
 * @returns {string | null}
 */
function buildPreviewHref(row) {
  if (!row.filename) return null;
  const params = new URLSearchParams();
  if (row.colorHex) params.set('color', row.colorHex);
  params.set('threshold', String(row.threshold));
  return `/preview/${encodeURIComponent(row.filename)}?${params.toString()}`;
}
