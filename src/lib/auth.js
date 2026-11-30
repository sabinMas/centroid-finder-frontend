// Finds the signed-in user's access token, or says there is none. This is the logic half
// of sign-in; src/lib/supabase.js is the connection half (see its header for the full
// picture).
//
// WHO USES THIS: src/api/client.js calls `getAccessToken()` before every request and, when
// it returns a token, adds `Authorization: Bearer <token>`. The backend uses that header to
// know which user a job belongs to.
//
// WHY THE CLIENT IS PASSED IN: Mocha (our unit tests) runs in plain Node, where
// `import.meta.env` does not exist, so this file must not import supabase.js at the top.
// `createGetAccessToken` takes a function that returns the client, so tests hand in a fake
// and the real app hands in the lazily-imported one.

/**
 * Builds a `getAccessToken` function around a way of getting the Supabase client.
 *
 * The returned function never throws. Any problem (no client, no session, a failing call)
 * means "treat this request as a guest", because a failed token lookup must not stop
 * someone from using the app.
 *
 * @param {() => Promise<{ auth: { getSession: () => Promise<any> } } | null>} getClient
 *   resolves to a Supabase client, or null when Supabase is not configured
 * @returns {() => Promise<string | null>} resolves to the access token, or null for a guest
 */
export function createGetAccessToken(getClient) {
  return async function getAccessToken() {
    try {
      const client = await getClient();
      if (!client) return null;
      // getSession() reads the stored session and refreshes it if it is about to expire.
      const { data, error } = await client.auth.getSession();
      if (error) return null;
      return data?.session?.access_token ?? null;
    } catch {
      return null;
    }
  };
}

/**
 * The current access token, or null for a guest. This is the real, app-wide version: it
 * loads src/lib/supabase.js the first time it is called (a dynamic import, so unit tests
 * that never call it never touch `import.meta.env`).
 *
 * @returns {Promise<string | null>}
 */
export const getAccessToken = createGetAccessToken(async function loadSupabaseClient() {
  const { supabase } = await import('./supabase.js');
  return supabase;
});
