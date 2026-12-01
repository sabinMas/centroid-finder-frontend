// The Help page (route /help): a short guide to using the tool, written for someone who has
// never seen it. It is plain text on purpose, so it is easy to keep in step with the app.
//
// WHERE THIS FITS: the settings it mentions are on src/pages/SettingsPage.jsx; the tabs it
// describes are in src/components/nav/AppNav.jsx. If a feature changes, update the matching
// section here.
import { Box, Container, Link, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';

/** Each section of the guide: a heading and one or more paragraphs. */
const SECTIONS = [
  {
    heading: 'What this tool does',
    paragraphs: [
      'Centroid Finder follows a colored object through a video. You choose the color of the object, ' +
        'and for every half second of the video the tool finds the pixels close to that color, picks ' +
        'the largest connected patch of them, and records its center (the centroid). The result is a ' +
        'list of positions over time.',
    ],
  },
  {
    heading: 'Choosing a video',
    paragraphs: [
      'On the Track color tab, pick a video from the list, or upload your own with the Upload video ' +
        'button (on a phone you can also record one). Uploaded videos are stored on the computer that ' +
        'runs the server and are not sent anywhere else. mp4, mov, avi, mkv and webm files work.',
    ],
  },
  {
    heading: 'Picking the color',
    paragraphs: [
      'The preview shows the first frame twice: the original on the left, and a black-and-white copy ' +
        'on the right where white means "close enough to your color". Click the object in the original ' +
        'frame to use its color, or type a hex color such as 4F080B. A red dot on the black-and-white ' +
        'copy marks the centroid the tool found.',
    ],
  },
  {
    heading: 'The threshold',
    paragraphs: [
      'The threshold is how different a pixel\'s color may be from your color and still count. It runs ' +
        'from 0 (exact match only) to 441 (everything matches). A good starting value is around 60. ' +
        'If the object is only partly white, raise it. If the background turns white too, lower it. ' +
        'Move the slider and watch the black-and-white copy update.',
    ],
  },
  {
    heading: 'Processing and the results file',
    paragraphs: [
      'When the preview looks right, press Process Video. The server then goes ' +
        'through the whole video, which can take a while, and this page shows the progress. When it is ' +
        'done you can download a CSV file. Each row is "timestamp,x,y": the time in seconds, then the ' +
        'position in pixels. A row of "-1,-1" means the color was not found at that moment.',
    ],
  },
  {
    heading: 'Exporting',
    paragraphs: [
      'A finished job always offers the CSV download. The export menu next to it can also give you the ' +
        'same data as JSON or TSV, and a PNG picture of the path drawn over the first frame.',
    ],
  },
  {
    heading: 'The tabs',
    paragraphs: [
      'Track color is the original tool described above. Metadata shows details about a video, such as ' +
        'its length, size and where it was filmed if the file says so. Jobs lists your past jobs. Help ' +
        'and Settings are on the right of the bar, next to Sign in.',
    ],
  },
  {
    heading: 'Guest or signed in',
    paragraphs: [
      'You do not need an account. As a guest, everything works, and the jobs you start are remembered ' +
        'only in this browser (the Recent Jobs list). If you sign in, your jobs are also saved to your ' +
        'account, so you can find them on the Jobs tab from any browser.',
    ],
  },
];

/**
 * The Help page.
 *
 * @returns {JSX.Element}
 */
export function HelpPage() {
  return (
    <Container maxWidth="md" sx={{ py: 4 }}>
      {/* The text column is capped at about 68 characters: lines much longer than that are hard to read. */}
      <Box sx={{ maxWidth: '68ch' }}>
        <Typography variant="h4" component="h1" gutterBottom>
          Help
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 3 }}>
          A short guide to tracking a colored object in a video. You can change where the preview starts
          on the <Link component={RouterLink} to="/settings">settings page</Link>.
        </Typography>

        {SECTIONS.map(function renderSection(section) {
          return (
            <Box component="section" key={section.heading} sx={{ mb: 3 }}>
              <Typography variant="h6" component="h2" gutterBottom>
                {section.heading}
              </Typography>
              {section.paragraphs.map(function renderParagraph(paragraph) {
                return (
                  <Typography key={paragraph} sx={{ mb: 1 }}>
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
