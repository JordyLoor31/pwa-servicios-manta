import { MigrationInterface, QueryRunner } from 'typeorm';

export class NoLlegadaWorkflow1795916000000 implements MigrationInterface {
  name = 'NoLlegadaWorkflow1795916000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "solicitudes" ADD "fecha_llegada_tecnico" timestamptz`);
    await queryRunner.query(`ALTER TABLE "solicitudes" ADD "fecha_recordatorio_llegada" timestamptz`);
    await queryRunner.query(`ALTER TABLE "solicitudes" ADD "fecha_recordatorio_no_llegada" timestamptz`);
    await queryRunner.query(`ALTER TABLE "solicitudes" ADD "fecha_reporte_no_llegada" timestamptz`);
    await queryRunner.query(`ALTER TABLE "solicitudes" ADD "motivo_reporte_no_llegada" text`);
    await queryRunner.query(
      `ALTER TABLE "solicitudes" ADD "estado_reporte_no_llegada" character varying(20)`,
    );
    await queryRunner.query(`ALTER TABLE "solicitudes" ADD "fecha_revision_no_llegada" timestamptz`);
    await queryRunner.query(`ALTER TABLE "solicitudes" ADD "nota_revision_no_llegada" text`);
    await queryRunner.query(
      `ALTER TABLE "solicitudes" ADD "admin_revision_no_llegada_id" uuid`,
    );
    await queryRunner.query(
      `ALTER TABLE "solicitudes" ADD CONSTRAINT "CHK_solicitudes_estado_reporte_no_llegada" CHECK ("estado_reporte_no_llegada" IS NULL OR "estado_reporte_no_llegada" IN ('pendiente', 'confirmada', 'descartada'))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "solicitudes" DROP CONSTRAINT "CHK_solicitudes_estado_reporte_no_llegada"`,
    );
    await queryRunner.query(
      `ALTER TABLE "solicitudes" DROP COLUMN "admin_revision_no_llegada_id"`,
    );
    await queryRunner.query(`ALTER TABLE "solicitudes" DROP COLUMN "nota_revision_no_llegada"`);
    await queryRunner.query(`ALTER TABLE "solicitudes" DROP COLUMN "fecha_revision_no_llegada"`);
    await queryRunner.query(
      `ALTER TABLE "solicitudes" DROP COLUMN "estado_reporte_no_llegada"`,
    );
    await queryRunner.query(`ALTER TABLE "solicitudes" DROP COLUMN "motivo_reporte_no_llegada"`);
    await queryRunner.query(`ALTER TABLE "solicitudes" DROP COLUMN "fecha_reporte_no_llegada"`);
    await queryRunner.query(
      `ALTER TABLE "solicitudes" DROP COLUMN "fecha_recordatorio_no_llegada"`,
    );
    await queryRunner.query(`ALTER TABLE "solicitudes" DROP COLUMN "fecha_recordatorio_llegada"`);
    await queryRunner.query(`ALTER TABLE "solicitudes" DROP COLUMN "fecha_llegada_tecnico"`);
  }
}
