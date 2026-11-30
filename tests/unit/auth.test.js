// Unit tests for src/lib/auth.js: finding the signed-in user's access token. The Supabase
// client is replaced with a tiny fake, so no account, network or import.meta.env is needed.
// What matters most is that every failure ends as "null" (guest) and never as a throw,
// because a broken token lookup must not stop someone from using the app.

import { expect } from 'chai';
import { createGetAccessToken, getAccessToken } from '../../src/lib/auth.js';

/**
 * A fake Supabase client whose `auth.getSession()` resolves to `result`
 * (or throws, when `result` is an Error).
 *
 * @param {{ data?: any, error?: any } | Error} result
 */
function fakeClient(result) {
  return {
    auth: {
      getSession: async () => {
        if (result instanceof Error) throw result;
        return result;
      },
    },
  };
}

describe('createGetAccessToken', () => {
  it('returns the access token of the current session', async () => {
    const client = fakeClient({ data: { session: { access_token: 'tok-1' } }, error: null });
    const getToken = createGetAccessToken(async () => client);
    expect(await getToken()).to.equal('tok-1');
  });

  it('returns null when nobody is signed in (no session)', async () => {
    const client = fakeClient({ data: { session: null }, error: null });
    const getToken = createGetAccessToken(async () => client);
    expect(await getToken()).to.equal(null);
  });

  it('returns null when Supabase is not configured (no client)', async () => {
    const getToken = createGetAccessToken(async () => null);
    expect(await getToken()).to.equal(null);
  });

  it('returns null when Supabase reports an error', async () => {
    const client = fakeClient({ data: { session: null }, error: new Error('refresh failed') });
    const getToken = createGetAccessToken(async () => client);
    expect(await getToken()).to.equal(null);
  });

  it('returns null instead of throwing when getSession throws', async () => {
    const client = fakeClient(new Error('storage unavailable'));
    const getToken = createGetAccessToken(async () => client);
    expect(await getToken()).to.equal(null);
  });

  it('returns null instead of throwing when loading the client fails', async () => {
    const getToken = createGetAccessToken(async () => {
      throw new Error('could not load supabase');
    });
    expect(await getToken()).to.equal(null);
  });

  it('asks for the session again on every call, so a sign-out is noticed', async () => {
    let signedIn = true;
    const client = {
      auth: {
        getSession: async () => ({
          data: { session: signedIn ? { access_token: 'tok-2' } : null },
          error: null,
        }),
      },
    };
    const getToken = createGetAccessToken(async () => client);
    expect(await getToken()).to.equal('tok-2');
    signedIn = false;
    expect(await getToken()).to.equal(null);
  });
});

describe('getAccessToken (the real, app-wide version)', () => {
  it('resolves to null with no Supabase settings, as in unit tests and guest-only builds', async () => {
    // Node has no import.meta.env, so src/lib/supabase.js exports a null client.
    expect(await getAccessToken()).to.equal(null);
  });
});
