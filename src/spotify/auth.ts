// Spotify sign-in with PKCE, entirely in the browser: Client ID only, never a client secret.
// streaming, user-read-email and user-read-private are for Spotify's browser player; the last one starts a chosen song on it.
export const SCOPES = ['user-top-read', 'user-read-currently-playing', 'streaming', 'user-read-email', 'user-read-private', 'user-modify-playback-state'] as const;

export type TokenResponse = { access_token: string; token_type: string; expires_in: number; refresh_token?: string; scope: string };

const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export function createVerifier(): string {
  return b64url(crypto.getRandomValues(new Uint8Array(64))); // 86 chars
}

export async function challengeFor(verifier: string): Promise<string> {
  return b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
}

export function authorizeUrl(o: { clientId: string; redirectUri: string; challenge: string; state: string }): string {
  const q = new URLSearchParams({
    response_type: 'code', client_id: o.clientId, redirect_uri: o.redirectUri,
    code_challenge_method: 'S256', code_challenge: o.challenge, state: o.state, scope: SCOPES.join(' '),
  });
  return `https://accounts.spotify.com/authorize?${q}`;
}

export async function exchangeCode(o: { clientId: string; redirectUri: string; code: string; verifier: string }, fetchFn: typeof fetch = fetch): Promise<TokenResponse> {
  const res = await fetchFn('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'authorization_code', code: o.code, redirect_uri: o.redirectUri, client_id: o.clientId, code_verifier: o.verifier }),
  });
  if (!res.ok) throw new Error(`Spotify token exchange failed: ${res.status}`);
  return res.json();
}

export async function refreshTokens(o: { clientId: string; refreshToken: string }, fetchFn: typeof fetch = fetch): Promise<TokenResponse> {
  const res = await fetchFn('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: o.refreshToken, client_id: o.clientId }),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(`Spotify token refresh failed: ${res.status} ${err.error ?? ''}`);
  }
  return res.json();
}
