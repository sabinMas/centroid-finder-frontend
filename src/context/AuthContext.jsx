// Who is signed in, for the whole app. Wrap the app in <AuthProvider> (done in main.jsx) and
// read the state anywhere with `useAuth()`.
//
// WHERE THIS FITS (full picture in the header of src/lib/supabase.js)
//   src/lib/supabase.js   the Supabase client (null when sign-in is not set up)
//   src/context/AuthContext.jsx  (this file)  keeps "who is signed in" in React state and
//                         wraps the client's sign-in, sign-up and sign-out calls
//   src/pages/SignInPage.jsx     the form, uses useAuth()
//   src/components/nav/AppNav.jsx  shows the email and a Sign out button, uses useAuth()
//   src/api/client.js     separately adds the token to backend requests (it asks
//                         src/lib/auth.js directly, so it needs nothing from this file)
//
// GUEST MODE: when Supabase is not configured, `isConfigured` is false, `user` stays null, and
// signIn/signUp/signOut throw a clear "not set up" error. Nothing else in the app notices.
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase.js';

/** Shown when someone tries to sign in but this copy of the app has no Supabase settings. */
export const NOT_CONFIGURED_MESSAGE =
  'Sign-in is not set up on this copy of the app. Everything else works without an account.';

const AuthContext = createContext(null);

/**
 * Reduces a Supabase session to the small user object the app needs.
 *
 * @param {{ user?: { id: string, email?: string } } | null | undefined} session
 * @returns {{ id: string, email: string } | null} null for a guest
 */
function toUser(session) {
  const user = session?.user;
  return user ? { id: user.id, email: user.email ?? '' } : null;
}

/**
 * Provides the sign-in state and actions to everything below it.
 *
 * The value of `useAuth()` is:
 *   user          { id, email } when signed in, otherwise null (a guest)
 *   loading       true while the saved session is being read after a page load
 *   isConfigured  false when this build has no Supabase settings (sign-in unavailable)
 *   signIn(email, password)  resolves when signed in, throws an Error with a readable message
 *   signUp(email, password)  resolves { needsEmailConfirmation }, throws an Error on failure
 *   signOut()                resolves when signed out
 *
 * @param {{ children: import('react').ReactNode }} props
 * @returns {JSX.Element}
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // Starts true only when there is a session to look for, so a guest-only build never shows
  // a loading state (and no state is set inside an effect for that case).
  const [loading, setLoading] = useState(isSupabaseConfigured);

  useEffect(function watchSession() {
    if (!supabase) return;

    let cancelled = false;

    // Read the session saved in this browser (it is refreshed if it is about to expire).
    supabase.auth.getSession().then(
      function onSession({ data }) {
        if (cancelled) return;
        setUser(toUser(data?.session));
        setLoading(false);
      },
      function onSessionError() {
        if (cancelled) return;
        setLoading(false);
      },
    );

    // Follow later changes: signing in, signing out, a refreshed token, another tab.
    const { data } = supabase.auth.onAuthStateChange(function onAuthChange(_event, session) {
      if (cancelled) return;
      setUser(toUser(session));
    });

    return function stopWatching() {
      cancelled = true;
      data.subscription.unsubscribe();
    };
  }, []);

  const value = useMemo(
    function buildValue() {
      return {
        user,
        loading,
        isConfigured: isSupabaseConfigured,

        async signIn(email, password) {
          if (!supabase) throw new Error(NOT_CONFIGURED_MESSAGE);
          const { error } = await supabase.auth.signInWithPassword({ email, password });
          // Supabase's own wording ("Invalid login credentials") is already readable.
          if (error) throw new Error(error.message);
        },

        async signUp(email, password) {
          if (!supabase) throw new Error(NOT_CONFIGURED_MESSAGE);
          const { data, error } = await supabase.auth.signUp({ email, password });
          if (error) throw new Error(error.message);
          // With email confirmation switched on, Supabase does not return an error for an email
          // that is already registered (that would reveal who has an account). It returns a user
          // with no identities instead, so catch that case here.
          if (data.user && data.user.identities && data.user.identities.length === 0) {
            throw new Error('An account with this email already exists. Try signing in instead.');
          }
          // No session yet means the person must click the link in the confirmation email first.
          return { needsEmailConfirmation: !data.session };
        },

        async signOut() {
          if (!supabase) return;
          const { error } = await supabase.auth.signOut();
          if (error) throw new Error(error.message);
        },
      };
    },
    [user, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/**
 * Reads the sign-in state and actions (see AuthProvider for what is in it).
 *
 * @returns {{
 *   user: { id: string, email: string } | null,
 *   loading: boolean,
 *   isConfigured: boolean,
 *   signIn: (email: string, password: string) => Promise<void>,
 *   signUp: (email: string, password: string) => Promise<{ needsEmailConfirmation: boolean }>,
 *   signOut: () => Promise<void>,
 * }}
 * @throws {Error} when used outside <AuthProvider>
 */
// The hook lives next to its provider on purpose (they share one context object). The rule only
// matters for Vite's hot reload while developing, so it is switched off for this one line.
// oxlint-disable-next-line react/only-export-components
export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>.');
  return value;
}
