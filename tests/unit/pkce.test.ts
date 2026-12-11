import { describe, it, expect, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { createVerifier, challengeFor, authorizeUrl, exchangeCode, refreshTokens } from '../../src/spotify/auth';

const oracle = (v: string) => createHash('sha256').update(v).digest('base64url'); // independent of WebCrypto

describe('createVerifier', () => {
  it('is 43–128 chars of the RFC 7636 unreserved set', () => {
    const v = createVerifier();
    expect(v.length).toBeGreaterThanOrEqual(43);
    expect(v.length).toBeLessThanOrEqual(128);
    expect(v).toMatch(/^[A-Za-z0-9\-._~]+$/);
  });
  it('is random each time', () => {
    expect(createVerifier()).not.toBe(createVerifier());
  });
});

describe('challengeFor', () => {
  it('is base64url SHA-256 of the verifier, without padding', async () => {
    for (const v of ['dBjftJeZ4CVP-mJ0FqrqTTSMzH6V-pbZ9qa4ah9iWo4', 'a'.repeat(128), createVerifier()]) {
      const c = await challengeFor(v);
      expect(c).toBe(oracle(v));
      expect(c).not.toMatch(/[+/=]/);
    }
  });
});

describe('authorizeUrl', () => {
  it('asks Spotify for a PKCE code with exactly our six scopes', () => {
    const u = new URL(authorizeUrl({ clientId: 'cid', redirectUri: 'http://127.0.0.1:5173/callback', challenge: 'ch', state: 'st' }));
    expect(u.origin + u.pathname).toBe('https://accounts.spotify.com/authorize');
    expect(Object.fromEntries(u.searchParams)).toEqual({
      response_type: 'code', client_id: 'cid', redirect_uri: 'http://127.0.0.1:5173/callback',
      code_challenge_method: 'S256', code_challenge: 'ch', state: 'st',
      scope: 'user-top-read user-read-currently-playing streaming user-read-email user-read-private user-modify-playback-state',
    });
  });
});

describe('exchangeCode', () => {
  const args = { clientId: 'cid', redirectUri: 'http://127.0.0.1:5173/callback', code: 'abc', verifier: 'ver' };
  it('posts a form with the verifier and no client secret, and returns the token JSON', async () => {
    const token = { access_token: 't', token_type: 'Bearer', expires_in: 3600, scope: 'user-top-read' };
    const fetchFn = vi.fn(async () => new Response(JSON.stringify(token), { status: 200 }));
    await expect(exchangeCode(args, fetchFn)).resolves.toEqual(token);
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://accounts.spotify.com/api/token');
    expect(init.method).toBe('POST');
    expect(new Headers(init.headers).get('content-type')).toBe('application/x-www-form-urlencoded');
    expect(new Headers(init.headers).has('authorization')).toBe(false);
    expect(Object.fromEntries(new URLSearchParams(String(init.body)))).toEqual({
      grant_type: 'authorization_code', code: 'abc', redirect_uri: 'http://127.0.0.1:5173/callback', client_id: 'cid', code_verifier: 'ver',
    });
  });
  it('throws with the status when Spotify refuses', async () => {
    const fetchFn = vi.fn(async () => new Response('{"error":"invalid_grant"}', { status: 400 }));
    await expect(exchangeCode(args, fetchFn)).rejects.toThrow(/400/);
  });
});

describe('refreshTokens', () => {
  it('posts the refresh token with the client id and no secret', async () => {
    const fetchFn = vi.fn(async () => new Response('{"access_token":"t2","token_type":"Bearer","expires_in":3600,"scope":""}'));
    await refreshTokens({ clientId: 'cid', refreshToken: 'r1' }, fetchFn);
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://accounts.spotify.com/api/token');
    expect(new Headers(init.headers).has('authorization')).toBe(false);
    expect(Object.fromEntries(new URLSearchParams(String(init.body)))).toEqual({ grant_type: 'refresh_token', refresh_token: 'r1', client_id: 'cid' });
  });
  it('reports invalid_grant, so the app can ask for sign-in again', async () => {
    const fetchFn = vi.fn(async () => new Response('{"error":"invalid_grant"}', { status: 400 }));
    await expect(refreshTokens({ clientId: 'cid', refreshToken: 'r1' }, fetchFn)).rejects.toThrow(/invalid_grant/);
  });
});
