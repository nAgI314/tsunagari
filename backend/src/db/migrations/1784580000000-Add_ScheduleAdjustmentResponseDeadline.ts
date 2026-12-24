import { type MigrationInterface, type QueryRunner } from "typeorm"

export class AddScheduleAdjustmentResponseDeadline1784580000000 implements MigrationInterface {
  name = "AddScheduleAdjustmentResponseDeadline1784580000000"

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "schedule_adjustment" ADD "responseDeadline" TIMESTAMPTZ`,
    )
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "schedule_adjustment" DROP COLUMN "responseDeadline"`)
  }
}
