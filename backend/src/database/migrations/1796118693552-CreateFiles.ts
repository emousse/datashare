import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateFiles1796118693552 implements MigrationInterface {
  name = 'CreateFiles1796118693552';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "files" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "owner_id" uuid, "original_name" character varying(255) NOT NULL, "mime_type" character varying(127) NOT NULL, "size_bytes" bigint NOT NULL, "storage_key" character varying(255) NOT NULL, "download_token" character varying(64) NOT NULL, "password_hash" character varying(255), "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "uploaded_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_files_download_token" UNIQUE ("download_token"), CONSTRAINT "UQ_files_storage_key" UNIQUE ("storage_key"), CONSTRAINT "CHK_files_expiration" CHECK ("expires_at" > "uploaded_at" AND "expires_at" <= "uploaded_at" + INTERVAL '7 days'), CONSTRAINT "CHK_files_size" CHECK ("size_bytes" > 0 AND "size_bytes" <= 1073741824), CONSTRAINT "PK_files" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_files_expires_at" ON "files" ("expires_at") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_files_owner_uploaded_at" ON "files" ("owner_id", "uploaded_at") `,
    );
    await queryRunner.query(
      `ALTER TABLE "files" ADD CONSTRAINT "FK_files_owner" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "files" DROP CONSTRAINT "FK_files_owner"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_files_owner_uploaded_at"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_files_expires_at"`);
    await queryRunner.query(`DROP TABLE "files"`);
  }
}
