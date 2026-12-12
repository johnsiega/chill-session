// A progress bar and a clock in typed characters.
export function bar(position: number, duration: number, width = 10) {
  const done = duration > 0 ? Math.min(width, Math.max(0, Math.round((position / duration) * width))) : 0;
  return '='.repeat(done) + '-'.repeat(width - done);
}

export function clock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
