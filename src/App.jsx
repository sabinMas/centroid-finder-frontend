// Top-level route table. "/" redirects to the Video Chooser, and each page owns
// its own data loading, so this file only maps URLs to page components. The
// navigation bar sits above every route, outside the error boundary, so it keeps working
// when a page crashes.
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary.jsx';
import { AppNav } from './components/nav/AppNav.jsx';
import { HelpPage } from './pages/HelpPage.jsx';
import { JobsPage } from './pages/JobsPage.jsx';
import { MetadataPage } from './pages/MetadataPage.jsx';
import { SettingsPage } from './pages/SettingsPage.jsx';
import { SignInPage } from './pages/SignInPage.jsx';
import { VideoChooser } from './pages/VideoChooser.jsx';
import { VideoPreview } from './pages/VideoPreview.jsx';

/**
 * Mounts the preview page keyed on the video filename. React Router reuses one component
 * instance when only the URL parameter changes, which would carry the old video's job,
 * thumbnail and results into the new video's page. A new key starts it fresh.
 *
 * @returns {JSX.Element}
 */
function KeyedVideoPreview() {
  const { filename } = useParams();
  return <VideoPreview key={filename} />;
}

/**
 * The route table, wrapped in an error boundary that resets whenever the URL changes.
 *
 * @returns {JSX.Element}
 */
export default function App() {
  const { pathname } = useLocation();

  return (
    <>
      <AppNav />
      <ErrorBoundary resetKey={pathname}>
        <Routes>
          <Route path="/" element={<Navigate to="/videos" replace />} />
          <Route path="/videos" element={<VideoChooser />} />
          <Route path="/preview/:filename" element={<KeyedVideoPreview />} />
          <Route path="/metadata/:filename?" element={<MetadataPage />} />
          <Route path="/jobs" element={<JobsPage />} />
          <Route path="/help" element={<HelpPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/sign-in" element={<SignInPage />} />
        </Routes>
      </ErrorBoundary>
    </>
  );
}
