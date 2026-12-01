import type { TabItem } from './model';
import { parseDuration } from './time';

/**
 * Search syntax (all parts are ANDed, prefix any part with "-" to negate):
 *   jira board        free text, matched against title, URL and group name
 *   domain:github     domain contains "github"
 *   group:work        tab group name contains "work" (group:none = ungrouped)
 *   window:2          tabs in window #2
 *   is:dup | is:stale | is:aging | is:fresh | is:pinned | is:audible | is:discarded | is:grouped
 *   idle:>7d          not used for more than 7 days (also idle:<1h)
 *   age:>30d          opened more than 30 days ago (only tabs opened after install)
 */
export interface Clause {
  negate: boolean;
  key: 'text' | 'domain' | 'group' | 'window' | 'is' | 'idle' | 'age';
  value: string;
}

const KEYS = new Set(['domain', 'group', 'window', 'is', 'idle', 'age']);

export function parseQuery(q: string): Clause[] {
  const tokens = q.match(/-?(?:\w+:)?"[^"]*"|\S+/g) ?? [];
  const clauses: Clause[] = [];
  for (let tok of tokens) {
    let negate = false;
    if (tok.startsWith('-') && tok.length > 1) {
      negate = true;
      tok = tok.slice(1);
    }
    const m = /^(\w+):(.*)$/.exec(tok);
    if (m && KEYS.has(m[1]!.toLowerCase()) && m[2]) {
      clauses.push({ negate, key: m[1]!.toLowerCase() as Clause['key'], value: unquote(m[2]!).toLowerCase() });
    } else {
      clauses.push({ negate, key: 'text', value: unquote(tok).toLowerCase() });
    }
  }
  return clauses.filter((c) => c.value);
}

function unquote(s: string) {
  return s.replace(/^"(.*)"$/, '$1');
}

function compareDuration(actual: number | undefined, expr: string): boolean {
  const m = /^([<>])?(.+)$/.exec(expr);
  if (!m) return false;
  const ms = parseDuration(m[2]!);
  if (ms === null || actual === undefined) return false;
  return m[1] === '<' ? actual < ms : actual > ms;
}

function test(item: TabItem, c: Clause): boolean {
  switch (c.key) {
    case 'text':
      return (
        item.title.toLowerCase().includes(c.value) ||
        item.url.toLowerCase().includes(c.value) ||
        (item.groupTitle?.toLowerCase().includes(c.value) ?? false)
      );
    case 'domain':
      return item.domain.toLowerCase().includes(c.value);
    case 'group':
      if (c.value === 'none') return item.groupId === -1;
      return item.groupTitle?.toLowerCase().includes(c.value) ?? false;
    case 'window':
      return String(item.windowNumber) === c.value;
    case 'idle':
      return compareDuration(item.idleMs, c.value);
    case 'age':
      return compareDuration(item.ageMs, c.value);
    case 'is':
      switch (c.value) {
        case 'dup':
        case 'duplicate':
          return item.isDup;
        case 'stale':
        case 'aging':
        case 'fresh':
          return item.freshness === c.value;
        case 'pinned':
          return item.pinned;
        case 'audible':
          return item.audible;
        case 'discarded':
        case 'sleeping':
          return item.discarded;
        case 'grouped':
          return item.groupId !== -1;
        default:
          return false;
      }
  }
}

export function matches(item: TabItem, clauses: Clause[]): boolean {
  return clauses.every((c) => test(item, c) !== c.negate);
}
