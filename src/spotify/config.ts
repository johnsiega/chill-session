// Public by design: PKCE apps ship their Client ID in the page. There is no client secret anywhere.
export const CLIENT_ID = 'ce356cbb813148c284340a3a0727836b';
export const REDIRECT_URI = `${location.origin}${import.meta.env.BASE_URL}callback`;
