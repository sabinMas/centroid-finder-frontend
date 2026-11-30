// Shared fetch helper. Every call goes through a relative path (e.g. "/api/videos")
// so the Vite dev server proxy (see vite.config.js) can forward it to the Express
// backend without needing CORS configured on the server.
//
// SIGN-IN: when someone is signed in, this file also adds `Authorization: Bearer <token>`
// to the request. Guests send no header and everything works as before. The token comes
// from src/lib/auth.js; the backend (server/lib/auth.js) checks it. Overview of the whole
// chain: see the header of src/lib/supabase.js.
import { getAccessToken } from '../lib/auth.js';

/**
 * Returns `options` with an `Authorization: Bearer <token>` header added when a token
 * exists. With no token (a guest, or a failed lookup) it returns `options` untouched, so
 * guest requests are exactly what they were before sign-in existed.
 *
 * Headers are merged, not replaced, and no Content-Type is ever set here: for a FormData
 * upload the browser must add that header itself because it contains the multipart boundary.
 *
 * @param {RequestInit | undefined} options - the caller's fetch options
 * @param {() => Promise<string | null>} getToken - resolves to the token, or null for a guest
 * @returns {Promise<RequestInit | undefined>}
 */
async function withAuthHeader(options, getToken) {
  let token = null;
  try {
    token = await getToken();
  } catch {
    // A failing lookup means "guest", never "block the request".
  }
  if (!token) return options;

  const headers = new Headers(options?.headers);
  headers.set('Authorization', `Bearer ${token}`);
  return { ...options, headers };
}

/**
 * Performs a fetch and parses the response as JSON, throwing on a non-2xx status.
 * Adds the sign-in header when the user is signed in (see the file header).
 *
 * @param {string} path - a relative path such as "/api/videos"
 * @param {RequestInit} [options] - standard fetch options
 * @param {{ getToken?: () => Promise<string | null> }} [dependencies] - lets tests replace
 *   the token lookup; real callers leave this out
 * @returns {Promise<any>} the parsed JSON body
 */
export async function fetchJson(path, options, { getToken = getAccessToken } = {}) {
  const res = await fetch(path, await withAuthHeader(options, getToken));
  let body = null;
  try {
    body = await res.json();
  } catch {
    // no JSON body (e.g. a 204) - leave body as null
  }
  if (!res.ok) {
    const message = body?.error || `Request to ${path} failed with status ${res.status}`;
    throw new Error(message);
  }
  return body;
}
