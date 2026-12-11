// Preloaded with node --import: every fetch is refused the way OpenRouter refused the spent key.
globalThis.fetch = async () => {
  console.log('FAKE_FETCH');
  return new Response(JSON.stringify({ error: { message: 'Key limit exceeded (total limit)' } }), { status: 403 });
};
