import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEnrolmentPaidAt1795400000000 implements MigrationInterface {
  name = 'AddEnrolmentPaidAt1795400000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(
      'ALTER TABLE "enrolments" ADD COLUMN "paidAt" timestamptz NULL',
    );
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query('ALTER TABLE "enrolments" DROP COLUMN "paidAt"');
  }
}
