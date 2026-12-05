export function createLimiter(limit: number, windowMs: number) {
  const hits = new Map<string, number[]>();

  return function allow(key: string): boolean {
    const now = Date.now();
    const recent = (hits.get(key) ?? []).filter((stamp) => now - stamp < windowMs);
    if (recent.length >= limit) {
      hits.set(key, recent);
      return false;
    }
    recent.push(now);
    hits.set(key, recent);
    if (hits.size > 4000) {
      for (const [id, stamps] of hits) {
        if (stamps.every((stamp) => now - stamp >= windowMs)) hits.delete(id);
      }
    }
    return true;
  };
}
