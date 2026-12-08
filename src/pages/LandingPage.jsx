// Route: /
// The landing page: says what Centroid Finder does, shows the tracking modes this build offers,
// and sends the visitor to the Video Chooser. It makes no network request, so it renders at once
// even when the backend is down (the Video Chooser is where backend errors are shown).
//
// WHERE THIS FITS: src/App.jsx mounts it at "/", and the "Centroid Finder" name in the nav bar
// links here. Its "Choose a video" buttons go to /videos (src/pages/VideoChooser.jsx). Colors come
// from the theme (src/theme.js), so light and dark mode both work. The extra modes only show when
// the `modes` feature flag is on, the same flag that gates the mode gallery on the preview page.
import { Box, Button, Card, Container, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import CategoryIcon from '@mui/icons-material/Category';
import ColorLensIcon from '@mui/icons-material/ColorLens';
import DirectionsCarIcon from '@mui/icons-material/DirectionsCar';
import DirectionsRunIcon from '@mui/icons-material/DirectionsRun';
import FaceIcon from '@mui/icons-material/Face';
import PetsIcon from '@mui/icons-material/Pets';
import TouchAppIcon from '@mui/icons-material/TouchApp';
import { Link } from 'react-router-dom';
import { isEnabled } from '../lib/featureFlags.js';

/** The color mode: always available, it is the original tool. */
const COLOR_MODE = {
  id: 'color',
  name: 'Color',
  Icon: ColorLensIcon,
  text: 'Follow the largest patch of a color you pick, such as a salamander against leaves.',
};

/** The other modes, shown only when the `modes` flag is on. */
const EXTRA_MODES = [
  { id: 'motion', name: 'Motion', Icon: DirectionsRunIcon, text: 'Find and follow everything that moves, with no setup.' },
  { id: 'click', name: 'Click to track', Icon: TouchAppIcon, text: 'Draw a box around one thing on the first frame and follow it.' },
  { id: 'faces', name: 'Faces', Icon: FaceIcon, text: 'Count and follow faces anonymously. Nobody is ever identified.' },
  { id: 'objects', name: 'Objects', Icon: CategoryIcon, text: 'Detect everyday objects, from people to bottles, and track each one.' },
  { id: 'animals', name: 'Animals', Icon: PetsIcon, text: 'Track birds, cats, dogs, horses and other animals.' },
  { id: 'cars', name: 'Cars', Icon: DirectionsCarIcon, text: 'Track vehicles and count how many cross a line you draw.' },
];

/** The three steps under "How it works". */
const STEPS = [
  { title: 'Choose a video', text: 'Pick one from the list or upload your own. Nothing needs an account.' },
  { title: 'Pick a mode', text: 'Tune it live in the preview: the color, the box or the settings for the mode.' },
  { title: 'Get the track', text: 'Download positions as CSV or JSON, and watch the result with boxes drawn on the video.' },
];

/**
 * The landing page.
 *
 * @returns {JSX.Element}
 */
export function LandingPage() {
  const modes = isEnabled('modes') ? [COLOR_MODE, ...EXTRA_MODES] : [COLOR_MODE];

  return (
    <Box component="main">
      {/* Hero: one idea, one action. The soft glow behind it is the accent color at low opacity. */}
      <Box
        sx={(theme) => ({
          textAlign: 'center',
          px: 2,
          pt: { xs: 8, md: 12 },
          pb: { xs: 7, md: 10 },
          backgroundImage: `radial-gradient(ellipse 60% 70% at 50% 0%, ${alpha(theme.palette.primary.main, 0.14)}, transparent 70%)`,
        })}
      >
        <Container maxWidth="md">
          <Typography variant="overline" color="primary" sx={{ fontWeight: 600, letterSpacing: '0.08em' }}>
            Video tracking in your browser
          </Typography>
          <Typography variant="h1" component="h1" sx={{ mt: 1, mb: 2 }}>
            Follow anything through a video.
          </Typography>
          <Typography variant="h6" component="p" color="text.secondary" sx={{ fontWeight: 400, maxWidth: 640, mx: 'auto', mb: 4 }}>
            Choose a video, pick what to follow, and get its position in every frame, as a spreadsheet or
            as a video with boxes drawn on it.
          </Typography>
          <Box sx={{ display: 'flex', gap: 1.5, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Button component={Link} to="/videos" variant="contained" size="large" endIcon={<ArrowForwardIcon />}>
              Choose a video
            </Button>
            <Button component={Link} to="/help" variant="outlined" size="large">
              How it works
            </Button>
          </Box>
        </Container>
      </Box>

      {/* The modes this build offers. */}
      <Container maxWidth="lg" sx={{ pb: { xs: 7, md: 10 } }}>
        <Typography variant="h3" component="h2" sx={{ textAlign: 'center', mb: 1 }}>
          {modes.length > 1 ? 'Seven ways to track' : 'Track by color'}
        </Typography>
        <Typography color="text.secondary" sx={{ textAlign: 'center', mb: 5 }}>
          {modes.length > 1 ? 'Pick the one that fits your video.' : 'Pick the color of the thing you want to follow.'}
        </Typography>
        <Box
          component="ul"
          aria-label="Tracking modes"
          sx={{
            listStyle: 'none',
            m: 0,
            p: 0,
            display: 'grid',
            gap: 2,
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' },
          }}
        >
          {modes.map(function renderMode(mode) {
            return (
              <Card
                key={mode.id}
                component="li"
                variant="outlined"
                sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 1 }}
              >
                <Box
                  aria-hidden="true"
                  sx={(theme) => ({
                    width: 40,
                    height: 40,
                    borderRadius: '10px',
                    display: 'grid',
                    placeItems: 'center',
                    color: 'primary.main',
                    backgroundColor: alpha(theme.palette.primary.main, 0.1),
                  })}
                >
                  <mode.Icon fontSize="small" />
                </Box>
                <Typography variant="h6" component="h3">
                  {mode.name}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {mode.text}
                </Typography>
              </Card>
            );
          })}
        </Box>
      </Container>

      {/* How it works: three numbered steps. */}
      <Box sx={{ borderTop: 1, borderBottom: 1, borderColor: 'divider', backgroundColor: 'background.paper', py: { xs: 7, md: 9 } }}>
        <Container maxWidth="lg">
          <Typography variant="h3" component="h2" sx={{ textAlign: 'center', mb: 5 }}>
            How it works
          </Typography>
          <Box
            component="ol"
            sx={{
              listStyle: 'none',
              m: 0,
              p: 0,
              display: 'grid',
              gap: 4,
              gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' },
            }}
          >
            {STEPS.map(function renderStep(step, index) {
              return (
                <Box component="li" key={step.title}>
                  <Typography aria-hidden="true" variant="h2" color="primary" sx={{ mb: 1 }}>
                    {index + 1}
                  </Typography>
                  <Typography variant="h6" component="h3" gutterBottom>
                    {step.title}
                  </Typography>
                  <Typography color="text.secondary">{step.text}</Typography>
                </Box>
              );
            })}
          </Box>
        </Container>
      </Box>

      {/* Closing call to action and a plain statement about privacy. */}
      <Container maxWidth="sm" sx={{ textAlign: 'center', py: { xs: 7, md: 10 } }}>
        <Typography variant="h4" component="h2" gutterBottom>
          Ready when you are.
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 3 }}>
          No sign-in. Your jobs stay with this browser. Faces are counted and followed, never recognized.
        </Typography>
        <Button component={Link} to="/videos" variant="contained" size="large" endIcon={<ArrowForwardIcon />}>
          Choose a video
        </Button>
      </Container>
    </Box>
  );
}
