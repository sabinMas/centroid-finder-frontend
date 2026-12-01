// Route: /metadata and /metadata/:filename
// /metadata lists videos; /metadata/:filename shows that video's metadata fields.
import { useEffect, useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import {
  Alert, Box, Button, CircularProgress, Container,
  List, ListItemButton, ListItemIcon, ListItemText, Paper, Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import MovieIcon from '@mui/icons-material/Movie';
import { getVideos, getVideoMetadata } from '../api/videos.js';
import { MetadataPanel } from '../components/MetadataPanel.jsx';

/**
 * Route handler for `/metadata` and `/metadata/:filename`.
 * With a filename param it renders the detail view; without one it lists all videos.
 *
 * @returns {JSX.Element}
 */
export function MetadataPage() {
  const { filename } = useParams();
  if (filename) {
    return <MetadataDetail filename={filename} />;
  }
  return <VideoList />;
}

/**
 * Lists every uploaded video as a link to its metadata detail page.
 *
 * @returns {JSX.Element}
 */
function VideoList() {
  const [videos, setVideos] = useState(null);
  const [fetchError, setFetchError] = useState(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(function fetchVideos() {
    getVideos()
      .then(function onSuccess(list) { setVideos(list); setFetchError(null); })
      .catch(function onError(err) { setFetchError(err.message || 'Could not load videos.'); });
  }, [retryCount]);

  function handleRetry() {
    setVideos(null);
    setFetchError(null);
    setRetryCount(function inc(c) { return c + 1; });
  }

  return (
    <Container maxWidth="md" sx={{ py: 4 }}>
      <Typography variant="h4" component="h1" gutterBottom>
        Metadata
      </Typography>
      {videos === null && fetchError === null && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }} aria-label="Loading videos">
          <CircularProgress />
        </Box>
      )}
      {fetchError && (
        <Box>
          <Alert severity="error" sx={{ mb: 2 }}>{fetchError}</Alert>
          <Button variant="outlined" onClick={handleRetry}>Retry</Button>
        </Box>
      )}
      {videos !== null && videos.length === 0 && (
        <Alert severity="info">No videos found.</Alert>
      )}
      {videos !== null && videos.length > 0 && (
        <List>
          {videos.map(function renderItem(name) {
            return (
              <ListItemButton
                key={name}
                component={RouterLink}
                to={`/metadata/${encodeURIComponent(name)}`}
                divider
              >
                <ListItemIcon><MovieIcon color="primary" /></ListItemIcon>
                <ListItemText primary={name} />
              </ListItemButton>
            );
          })}
        </List>
      )}
    </Container>
  );
}

/**
 * Fetches and displays all metadata fields for one video.
 *
 * @param {{ filename: string }} props
 * @returns {JSX.Element}
 */
function MetadataDetail({ filename }) {
  const [meta, setMeta] = useState(null);
  const [fetchError, setFetchError] = useState(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(function fetchMeta() {
    getVideoMetadata(filename)
      .then(function onSuccess(data) { setMeta(data); setFetchError(null); })
      .catch(function onError(err) { setFetchError(err.message || 'Could not load metadata.'); });
  }, [filename, retryCount]);

  function handleRetry() {
    setMeta(null);
    setFetchError(null);
    setRetryCount(function inc(c) { return c + 1; });
  }

  return (
    <Container maxWidth="md" sx={{ py: 4 }}>
      <Button
        startIcon={<ArrowBackIcon />}
        component={RouterLink}
        to="/metadata"
        sx={{ mb: 2 }}
      >
        Back to Metadata
      </Button>
      <Typography variant="h4" component="h1" gutterBottom>
        Metadata
      </Typography>
      <Typography variant="subtitle1" color="text.secondary" gutterBottom>
        {filename}
      </Typography>
      {meta === null && fetchError === null && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }} aria-label="Loading metadata">
          <CircularProgress />
        </Box>
      )}
      {fetchError && (
        <Box>
          <Alert severity="error" sx={{ mb: 2 }}>{fetchError}</Alert>
          <Button variant="outlined" onClick={handleRetry}>Retry</Button>
        </Box>
      )}
      {meta !== null && (
        <Paper variant="outlined" sx={{ p: 2 }}>
          <MetadataPanel meta={meta} />
        </Paper>
      )}
    </Container>
  );
}
