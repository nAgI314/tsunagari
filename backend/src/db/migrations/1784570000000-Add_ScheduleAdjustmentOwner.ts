import { type MigrationInterface, type QueryRunner } from "typeorm"

export class AddScheduleAdjustmentOwner1784570000000 implements MigrationInterface {
  name = "AddScheduleAdjustmentOwner1784570000000"

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "schedule_adjustment" ADD "ownerUserId" uuid`)
    await queryRunner.query(
      `ALTER TABLE "schedule_adjustment" ADD CONSTRAINT "FK_schedule_adjustment_owner" FOREIGN KEY ("ownerUserId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    )
    await queryRunner.query(
      `CREATE INDEX "IDX_schedule_adjustment_ownerUserId" ON "schedule_adjustment" ("ownerUserId")`,
    )
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_schedule_adjustment_ownerUserId"`)
    await queryRunner.query(`ALTER TABLE "schedule_adjustment" DROP CONSTRAINT "FK_schedule_adjustment_owner"`)
    await queryRunner.query(`ALTER TABLE "schedule_adjustment" DROP COLUMN "ownerUserId"`)
  }
}
