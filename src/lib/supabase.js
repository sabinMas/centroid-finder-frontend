// The Supabase client for the browser: the one place the app connects to Supabase.
//
// HOW SIGN-IN FITS TOGETHER (read this first)
//   1. src/lib/supabase.js  (this file)  creates the client from two public settings.
//   2. src/lib/auth.js                   asks that client for the current access token.
//   3. src/api/client.js                 puts the token in an `Authorization: Bearer ...`
//                                        header on every request to our backend.
//   4. The Express server (backend repo, server/lib/auth.js) checks the token with
//      Supabase and saves the job under that user's id.
//   Later tasks add the sign-in screens: F-A2 (AuthContext, SignInPage, the nav's
//   sign-out button) is built on top of this file's `supabase` export.
//
// GUEST MODE: with no settings the client is `null`. The app still works exactly as it
// did before sign-in existed, and nothing sends an Authorization header.
//
// SETTINGS (put them in a git-ignored `.env.local`, see .env.example):
//   VITE_SUPABASE_URL       your project URL
//   VITE_SUPABASE_ANON_KEY  the anon (public) key. Safe to ship to the browser because
//                           Supabase row level security protects the data.
// NEVER put the service-role key here. It bypasses row level security, belongs only in
// the backend's .env, and anything starting with VITE_ is bundled into public JavaScript.

// Vite replaces `import.meta.env` when it builds the app. Mocha runs these files in plain
// Node, where `import.meta.env` does not exist, hence the `?.`: tests just see "not set".
const supabaseUrl = import.meta.env?.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env?.VITE_SUPABASE_ANON_KEY;

/** True when both settings are present, i.e. sign-in can work in this build. */
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

/**
 * The Supabase client, or `null` when the settings are missing (guest-only mode).
 *
 * The library is loaded with a dynamic import so it is only downloaded when the settings
 * exist: a guest-only build never pays for it, and Node (unit tests) never loads it.
 *
 * @type {import('@supabase/supabase-js').SupabaseClient | null}
 */
export const supabase = isSupabaseConfigured
  ? (await import('@supabase/supabase-js')).createClient(supabaseUrl, supabaseAnonKey)
  : null;
