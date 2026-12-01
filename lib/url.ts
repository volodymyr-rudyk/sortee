const TRACKING_PARAMS = /^(utm_|fbclid$|gclid$|mc_cid$|mc_eid$|ref$|ref_src$|igshid$|si$)/i;

/** Hostname without a leading "www.", or the scheme for non-web URLs (e.g. "chrome"). */
export function domainOf(url: string | undefined): string {
  if (!url) return '';
  try {
    const u = new URL(url);
    if (u.protocol === 'http:' || u.protocol === 'https:') return u.hostname.replace(/^www\./, '');
    return u.protocol.replace(':', '');
  } catch {
    return '';
  }
}

/**
 * Normalizes a URL for duplicate detection: drops the #hash, tracking params,
 * "www.", a trailing slash, and sorts the remaining query params.
 */
export function normalizeUrl(url: string | undefined): string {
  if (!url) return '';
  try {
    const u = new URL(url);
    u.hash = '';
    u.hostname = u.hostname.replace(/^www\./, '');
    const params = [...u.searchParams.entries()]
      .filter(([k]) => !TRACKING_PARAMS.test(k))
      .sort(([a], [b]) => a.localeCompare(b));
    u.search = new URLSearchParams(params).toString();
    if (u.pathname.length > 1 && u.pathname.endsWith('/')) u.pathname = u.pathname.slice(0, -1);
    const out = u.toString();
    // "https://a.com/" and "https://a.com" are the same page.
    return u.pathname === '/' && !u.search ? out.replace(/\/$/, '') : out;
  } catch {
    return url;
  }
}
