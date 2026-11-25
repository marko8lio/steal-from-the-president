/** 1500 -> "1.5k", 2_000_000 -> "2m", 3_000_000_000 -> "3b", 4e12 -> "4t" */
export function money(n: number): string {
  const sign = n < 0 ? '-' : '';
  const a = Math.abs(n);
  const fmt = (v: number, suffix: string) => sign + (Math.round(v * 10) / 10).toString().replace(/\.0$/, '') + suffix;
  if (a >= 1e12) return fmt(a / 1e12, 't');
  if (a >= 1e9) return fmt(a / 1e9, 'b');
  if (a >= 1e6) return fmt(a / 1e6, 'm');
  if (a >= 1e3) return fmt(a / 1e3, 'k');
  return sign + a;
}

export function clock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
