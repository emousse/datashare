// Analyse des logs structurés de l'API (une ligne JSON par requête, voir PERF.md).
// Usage : node perf/analyze-logs.mjs < api.log
import { createInterface } from 'node:readline'

const byRoute = new Map()

for await (const line of createInterface({ input: process.stdin })) {
  let entry
  try {
    entry = JSON.parse(line)
  } catch {
    continue // ligne non JSON (démarrage, npm…)
  }
  const request = entry.message
  if (request?.message !== 'HTTP request') continue

  const key = `${request.method} ${request.route}`
  const stats = byRoute.get(key) ?? { durations: [], errors: 0, bytesIn: 0, bytesOut: 0 }
  stats.durations.push(request.durationMs)
  if (request.statusCode >= 400) stats.errors++
  stats.bytesIn += request.requestBytes
  stats.bytesOut += request.responseBytes
  byRoute.set(key, stats)
}

const percentile = (sorted, p) =>
  sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)]
const mb = (bytes) => (bytes / 1024 / 1024).toFixed(1)

console.log('| Route | Requêtes | Erreurs | Médiane (ms) | p95 (ms) | Max (ms) | Reçu (Mo) | Envoyé (Mo) |')
console.log('|---|---|---|---|---|---|---|---|')
for (const [route, stats] of [...byRoute].sort((a, b) => b[1].durations.length - a[1].durations.length)) {
  const sorted = [...stats.durations].sort((a, b) => a - b)
  console.log(
    `| \`${route}\` | ${sorted.length} | ${stats.errors} | ${percentile(sorted, 50)} | ${percentile(sorted, 95)} | ${sorted.at(-1)} | ${mb(stats.bytesIn)} | ${mb(stats.bytesOut)} |`,
  )
}
