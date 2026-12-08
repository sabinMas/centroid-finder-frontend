// The Help page (route /help): a guide to using the tool, written for someone who has never seen it.
// It is plain text on purpose, so it is easy to keep in step with the app. A short "On this page"
// list at the top jumps to each section.
//
// WHERE THIS FITS: the settings it mentions are on src/pages/SettingsPage.jsx; the tabs it
// describes are in src/components/nav/AppNav.jsx; the modes are the ones on the landing page
// (src/pages/LandingPage.jsx) and in the mode gallery. If a feature changes, update the matching
// section here. The mode sections only show when the `modes` flag is on, like the modes themselves.
import { Box, Container, Link, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { isEnabled } from '../lib/featureFlags.js';

/**
 * Each section of the guide: an `id` for the jump links, a heading and one or more paragraphs.
 * `modesOnly` sections are hidden when the `modes` flag is off.
 */
const SECTIONS = [
  {
    id: 'what',
    heading: 'What this tool does',
    paragraphs: [
      'Centroid Finder follows something through a video and tells you where it is in every frame. ' +
        'You choose a video, pick what to follow, and get the positions back as a spreadsheet (CSV or JSON). ' +
        'The original mode follows a color; the other modes follow anything that moves, a box you draw, ' +
        'faces, everyday objects, animals or cars.',
    ],
  },
  {
    id: 'video',
    heading: 'Choosing a video',
    paragraphs: [
      'On the Videos tab, pick a video from the list, or upload your own with the Upload video ' +
        'button (on a phone you can also record one). Uploaded videos are stored on the computer that ' +
        'runs the server and are not sent anywhere else. mp4, mov, avi, mkv and webm files work.',
      'On the free demo site the server\'s storage is temporary: uploaded videos and finished jobs disappear ' +
        'when it restarts, so download what you want to keep.',
    ],
  },
  {
    id: 'modes',
    heading: 'Picking a mode',
    modesOnly: true,
    paragraphs: [
      'The preview page shows a card for each mode. Choose one and its settings appear under it.',
      'Color follows the largest patch of the color you pick. Motion finds and follows everything that ' +
        'moves, with no setup; it works best when the camera is still. Click to track follows one thing: ' +
        'draw a box around it on the first frame. Faces counts and follows faces; it never recognizes or ' +
        'names anyone.',
      'Objects detects everyday things such as people, bottles and chairs, and you can limit it to the ' +
        'classes you care about. Animals does the same for birds, cats, dogs, horses and other animals. ' +
        'Cars follows vehicles and can count how many cross a line you draw. For these three, the ' +
        'confidence setting is how sure the detector must be: lower finds more but makes more mistakes.',
    ],
  },
  {
    id: 'color',
    heading: 'Picking the color',
    paragraphs: [
      'In Color mode the preview shows the first frame twice: the original on the left, and a black-and-white copy ' +
        'on the right where white means "close enough to your color". Click the object in the original ' +
        'frame to use its color, or type a hex color such as 4F080B. A red dot on the black-and-white ' +
        'copy marks the centroid the tool found, which is the center of the largest white patch.',
    ],
  },
  {
    id: 'threshold',
    heading: 'The threshold',
    paragraphs: [
      'The threshold is how different a pixel\'s color may be from your color and still count. It runs ' +
        'from 0 (exact match only) to 441 (everything matches). A good starting value is around 60. ' +
        'If the object is only partly white, raise it. If the background turns white too, lower it. ' +
        'Move the slider and watch the black-and-white copy update.',
    ],
  },
  {
    id: 'results',
    heading: 'Processing and the results file',
    paragraphs: [
      'When the preview looks right, press Process Video. The server then goes through the whole video, ' +
        'which can take a while, and this page shows the progress. A Color job gives you a CSV with one row ' +
        'per sampled frame, "timestamp,x,y": the time in seconds, then the position in pixels. A row of ' +
        '"-1,-1" means the color was not found at that moment.',
      'The other modes give you a richer result: a table with one row per detection (time, track number, ' +
        'label, confidence, position and box), a summary of the tracks and counts, and a copy of the video ' +
        'with a box and a label drawn on everything that was followed. The results player shows them together.',
    ],
  },
  {
    id: 'export',
    heading: 'Exporting',
    paragraphs: [
      'A finished job always offers the CSV download. The export menu next to it can also give you the ' +
        'same data as JSON or TSV, and a PNG picture of the path drawn over the first frame.',
    ],
  },
  {
    id: 'tabs',
    heading: 'The tabs',
    paragraphs: [
      'Videos is where you choose a video and start a job. Metadata shows details about a video, such as ' +
        'its length, size and where it was filmed if the file says so. Jobs lists the jobs you started from ' +
        'this browser and their results. Help (this page) and Settings are on the right of the bar. The ' +
        'name at the left of the bar takes you back to the start page.',
    ],
  },
  {
    id: 'privacy',
    heading: 'Accounts and privacy',
    paragraphs: [
      'There is no sign-in. The first time you visit, the site gives your browser an anonymous cookie, and ' +
        'your jobs and uploads belong to it. Clear your cookies or use another browser and you will not see ' +
        'them. The Recent Jobs list on the Videos tab and your settings are kept in this browser only.',
    ],
  },
  {
    id: 'trouble',
    heading: 'If something goes wrong',
    paragraphs: [
      'The video list says it could not load: the server is not reachable, so check that it is running and press Retry. ' +
        'A job ends in an error: the message says why, and the most common cause is an unusual video file; ' +
        'try another one. The preview finds nothing in Color mode: raise the threshold, or click the object ' +
        'again to pick its color. Faces, Objects, Animals and Cars need their model files on the server; if ' +
        'a job reports a missing model, the server has not downloaded them yet.',
    ],
  },
];

/**
 * The Help page.
 *
 * @returns {JSX.Element}
 */
export function HelpPage() {
  const sections = SECTIONS.filter(function isShown(section) {
    return !section.modesOnly || isEnabled('modes');
  });

  return (
    <Container maxWidth="md" sx={{ py: 4 }}>
      {/* The text column is capped at about 68 characters: lines much longer than that are hard to read. */}
      <Box sx={{ maxWidth: '68ch' }}>
        <Typography variant="h4" component="h1" gutterBottom>
          Help
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 3 }}>
          A guide to tracking things in a video. You can change where the color preview starts
          on the <Link component={RouterLink} to="/settings">settings page</Link>.
        </Typography>

        <Box component="nav" aria-label="On this page" sx={{ mb: 4 }}>
          <Typography variant="overline" color="text.secondary">
            On this page
          </Typography>
          <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            {sections.map(function renderJump(section) {
              return (
                <li key={section.id}>
                  <Link href={`#${section.id}`} underline="hover" variant="body2">
                    {section.heading}
                  </Link>
                </li>
              );
            })}
          </Box>
        </Box>

        {sections.map(function renderSection(section) {
          return (
            // scrollMarginTop keeps the heading clear of the sticky top bar when a jump link scrolls to it.
            <Box component="section" id={section.id} key={section.id} sx={{ mb: 4, scrollMarginTop: 80 }}>
              <Typography variant="h6" component="h2" gutterBottom>
                {section.heading}
              </Typography>
              {section.paragraphs.map(function renderParagraph(paragraph) {
                return (
                  <Typography key={paragraph} sx={{ mb: 1.5 }}>
                    {paragraph}
                  </Typography>
                );
              })}
            </Box>
          );
        })}
      </Box>
    </Container>
  );
}
