// One clickable row in the Video Chooser list.
// Primary action opens the preview; secondary action links to the metadata page.
import { Button, ListItem, ListItemButton, ListItemIcon, ListItemText } from '@mui/material';
import MovieIcon from '@mui/icons-material/Movie';
import { Link } from 'react-router-dom';

/**
 * Renders a single video entry with a preview click and a Metadata link.
 *
 * @param {{ filename: string, onClick: (filename: string) => void }} props
 */
export function VideoListItem({ filename, onClick }) {
  function handleClick() {
    onClick(filename);
  }

  return (
    <ListItem
      secondaryAction={
        <Button
          component={Link}
          to={`/metadata/${encodeURIComponent(filename)}`}
          size="small"
        >
          Metadata
        </Button>
      }
      disablePadding
    >
      <ListItemButton onClick={handleClick} divider>
        <ListItemIcon>
          <MovieIcon color="primary" />
        </ListItemIcon>
        <ListItemText primary={filename} />
      </ListItemButton>
    </ListItem>
  );
}
