// shortcut: throwaway DEV-only probe for the Phase 0 checks; Phase 4 deletes it and builds the real sign-in under test.
import { CLIENT_ID, REDIRECT_URI } from '../spotify/config';
import { createVerifier, challengeFor, authorizeUrl, exchangeCode } from '../spotify/auth';
import snapshot from '../demo/snapshot.json';

const FALLBACK_TRACK = '1Z2FvDFZSDQ23s4BDqpWqZ'; // Sing About Me, I'm Dying Of Thirst

export async function runChecks(app: HTMLElement) {
  app.innerHTML = '<h1>Phase 0 checks</h1><p><button id="signin" type="button">Sign in with Spotify (genres check)</button></p><pre id="out"></pre>';
  const out = app.querySelector('#out')!;
  const log = (s: string) => { out.textContent += s + '\n'; };

  app.querySelector('#signin')!.addEventListener('click', async () => {
    const verifier = createVerifier();
    const state = createVerifier();
    sessionStorage.setItem('pkce', JSON.stringify({ verifier, state }));
    location.assign(authorizeUrl({ clientId: CLIENT_ID, redirectUri: REDIRECT_URI, challenge: await challengeFor(verifier), state }));
  });

  await canvasCheck(log);
  const trackId = location.pathname.endsWith('/callback') ? await genresCheck(log) : null;
  await reccoCheck(log, trackId ?? FALLBACK_TRACK);
}

async function canvasCheck(log: (s: string) => void) {
  const src = snapshot.albums[0].imageUrl;
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = src;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    c.getContext('2d')!.drawImage(img, 0, 0);
    const url = c.toDataURL('image/png');
    log(`CANVAS: ok (${img.naturalWidth}x${img.naturalHeight}, exported ${url.length} chars) from ${new URL(src).host}`);
  } catch (e) {
    log(`CANVAS: FAILED ${String(e)}`);
  }
}

async function reccoCheck(log: (s: string) => void, trackId: string) {
  try {
    const res = await fetch(`https://api.reccobeats.com/v1/audio-features?ids=${trackId}`);
    const f = (await res.json()).content?.[0];
    log(f ? `RECCOBEATS: ok (track ${trackId}: tempo ${f.tempo}, energy ${f.energy})` : `RECCOBEATS: status ${res.status}, no features for ${trackId}`);
  } catch (e) {
    log(`RECCOBEATS: FAILED ${String(e)}`);
  }
}

async function genresCheck(log: (s: string) => void): Promise<string | null> {
  const q = new URLSearchParams(location.search);
  history.replaceState(null, '', location.pathname); // drop the code from the address bar
  const saved = JSON.parse(sessionStorage.getItem('pkce') ?? 'null');
  sessionStorage.removeItem('pkce');
  if (q.get('error')) { log(`GENRES: sign-in refused (${q.get('error')})`); return null; }
  if (!saved || q.get('state') !== saved.state) { log('GENRES: state mismatch, sign in again'); return null; }
  try {
    const token = await exchangeCode({ clientId: CLIENT_ID, redirectUri: REDIRECT_URI, code: q.get('code')!, verifier: saved.verifier });
    const get = async (path: string) => {
      const res = await fetch(`https://api.spotify.com/v1${path}`, { headers: { Authorization: `Bearer ${token.access_token}` } });
      if (!res.ok) throw new Error(`${path} → ${res.status} ${await res.text()}`);
      return res.json();
    };
    const artists = await get('/me/top/artists?limit=5&time_range=medium_term');
    log(`GENRES: artist fields returned: ${Object.keys(artists.items[0] ?? {}).join(', ')}`);
    for (const a of artists.items) log(`  ${a.name}: ${'genres' in a ? JSON.stringify(a.genres) : '(no genres field)'}`);
    const tracks = await get('/me/top/tracks?limit=1&time_range=medium_term');
    return tracks.items[0]?.id ?? null;
  } catch (e) {
    log(`GENRES: FAILED ${String(e)}`);
    return null;
  }
}
