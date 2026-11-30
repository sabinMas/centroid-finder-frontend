// Drop area and file-picker buttons for uploading or recording a video.
import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Typography,
} from '@mui/material';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import VideocamIcon from '@mui/icons-material/Videocam';
import { uploadVideo } from '../api/videos.js';

// Must match VIDEO_EXTENSIONS on the server (server/lib/validate.js), or a file passes
// the check here and is then rejected with a 400.
const ALLOWED_EXTENSIONS = new Set(['mp4', 'mov', 'avi', 'mkv', 'webm']);

function getExtension(filename) {
  const dot = filename.lastIndexOf('.');
  return dot >= 0 ? filename.slice(dot + 1).toLowerCase() : '';
}

/**
 * Drop area + file-picker + phone-camera record button for uploading a video.
 * Shows progress while uploading and reports server errors inline. Calls
 * `onUploadSuccess` with the server-assigned filename on a successful upload.
 *
 * @param {{ onUploadSuccess: (filename: string) => void }} props
 */
export function VideoUpload({ onUploadSuccess }) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);
  const [isDragOver, setIsDragOver] = useState(false);

  async function handleFile(file) {
    // Ignore a second file while one is uploading (a drop is not blocked by the disabled buttons).
    if (!file || uploading) return;
    const ext = getExtension(file.name);
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      setError(
        ext
          ? `".${ext}" is not a supported video format. Use mp4, mov, avi, mkv or webm.`
          : 'Could not read the file extension. Choose a video file.'
      );
      return;
    }
    setError(null);
    setUploading(true);
    try {
      const { filename } = await uploadVideo(file);
      onUploadSuccess(filename);
    } catch (err) {
      setError(err.message || 'Upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  }

  function handleInputChange(e) {
    handleFile(e.target.files?.[0]);
    // Reset so the same file can be re-selected after an error.
    e.target.value = '';
  }

  function handleDrop(e) {
    e.preventDefault();
    setIsDragOver(false);
    handleFile(e.dataTransfer.files?.[0]);
  }

  return (
    <Box sx={{ mb: 3 }}>
      <Box
        onDrop={handleDrop}
        onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
        onDragLeave={() => setIsDragOver(false)}
        sx={{
          border: 2,
          borderStyle: 'dashed',
          borderColor: isDragOver ? 'primary.main' : 'divider',
          borderRadius: 1,
          p: 3,
          textAlign: 'center',
          bgcolor: isDragOver ? 'action.hover' : 'transparent',
          transition: 'border-color 0.15s, background-color 0.15s',
        }}
      >
        {uploading ? (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1 }}>
            <CircularProgress size={20} aria-label="Uploading" />
            <Typography>Uploading…</Typography>
          </Box>
        ) : (
          <>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Drop a video here, or choose one below
            </Typography>
            <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center', flexWrap: 'wrap' }}>
              <input
                id="upload-file-input"
                type="file"
                accept="video/*"
                style={{ display: 'none' }}
                onChange={handleInputChange}
                disabled={uploading}
              />
              <label htmlFor="upload-file-input">
                <Button
                  component="span"
                  variant="outlined"
                  startIcon={<UploadFileIcon />}
                  disabled={uploading}
                >
                  Upload video
                </Button>
              </label>

              <input
                id="record-camera-input"
                type="file"
                accept="video/*"
                capture="environment"
                style={{ display: 'none' }}
                onChange={handleInputChange}
                disabled={uploading}
              />
              <label htmlFor="record-camera-input">
                <Button
                  component="span"
                  variant="outlined"
                  startIcon={<VideocamIcon />}
                  disabled={uploading}
                >
                  Record
                </Button>
              </label>
            </Box>
          </>
        )}
      </Box>

      {error && (
        <Alert severity="error" sx={{ mt: 1 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
    </Box>
  );
}
