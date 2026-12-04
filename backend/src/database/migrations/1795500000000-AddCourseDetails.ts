import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCourseDetails1795500000000 implements MigrationInterface {
  name = 'AddCourseDetails1795500000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      ALTER TABLE "courses"
        ADD COLUMN "level" varchar(20) NULL,
        ADD COLUMN "language" varchar(10) NULL,
        ADD COLUMN "category" varchar(120) NULL,
        ADD COLUMN "tags" jsonb NULL,
        ADD COLUMN "outcomes" jsonb NULL,
        ADD COLUMN "requirements" jsonb NULL,
        ADD COLUMN "targetAudience" jsonb NULL
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(`
      ALTER TABLE "courses"
        DROP COLUMN "level",
        DROP COLUMN "language",
        DROP COLUMN "category",
        DROP COLUMN "tags",
        DROP COLUMN "outcomes",
        DROP COLUMN "requirements",
        DROP COLUMN "targetAudience"
    `);
  }
}
