import { fetchJson } from './client.js';

/**
 * Fetches the list of available tracking modes from the backend.
 *
 * Returns an array of mode objects; each has at minimum:
 *   id, name, description, speed, experimental, license, params
 *
 * The route is hidden behind the `modes` feature flag: call this only when
 * `isEnabled('modes')` is true, or catch the resulting 404.
 *
 * @returns {Promise<Array<{id: string, name: string, description: string, speed: string, experimental: boolean, license: string|null, params: Array}>>}
 */
export function getModes() {
  return fetchJson('/api/modes');
}
