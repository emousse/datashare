// Test de charge k6 des deux endpoints critiques : envoi (US01) et téléchargement (US02).
// Lancement (API : `npm run start:perf` dans backend/) — voir PERF.md :
//   docker run --rm -i -v "$PWD/perf:/perf" grafana/k6:0.57.0 run \
//     -e BASE_URL=http://host.docker.internal:3000/api /perf/upload-download.js
import http from 'k6/http'
import { check } from 'k6'

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000/api'
const FILE_SIZE_MB = Number(__ENV.FILE_SIZE_MB || 1)

// Contenu envoyé à chaque itération (même taille, jamais lu depuis le disque).
const FILE_CONTENT = 'x'.repeat(FILE_SIZE_MB * 1024 * 1024)

export const options = {
  scenarios: {
    partage: {
      executor: 'constant-vus',
      vus: Number(__ENV.VUS || 10), // 10 utilisateurs simultanés
      duration: __ENV.DURATION || '30s',
    },
  },
  // Objectifs du MVP (budget de performance côté serveur).
  thresholds: {
    http_req_failed: ['rate<0.01'], // moins de 1 % d'erreurs
    'http_req_duration{endpoint:upload}': ['p(95)<1000'], // envoi 1 Mo < 1 s pour 95 %
    'http_req_duration{endpoint:download}': ['p(95)<500'], // téléchargement 1 Mo < 0,5 s
    'http_req_duration{endpoint:info}': ['p(95)<200'], // métadonnées < 0,2 s
  },
}

/** Une seule fois avant le test : un compte de test et son JWT. */
export function setup() {
  const credentials = JSON.stringify({
    email: `k6-${Date.now()}@datashare.test`,
    password: 'motdepasse123',
  })
  const params = { headers: { 'Content-Type': 'application/json' } }
  http.post(`${BASE_URL}/auth/register`, credentials, params)
  const login = http.post(`${BASE_URL}/auth/login`, credentials, params)
  return { jwt: login.json('accessToken') }
}

/** Parcours d'un utilisateur : envoi, consultation du lien, téléchargement. */
export default function ({ jwt }) {
  const upload = http.post(
    `${BASE_URL}/files`,
    { file: http.file(FILE_CONTENT, 'rapport.txt', 'text/plain'), expiresInDays: '1' },
    { headers: { Authorization: `Bearer ${jwt}` }, tags: { endpoint: 'upload' } },
  )
  check(upload, { 'envoi : 201': (r) => r.status === 201 })
  const token = upload.json('token')
  if (!token) return

  // `name` regroupe les URL (le jeton change à chaque fois) en une seule série de mesures.
  const info = http.get(`${BASE_URL}/download/${token}`, {
    tags: { endpoint: 'info', name: 'GET /download/:token' },
  })
  check(info, { 'infos : 200': (r) => r.status === 200 })

  const download = http.post(`${BASE_URL}/download/${token}`, null, {
    tags: { endpoint: 'download', name: 'POST /download/:token' },
  })
  check(download, {
    'téléchargement : 200': (r) => r.status === 200,
    'téléchargement : contenu complet': (r) => r.body.length === FILE_CONTENT.length,
  })
}
