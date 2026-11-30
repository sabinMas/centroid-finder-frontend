// Unit tests for fetchJson in src/api/client.js, the one helper every API call
// goes through. These pin down how success, backend errors and empty bodies are
// turned into return values or thrown Errors, which the pages rely on to show
// messages to the user.

import { expect } from 'chai';
import { fetchJson } from '../../src/api/client.js';
import { jsonResponse, stubFetch } from './testDoubles.js';

describe('fetchJson', () => {
  let fetchStub;

  afterEach(() => {
    fetchStub?.restore();
    fetchStub = undefined;
  });

  it('returns the parsed JSON body for a 2xx response', async () => {
    fetchStub = stubFetch(jsonResponse(['a.mp4', 'b.mp4']));
    expect(await fetchJson('/api/videos')).to.deep.equal(['a.mp4', 'b.mp4']);
  });

  it('passes the path and options straight through to fetch', async () => {
    fetchStub = stubFetch(jsonResponse({ ok: true }));
    const options = { method: 'POST' };
    await fetchJson('/some/path', options);
    expect(fetchStub.calls).to.deep.equal([{ url: '/some/path', options }]);
  });

  it("throws with the backend's { error } message on a non-2xx response", async () => {
    fetchStub = stubFetch(jsonResponse({ error: 'Video not found' }, 404));
    await expectRejection(fetchJson('/api/videos'), 'Video not found');
  });

  it('throws a generic message with the path and status when a non-2xx response has no body', async () => {
    fetchStub = stubFetch(new Response(null, { status: 500 }));
    await expectRejection(fetchJson('/api/videos'), 'Request to /api/videos failed with status 500');
  });

  it('throws the generic message when a non-2xx JSON body has no error field', async () => {
    fetchStub = stubFetch(jsonResponse({ message: 'nope' }, 400));
    await expectRejection(fetchJson('/x'), 'Request to /x failed with status 400');
  });

  it('returns null for a 204 No Content response', async () => {
    fetchStub = stubFetch(new Response(null, { status: 204 }));
    expect(await fetchJson('/x')).to.equal(null);
  });

  it('returns null for a 2xx response whose body is not JSON', async () => {
    fetchStub = stubFetch(new Response('<html>ok</html>', { status: 200, headers: { 'Content-Type': 'text/html' } }));
    expect(await fetchJson('/x')).to.equal(null);
  });

  it('lets a network failure from fetch itself reject unchanged', async () => {
    const previousFetch = globalThis.fetch;
    globalThis.fetch = async () => {
      throw new TypeError('Failed to fetch');
    };
    try {
      await expectRejection(fetchJson('/x'), 'Failed to fetch');
    } finally {
      globalThis.fetch = previousFetch;
    }
  });
});

// The sign-in half of fetchJson (F-A1): it adds `Authorization: Bearer <token>` when the
// user is signed in. The token lookup is replaced with a fake through the third argument,
// so none of these tests touch Supabase.
describe('fetchJson sign-in header', () => {
  let fetchStub;

  afterEach(() => {
    fetchStub?.restore();
    fetchStub = undefined;
  });

  /** Returns the Authorization header the stubbed fetch received, or null if there was none. */
  function sentAuthorization() {
    const options = fetchStub.calls[0].options;
    return options?.headers ? new Headers(options.headers).get('Authorization') : null;
  }

  it('adds the Authorization header when a token exists', async () => {
    fetchStub = stubFetch(jsonResponse({ ok: true }));
    await fetchJson('/api/jobs', undefined, { getToken: async () => 'abc123' });
    expect(sentAuthorization()).to.equal('Bearer abc123');
  });

  it('sends no Authorization header for a guest (no token)', async () => {
    fetchStub = stubFetch(jsonResponse({ ok: true }));
    await fetchJson('/api/videos', undefined, { getToken: async () => null });
    expect(sentAuthorization()).to.equal(null);
  });

  it('still sends the request as a guest when the token lookup throws', async () => {
    fetchStub = stubFetch(jsonResponse({ ok: true }));
    const result = await fetchJson('/api/videos', undefined, {
      getToken: async () => {
        throw new Error('session storage is broken');
      },
    });
    expect(result).to.deep.equal({ ok: true });
    expect(fetchStub.calls).to.have.length(1);
    expect(sentAuthorization()).to.equal(null);
  });

  it('keeps the caller headers, method and body when it adds the token', async () => {
    fetchStub = stubFetch(jsonResponse({ ok: true }));
    await fetchJson(
      '/x',
      { method: 'POST', body: 'payload', headers: { 'X-Test': '1' } },
      { getToken: async () => 'tok' },
    );
    const sent = fetchStub.calls[0].options;
    expect(sent.method).to.equal('POST');
    expect(sent.body).to.equal('payload');
    expect(new Headers(sent.headers).get('X-Test')).to.equal('1');
    expect(new Headers(sent.headers).get('Authorization')).to.equal('Bearer tok');
  });

  it('accepts a Headers instance from the caller', async () => {
    fetchStub = stubFetch(jsonResponse({ ok: true }));
    await fetchJson('/x', { headers: new Headers({ 'X-Test': '1' }) }, { getToken: async () => 'tok' });
    expect(new Headers(fetchStub.calls[0].options.headers).get('X-Test')).to.equal('1');
    expect(sentAuthorization()).to.equal('Bearer tok');
  });

  it('does not set a Content-Type, so a FormData upload keeps its multipart boundary', async () => {
    fetchStub = stubFetch(jsonResponse({ filename: 'a.mp4' }, 201));
    const form = new FormData();
    form.append('video', new Blob(['x']), 'a.mp4');
    await fetchJson('/api/videos', { method: 'POST', body: form }, { getToken: async () => 'tok' });
    const sent = fetchStub.calls[0].options;
    expect(sent.body).to.equal(form);
    expect(new Headers(sent.headers).get('Content-Type')).to.equal(null);
  });

  it('does not change the options object it was given', async () => {
    fetchStub = stubFetch(jsonResponse({ ok: true }));
    const options = { method: 'POST' };
    await fetchJson('/x', options, { getToken: async () => 'tok' });
    expect(options).to.deep.equal({ method: 'POST' });
  });

  it('works with no settings at all: the default token lookup resolves to a guest', async () => {
    // No third argument, so the real getAccessToken runs. In Node there is no import.meta.env,
    // so Supabase is "not configured" and the request goes out without a header.
    fetchStub = stubFetch(jsonResponse(['a.mp4']));
    expect(await fetchJson('/api/videos')).to.deep.equal(['a.mp4']);
    expect(sentAuthorization()).to.equal(null);
  });
});

/**
 * Asserts that `promise` rejects with an Error whose message is exactly `message`.
 * chai has no built-in async matcher without the chai-as-promised plugin, and Wave 5
 * forbids new dependencies, so this small helper does the job.
 *
 * @param {Promise<unknown>} promise
 * @param {string} message - the expected Error message
 */
async function expectRejection(promise, message) {
  try {
    await promise;
  } catch (error) {
    expect(error).to.be.instanceOf(Error);
    expect(error.message).to.equal(message);
    return;
  }
  expect.fail(`expected the promise to reject with "${message}", but it resolved`);
}
