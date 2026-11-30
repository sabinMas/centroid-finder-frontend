// The Sign in page (route /sign-in): sign in, create an account, or sign out.
//
// WHERE THIS FITS: all the sign-in logic lives in src/context/AuthContext.jsx (`useAuth()`);
// this page is only the form around it. Sign-in is optional: the rest of the app works for
// guests, so this page also explains what an account is for.
import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Alert, Box, Button, CircularProgress, Container, Link, Stack, TextField, Typography } from '@mui/material';
import { useAuth } from '../context/AuthContext.jsx';

/**
 * The sign-in page. It shows one of four things: a spinner while the saved session is read, a
 * "not set up" notice, the signed-in view with a Sign out button, or the sign-in/sign-up form.
 *
 * @returns {JSX.Element}
 */
export function SignInPage() {
  const { user, loading, isConfigured, signIn, signUp, signOut } = useAuth();
  const [isCreatingAccount, setIsCreatingAccount] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const [noticeMessage, setNoticeMessage] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    setIsSubmitting(true);
    setErrorMessage(null);
    setNoticeMessage(null);
    try {
      if (isCreatingAccount) {
        const { needsEmailConfirmation } = await signUp(email, password);
        if (needsEmailConfirmation) {
          setNoticeMessage('Account created. Check your email for a confirmation link, then sign in.');
          setIsCreatingAccount(false);
          setPassword('');
        }
        // Without confirmation Supabase signs the person in, and the page switches to the
        // signed-in view by itself.
      } else {
        await signIn(email, password);
      }
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSignOutClick() {
    setErrorMessage(null);
    try {
      await signOut();
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  function handleModeToggle() {
    setIsCreatingAccount(function flip(current) { return !current; });
    setErrorMessage(null);
    setNoticeMessage(null);
  }

  if (loading) {
    return (
      <Container maxWidth="sm" sx={{ py: 4, textAlign: 'center' }}>
        <CircularProgress aria-label="Checking sign-in" />
      </Container>
    );
  }

  if (!isConfigured) {
    return (
      <Container maxWidth="sm" sx={{ py: 4 }}>
        <Typography variant="h4" component="h1" gutterBottom>
          Sign in
        </Typography>
        <Alert severity="info">
          Sign-in is not set up on this copy of the app. Everything else works without an account.
        </Alert>
      </Container>
    );
  }

  if (user) {
    return (
      <Container maxWidth="sm" sx={{ py: 4 }}>
        <Typography variant="h4" component="h1" gutterBottom>
          Account
        </Typography>
        <Typography sx={{ mb: 2 }}>
          You are signed in as <strong>{user.email}</strong>. Your processed videos are saved to
          your account, and you can see them on the{' '}
          <Link component={RouterLink} to="/jobs">Jobs page</Link>.
        </Typography>
        {errorMessage && <Alert severity="error" sx={{ mb: 2 }}>{errorMessage}</Alert>}
        <Button variant="outlined" onClick={handleSignOutClick}>
          Sign out
        </Button>
      </Container>
    );
  }

  return (
    <Container maxWidth="sm" sx={{ py: 4 }}>
      <Typography variant="h4" component="h1" gutterBottom>
        {isCreatingAccount ? 'Create account' : 'Sign in'}
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        An account is optional. Signing in saves your processed videos so you can find them later.
      </Typography>

      {noticeMessage && <Alert severity="success" sx={{ mb: 2 }}>{noticeMessage}</Alert>}
      {errorMessage && <Alert severity="error" sx={{ mb: 2 }}>{errorMessage}</Alert>}

      <Box component="form" onSubmit={handleSubmit} noValidate={false}>
        <Stack spacing={2}>
          <TextField
            label="Email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={function onEmail(event) { setEmail(event.target.value); }}
            disabled={isSubmitting}
          />
          <TextField
            label="Password"
            type="password"
            autoComplete={isCreatingAccount ? 'new-password' : 'current-password'}
            required
            value={password}
            onChange={function onPassword(event) { setPassword(event.target.value); }}
            disabled={isSubmitting}
          />
          <Button type="submit" variant="contained" disabled={isSubmitting}>
            {isSubmitting
              ? (isCreatingAccount ? 'Creating account…' : 'Signing in…')
              : (isCreatingAccount ? 'Create account' : 'Sign in')}
          </Button>
          <Button onClick={handleModeToggle} disabled={isSubmitting}>
            {isCreatingAccount ? 'I already have an account' : 'Create an account'}
          </Button>
        </Stack>
      </Box>
    </Container>
  );
}
