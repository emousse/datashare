import * as bcrypt from 'bcrypt';
import { config } from 'dotenv';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { Client } from 'pg';
import { DataSource } from 'typeorm';
import { buildDataSourceOptions } from '../src/database/database.config';

/**
 * Données de démonstration (soutenance) : base `datashare_demo` remise à zéro,
 * un compte de démo et des fichiers dans tous les états affichés par « Mes fichiers ».
 * Ne touche ni à la base de développement ni à celle des tests.
 *
 *   npm run demo:seed     # (re)crée les données
 *   npm run start:demo    # API sur ces données (puis le front : npm run dev)
 */
const DEMO_DB = 'datashare_demo';
const UPLOAD_DIR = resolve('uploads/demo');
const DEMO_USER = { email: 'demo@datashare.test', password: 'demo-datashare' };
const DAY = 24 * 60 * 60 * 1000;

interface DemoFile {
  name: string;
  mimeType: string;
  content: Buffer;
  /** Âge du fichier et durée de validité choisie à l'envoi, en jours. */
  uploadedDaysAgo: number;
  validityDays: number;
  password?: string;
}

const FILES: DemoFile[] = [
  {
    name: 'contrat-client-signé.pdf',
    mimeType: 'application/pdf',
    content: minimalPdf(
      'Contrat client - DataShare (fichier de demonstration)',
    ),
    uploadedDaysAgo: 0.2,
    validityDays: 7,
    password: 'secret123',
  },
  {
    name: 'maquette-site-v2.png',
    mimeType: 'image/png',
    content: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==',
      'base64',
    ),
    uploadedDaysAgo: 1,
    validityDays: 3,
  },
  {
    name: 'podcast-episode-12.mp3',
    mimeType: 'audio/mpeg',
    content: Buffer.alloc(256 * 1024, 1),
    uploadedDaysAgo: 6.5,
    validityDays: 7, // expire demain
  },
  {
    name: 'vacances-ardèche.mp4',
    mimeType: 'video/mp4',
    content: Buffer.alloc(512 * 1024, 2),
    uploadedDaysAgo: 9,
    validityDays: 7, // expiré depuis 2 jours
  },
];

/** Un PDF minimal valide d'une page, avec une ligne de texte. */
function minimalPdf(text: string): Buffer {
  const stream = `BT /F1 18 Tf 72 720 Td (${text}) Tj ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((body, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets
    .map((o) => `${String(o).padStart(10, '0')} 00000 n \n`)
    .join('');
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}

async function createDatabaseIfMissing(): Promise<void> {
  const client = new Client({
    host: process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.DB_PORT ?? 5432),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: 'postgres',
  });
  await client.connect();
  try {
    const { rowCount } = await client.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [DEMO_DB],
    );
    if (!rowCount) await client.query(`CREATE DATABASE "${DEMO_DB}"`);
  } finally {
    await client.end();
  }
}

async function main(): Promise<void> {
  config({ path: ['../.env', '.env'], quiet: true });
  await createDatabaseIfMissing();

  const dataSource = new DataSource(
    buildDataSourceOptions({ ...process.env, DB_NAME: DEMO_DB }),
  );
  await dataSource.initialize();
  await dataSource.runMigrations();
  await dataSource.query('TRUNCATE TABLE "users", "files" CASCADE');

  await rm(UPLOAD_DIR, { recursive: true, force: true });
  await mkdir(UPLOAD_DIR, { recursive: true });

  const [{ id: ownerId }] = await dataSource.query<{ id: string }[]>(
    'INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id',
    [DEMO_USER.email, await bcrypt.hash(DEMO_USER.password, 12)],
  );

  const now = Date.now();
  const links: string[] = [];
  for (const file of FILES) {
    const storageKey = randomUUID();
    const token = randomBytes(32).toString('base64url');
    const uploadedAt = new Date(now - file.uploadedDaysAgo * DAY);
    const expiresAt = new Date(uploadedAt.getTime() + file.validityDays * DAY);
    await writeFile(join(UPLOAD_DIR, storageKey), file.content);
    await dataSource.query(
      `INSERT INTO files (owner_id, original_name, mime_type, size_bytes, storage_key,
                          download_token, password_hash, uploaded_at, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        ownerId,
        file.name,
        file.mimeType,
        file.content.length,
        storageKey,
        token,
        file.password ? await bcrypt.hash(file.password, 12) : null,
        uploadedAt,
        expiresAt,
      ],
    );
    links.push(
      `  ${file.name.padEnd(28)} http://localhost:5173/download/${token}`,
    );
  }
  await dataSource.destroy();

  console.log(`Base « ${DEMO_DB} » prête pour la démo.`);
  console.log(
    `Compte : ${DEMO_USER.email} (mot de passe dans scripts/seed-demo.ts)`,
  );
  console.log('Liens de téléchargement :');
  console.log(links.join('\n'));
}

void main();
