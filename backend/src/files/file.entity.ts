import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { User } from '../users/user.entity';
import { MAX_EXPIRATION_DAYS, MAX_FILE_SIZE_BYTES } from './files.constants';

/**
 * Métadonnées d'un fichier téléversé. Le contenu binaire est sur le disque
 * (`storageKey`), jamais en base.
 *
 * Nommée `StoredFile` pour ne pas masquer le type global `File` du DOM.
 */
@Entity('files')
@Unique('UQ_files_storage_key', ['storageKey'])
@Unique('UQ_files_download_token', ['downloadToken'])
@Index('IDX_files_owner_uploaded_at', ['ownerId', 'uploadedAt'])
@Index('IDX_files_expires_at', ['expiresAt'])
// Règles des specs garanties aussi par la base (dernier rempart).
@Check(
  'CHK_files_size',
  `"size_bytes" > 0 AND "size_bytes" <= ${MAX_FILE_SIZE_BYTES}`,
)
@Check(
  'CHK_files_expiration',
  `"expires_at" > "uploaded_at" AND "expires_at" <= "uploaded_at" + INTERVAL '${MAX_EXPIRATION_DAYS} days'`,
)
export class StoredFile {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'PK_files' })
  id: string;

  /** Propriétaire ; `null` pour un envoi anonyme (US07, optionnelle). */
  @ManyToOne(() => User, {
    nullable: true,
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'owner_id',
    foreignKeyConstraintName: 'FK_files_owner',
  })
  owner: User | null;

  /** Clé étrangère exposée directement, pour filtrer sans charger l'utilisateur. */
  @Column({ name: 'owner_id', type: 'uuid', nullable: true })
  ownerId: string | null;

  /** Nom du fichier sur le poste de l'utilisateur (affiché, jamais utilisé sur le disque). */
  @Column({ name: 'original_name', type: 'varchar', length: 255 })
  originalName: string;

  @Column({ name: 'mime_type', type: 'varchar', length: 127 })
  mimeType: string;

  /**
   * Taille en octets. PostgreSQL `bigint` est renvoyé en chaîne par le pilote :
   * le transformer le convertit en nombre (sans perte jusqu'à 9 Po).
   */
  @Column({
    name: 'size_bytes',
    type: 'bigint',
    transformer: {
      to: (value: number) => value,
      from: (value: string | null) => (value === null ? null : Number(value)),
    },
  })
  sizeBytes: number;

  /** Nom interne du fichier dans le dossier de stockage (UUID). */
  @Column({ name: 'storage_key', type: 'varchar', length: 255 })
  storageKey: string;

  /** Jeton public du lien de téléchargement : aléatoire, non prévisible. */
  @Column({ name: 'download_token', type: 'varchar', length: 64 })
  downloadToken: string;

  /** Hash bcrypt du mot de passe facultatif. Exclu des requêtes par défaut. */
  @Column({
    name: 'password_hash',
    type: 'varchar',
    length: 255,
    nullable: true,
    select: false,
  })
  passwordHash: string | null;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;

  @CreateDateColumn({ name: 'uploaded_at', type: 'timestamptz' })
  uploadedAt: Date;
}
