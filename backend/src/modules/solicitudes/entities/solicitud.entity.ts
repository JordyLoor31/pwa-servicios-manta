import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Usuario } from '../../usuarios/entities/usuario.entity';

export enum EstadoSolicitud {
  PENDIENTE = 'pendiente',
  EXPIRADA = 'expirada',
  ACEPTADA = 'aceptada',
  RECHAZADA = 'rechazada',
  CANCELADA = 'cancelada',
  COMPLETADA = 'completada',
}

@Entity('solicitudes')
@Index('uq_solicitudes_cliente_idempotencia', ['cliente_id', 'idempotency_key'], { unique: true })
export class Solicitud {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('idx_solicitudes_cliente')
  @Column({ type: 'uuid' })
  cliente_id: string;

  @ManyToOne(() => Usuario)
  @JoinColumn({ name: 'cliente_id' })
  cliente: Usuario;

  @Index('idx_solicitudes_tecnico')
  @Column({ type: 'uuid', nullable: true })
  tecnico_id: string | null;

  @ManyToOne(() => Usuario, { nullable: true })
  @JoinColumn({ name: 'tecnico_id' })
  tecnico: Usuario | null;

  @Column({ type: 'text' })
  descripcion: string;

  @Column({ type: 'text', nullable: true })
  direccion: string | null;

  @Column({
    type: 'numeric',
    precision: 9,
    scale: 6,
    nullable: true,
    transformer: {
      to: (value: number | null) => value,
      from: (value: string | null) => (value === null ? null : Number(value)),
    },
  })
  direccion_latitud: number | null;

  @Column({
    type: 'numeric',
    precision: 9,
    scale: 6,
    nullable: true,
    transformer: {
      to: (value: number | null) => value,
      from: (value: string | null) => (value === null ? null : Number(value)),
    },
  })
  direccion_longitud: number | null;

  @Column({ type: 'date', nullable: true })
  fecha_propuesta: string | null;

  @Column({ type: 'time', nullable: true })
  hora_propuesta: string | null;

  @Column({ type: 'time', nullable: true })
  hora_fin_estimada: string | null;

  @Column({ type: 'enum', enum: EstadoSolicitud, default: EstadoSolicitud.PENDIENTE })
  estado: EstadoSolicitud;

  @Column({ type: 'text', nullable: true })
  motivo_rechazo: string | null;

  @Column({ type: 'text', array: true, nullable: true })
  tipos_servicio: string[] | null;

  @Column({ type: 'jsonb', nullable: true })
  tipos_servicio_por_categoria: Record<string, string[]> | null;

  @Column({ type: 'boolean', default: false })
  oferta_hasta_fin_dia: boolean;

  @Column({ type: 'varchar', length: 100, nullable: true })
  idempotency_key: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  fecha_aceptacion: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  fecha_completada: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  fecha_llegada_tecnico: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  fecha_recordatorio_llegada: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  fecha_recordatorio_no_llegada: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  fecha_reporte_no_llegada: Date | null;

  @Column({ type: 'text', nullable: true })
  motivo_reporte_no_llegada: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  estado_reporte_no_llegada: 'pendiente' | 'confirmada' | 'descartada' | null;

  @Column({ type: 'timestamptz', nullable: true })
  fecha_revision_no_llegada: Date | null;

  @Column({ type: 'text', nullable: true })
  nota_revision_no_llegada: string | null;

  @Column({ type: 'uuid', nullable: true })
  admin_revision_no_llegada_id: string | null;

  @Column({ type: 'smallint', nullable: true })
  duracion_oferta_minutos: number | null;

  @Column({ type: 'timestamptz', nullable: true })
  fecha_expiracion_oferta: Date | null;

  @Column({ type: 'varchar', length: 4, nullable: true })
  codigo_completacion: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  fecha_expiracion_codigo: Date | null;

  @Column({ type: 'boolean', default: false })
  codigo_fallido: boolean;

  @Column({ type: 'smallint', default: 0 })
  codigo_intentos: number;

  @CreateDateColumn({ type: 'timestamptz' })
  fecha_solicitud: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  fecha_actualizacion: Date;
}