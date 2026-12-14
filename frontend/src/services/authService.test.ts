import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchSessionUser } from './authService';

afterEach(() => vi.unstubAllGlobals());

describe('session restoration', () => {
  it('shares an in-flight session check across StrictMode effect remounts', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ success: true, user: null })));
    vi.stubGlobal('fetch', fetchMock);

    const firstCheck = fetchSessionUser();
    const secondCheck = fetchSessionUser();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    await expect(Promise.all([firstCheck, secondCheck])).resolves.toEqual([null, null]);
  });
});
