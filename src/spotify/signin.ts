import { CLIENT_ID, REDIRECT_URI } from './config';
import { authorizeUrl, challengeFor, createVerifier, exchangeCode } from './auth';
import { readCallback, saveTokens } from './session';

const KEY = 'chill-session.pkce';

export async function startSignIn() {
  const verifier = createVerifier(), state = createVerifier();
  sessionStorage.setItem(KEY, JSON.stringify({ verifier, state }));
  location.assign(authorizeUrl({ clientId: CLIENT_ID, redirectUri: REDIRECT_URI, challenge: await challengeFor(verifier), state }));
}

export async function finishSignIn(url: URL) {
  const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as { verifier: string; state: string } | null;
  sessionStorage.removeItem(KEY);
  const code = readCallback(url, saved?.state ?? null);
  saveTokens(await exchangeCode({ clientId: CLIENT_ID, redirectUri: REDIRECT_URI, code, verifier: saved!.verifier }), Date.now());
}
