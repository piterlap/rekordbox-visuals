import { emptySession, type Session } from '../diag/report';

export const DEMO = new URLSearchParams(location.search).has('demo');
const KEY = DEMO ? 'dj-test-demo' : 'dj-test';

function load(): Session {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return { ...emptySession(DEMO), ...(JSON.parse(saved) as Session), demo: DEMO };
  } catch { /* unreadable or blocked storage: start fresh */ }
  return emptySession(DEMO);
}

export const session = load();

export function save(): void {
  try { localStorage.setItem(KEY, JSON.stringify(session)); } catch { /* the report still works, only resuming is lost */ }
}

export function reset(): void {
  try { localStorage.removeItem(KEY); } catch { /* nothing to remove */ }
  location.reload();
}
