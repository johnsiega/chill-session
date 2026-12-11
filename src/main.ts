const app = document.querySelector<HTMLElement>('#app')!;

if (import.meta.env.DEV && /\/(checks|callback)$/.test(location.pathname)) {
  import('./dev/checks').then((m) => m.runChecks(app));
} else {
  app.innerHTML = '<h1>Chill Session</h1>';
}
