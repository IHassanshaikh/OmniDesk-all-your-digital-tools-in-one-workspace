// Best-effort limit to protect the free quota. Counts live in memory, so each server
// instance has its own; a public deployment with real traffic needs a shared store.

const PER_MINUTE = 10;
const PER_DAY = 100;
const hits = new Map<string, number[]>();

export function allowRequest(key: string, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((time) => now - time < 86_400_000);
  const lastMinute = recent.filter((time) => now - time < 60_000).length;
  const allowed = lastMinute < PER_MINUTE && recent.length < PER_DAY;
  if (allowed) recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) hits.delete(hits.keys().next().value!);
  return allowed;
}
