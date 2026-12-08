// Top navigation bar. On a wide screen: three tabs for the tools (Videos, Metadata, Jobs) on
// the left and Help and Settings on the right. On a phone-sized screen (narrower than
// the `md` breakpoint, 900 px) those collapse into a menu button that opens a drawer with the
// same destinations, so nothing is squeezed or wraps onto a second line.
//
// The current tab is highlighted from the URL, so the bar needs no state of its own, apart from
// whether the phone menu is open. There is no sign-in: jobs belong to the browser (a cookie).
//
// WHERE THIS FITS: src/App.jsx renders this above every page, outside the error boundary. The
// look (solid sticky bar, the 44 px touch targets on phones) comes from src/theme.js. The
// "Centroid Finder" name links to the landing page at "/".
import { useState } from 'react';
import {
  AppBar,
  Box,
  Button,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemText,
  Tab,
  Tabs,
  Toolbar,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import MenuIcon from '@mui/icons-material/Menu';
import { Link, useLocation } from 'react-router-dom';

/** Tabs for the tools. `match` says which URLs keep the tab highlighted. */
const TOOL_TABS = [
  { label: 'Videos', to: '/videos', match: /^\/(videos|preview)(\/|$)/ },
  { label: 'Metadata', to: '/metadata', match: /^\/metadata(\/|$)/ },
  { label: 'Jobs', to: '/jobs', match: /^\/jobs(\/|$)/ },
];

/** Links on the right-hand side of the bar. */
const UTILITY_LINKS = [
  { label: 'Help', to: '/help' },
  { label: 'Settings', to: '/settings' },
];

/** Shown on wide screens only (md and up); phones get the menu button instead. */
const WIDE_ONLY = { xs: 'none', md: 'flex' };

/**
 * Finds which tool tab matches the current URL.
 *
 * @param {string} pathname - the current location's pathname
 * @returns {string | false} the tab's `to` value, or false (no tab highlighted) on Help and Settings
 */
function getActiveTab(pathname) {
  const active = TOOL_TABS.find(function matchesPath(tab) {
    return tab.match.test(pathname);
  });
  return active ? active.to : false;
}

/**
 * The app's navigation bar, shown above every page.
 *
 * @returns {JSX.Element}
 */
export function AppNav() {
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <AppBar
      position="sticky"
      color="inherit"
      elevation={0}
      sx={{ borderBottom: 1, borderColor: 'divider', zIndex: (theme) => theme.zIndex.appBar }}
    >
      <Toolbar sx={{ gap: 2 }}>
        <Typography
          variant="h6"
          component={Link}
          to="/"
          color="primary"
          aria-label="Centroid Finder home"
          sx={{ flexGrow: { xs: 1, md: 0 }, textDecoration: 'none' }}
        >
          Centroid Finder
        </Typography>

        {/* Wide screens: the tabs and the links, as before. */}
        <Tabs value={getActiveTab(pathname)} aria-label="Tools" sx={{ display: WIDE_ONLY, flexGrow: 1 }}>
          {TOOL_TABS.map(function renderTab(tab) {
            return <Tab key={tab.to} label={tab.label} value={tab.to} component={Link} to={tab.to} />;
          })}
        </Tabs>
        <Box component="nav" aria-label="Help and settings" sx={{ display: WIDE_ONLY, alignItems: 'center', gap: 0.5 }}>
          {UTILITY_LINKS.map(function renderLink(link) {
            return (
              <Button
                key={link.to}
                component={Link}
                to={link.to}
                color="inherit"
                aria-current={pathname === link.to ? 'page' : undefined}
                sx={{ fontWeight: pathname === link.to ? 700 : 500 }}
              >
                {link.label}
              </Button>
            );
          })}
        </Box>

        {/* Phones: one menu button. It is hidden from md up, so there is only ever one way in. */}
        <IconButton
          color="inherit"
          edge="end"
          aria-label="Open menu"
          aria-haspopup="dialog"
          sx={{ display: { xs: 'inline-flex', md: 'none' } }}
          onClick={function openMenu() { setMenuOpen(true); }}
        >
          <MenuIcon />
        </IconButton>
      </Toolbar>

      {/* The phone menu. Closed, MUI renders nothing for it. */}
      <Drawer anchor="right" open={menuOpen} onClose={closeMenu} PaperProps={{ sx: { width: 'min(320px, 86vw)' } }}>
        <Box component="nav" aria-label="Menu" sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 2, pt: 1 }}>
            <Typography variant="h6" component="span" color="primary">
              Centroid Finder
            </Typography>
            <IconButton aria-label="Close menu" edge="end" onClick={closeMenu}>
              <CloseIcon />
            </IconButton>
          </Box>
          <List sx={{ px: 1 }}>
            {TOOL_TABS.map(function renderToolItem(tab) {
              return (
                <ListItemButton
                  key={tab.to}
                  component={Link}
                  to={tab.to}
                  selected={getActiveTab(pathname) === tab.to}
                  onClick={closeMenu}
                >
                  <ListItemText primary={tab.label} />
                </ListItemButton>
              );
            })}
          </List>
          <Divider />
          <List sx={{ px: 1 }}>
            {UTILITY_LINKS.map(function renderLinkItem(link) {
              return (
                <ListItemButton
                  key={link.to}
                  component={Link}
                  to={link.to}
                  selected={pathname === link.to}
                  onClick={closeMenu}
                >
                  <ListItemText primary={link.label} />
                </ListItemButton>
              );
            })}
          </List>
        </Box>
      </Drawer>
    </AppBar>
  );
}
