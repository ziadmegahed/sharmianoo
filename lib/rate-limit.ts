const WINDOW_MS = 10 * 60 * 1000
const MAX_HITS = 5
const hits = new Map<string, number[]>()

export function allowRequest(key: string, maxHits = MAX_HITS) {
  const now = Date.now()
  const recent = (hits.get(key) ?? []).filter((timestamp) => now - timestamp < WINDOW_MS)
  if (recent.length >= maxHits) {
    hits.set(key, recent)
    return false
  }
  recent.push(now)
  hits.set(key, recent)
  if (hits.size > 4000) {
    for (const [storedKey, timestamps] of hits) {
      if (timestamps.every((timestamp) => now - timestamp >= WINDOW_MS)) hits.delete(storedKey)
    }
  }
  return true
}
