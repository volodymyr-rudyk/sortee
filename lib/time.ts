export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

/** Compact duration: "now", "5m", "3h", "12d", "4mo", "1y". */
export function formatDuration(ms: number): string {
  if (ms < MINUTE) return 'now';
  if (ms < HOUR) return `${Math.floor(ms / MINUTE)}m`;
  if (ms < DAY) return `${Math.floor(ms / HOUR)}h`;
  if (ms < 60 * DAY) return `${Math.floor(ms / DAY)}d`;
  if (ms < 365 * DAY) return `${Math.floor(ms / (30 * DAY))}mo`;
  return `${Math.floor(ms / (365 * DAY))}y`;
}

/** Parses "30m", "6h", "7d", "2w", "3mo" into milliseconds. */
export function parseDuration(s: string): number | null {
  const m = /^(\d+(?:\.\d+)?)(m|h|d|w|mo|y)$/i.exec(s.trim());
  if (!m) return null;
  const n = parseFloat(m[1]!);
  const unit: Record<string, number> = {
    m: MINUTE, h: HOUR, d: DAY, w: 7 * DAY, mo: 30 * DAY, y: 365 * DAY,
  };
  return n * unit[m[2]!.toLowerCase()]!;
}
