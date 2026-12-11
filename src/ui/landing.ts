// src/ui/landing.ts
export function mountLanding(el: HTMLElement) {
  el.innerHTML = `<div class="landing"><h1>Chill Session</h1>
    <a href="?room=demo">Peek at John's room</a>
    <button type="button" disabled>Connect Spotify (coming soon)</button></div>`;
}
