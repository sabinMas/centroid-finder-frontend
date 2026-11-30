// Catches errors thrown while a page renders, so a bug in one page shows a short
// message instead of a white screen. It sits around the routes, so the navigation bar
// (which is outside it) keeps working.
import { Component } from 'react';
import { Alert, Box, Button, Container, Typography } from '@mui/material';
import { Link } from 'react-router-dom';

/**
 * Error boundary for the routed pages. React only supports error boundaries as class
 * components. When `resetKey` changes (the app passes the URL path) the boundary
 * clears itself, so leaving the broken page by any link or tab shows the next page.
 *
 * @extends {Component<{ resetKey?: string, children: import('react').ReactNode }>}
 */
export class ErrorBoundary extends Component {
  state = { error: null };

  /**
   * Switches to the fallback UI when a child throws while rendering.
   *
   * @param {Error} error
   * @returns {{ error: Error }}
   */
  static getDerivedStateFromError(error) {
    return { error };
  }

  /**
   * Logs the error and component stack to the console so the cause is not lost.
   *
   * @param {Error} error
   * @param {{ componentStack: string }} info
   */
  componentDidCatch(error, info) {
    console.error('A page crashed while rendering:', error, info.componentStack);
  }

  /**
   * Clears the error when the app moves to a different URL.
   *
   * @param {{ resetKey?: string }} previousProps
   */
  componentDidUpdate(previousProps) {
    if (this.state.error && previousProps.resetKey !== this.props.resetKey) {
      this.reset();
    }
  }

  /** Clears the error so the children render again. */
  reset = () => {
    this.setState({ error: null });
  };

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <Container maxWidth="sm" sx={{ py: 4 }}>
        <Alert severity="error" sx={{ mb: 2 }}>
          <Typography variant="subtitle1" component="p">
            Something went wrong on this page.
          </Typography>
          <Typography variant="body2">
            The rest of the app still works. Go back and try again.
          </Typography>
        </Alert>
        <Box>
          <Button variant="contained" component={Link} to="/videos" onClick={this.reset}>
            Back to videos
          </Button>
        </Box>
      </Container>
    );
  }
}
