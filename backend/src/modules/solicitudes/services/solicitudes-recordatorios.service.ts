import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Not, Repository } from 'typeorm';
import { EstadoSolicitud, Solicitud } from '../entities/solicitud.entity';
import { SolicitudesNotificacionesService } from './solicitudes-notificaciones.service';

const TOLERANCIA_MINUTOS = 30;
const ANTICIPACION_RECORDATORIO_MINUTOS = 30;

@Injectable()
export class SolicitudesRecordatoriosService {
  private readonly logger = new Logger(SolicitudesRecordatoriosService.name);

  constructor(
    @InjectRepository(Solicitud)
    private readonly solicitudesRepository: Repository<Solicitud>,
    private readonly notificacionesService: SolicitudesNotificacionesService,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async procesarRecordatorios() {
    const [porLlegar, sinLlegada] = await Promise.all([
      this.solicitudesRepository.find({
        where: {
          estado: EstadoSolicitud.ACEPTADA,
          fecha_recordatorio_llegada: IsNull(),
          fecha_llegada_tecnico: IsNull(),
          estado_reporte_no_llegada: IsNull(),
          fecha_propuesta: Not(IsNull()),
          hora_propuesta: Not(IsNull()),
        },
        select: {
          id: true,
          cliente_id: true,
          tecnico_id: true,
          fecha_propuesta: true,
          hora_propuesta: true,
        },
      }),
      this.solicitudesRepository.find({
        where: {
          estado: EstadoSolicitud.ACEPTADA,
          fecha_recordatorio_no_llegada: IsNull(),
          fecha_llegada_tecnico: IsNull(),
          estado_reporte_no_llegada: IsNull(),
          fecha_propuesta: Not(IsNull()),
          hora_propuesta: Not(IsNull()),
        },
        select: {
          id: true,
          cliente_id: true,
          tecnico_id: true,
          fecha_propuesta: true,
          hora_propuesta: true,
        },
      }),
    ]);

    const ahora = Date.now();
    for (const solicitud of porLlegar) {
      const propuesta = this.fechaHoraPropuesta(solicitud);
      if (
        !propuesta ||
        propuesta.getTime() < ahora ||
        propuesta.getTime() > ahora + ANTICIPACION_RECORDATORIO_MINUTOS * 60_000
      ) {
        continue;
      }
      await this.enviarRecordatorio(
        solicitud,
        'fecha_recordatorio_llegada',
        'Servicio próximo',
        'Se acerca la hora propuesta de llegada. Es una referencia; el horario real puede variar.',
      );
    }

    for (const solicitud of sinLlegada) {
      const propuesta = this.fechaHoraPropuesta(solicitud);
      if (
        !propuesta ||
        propuesta.getTime() + TOLERANCIA_MINUTOS * 60_000 > ahora
      ) {
        continue;
      }
      await this.enviarRecordatorio(
        solicitud,
        'fecha_recordatorio_no_llegada',
        '¿El técnico llegó?',
        'Ya pasó la tolerancia de 30 minutos desde la hora propuesta. Si el técnico no llegó, puedes reportarlo; el reporte será revisado y no afectará su contador hasta confirmarse.',
      );
    }
  }

  private async enviarRecordatorio(
    solicitud: Pick<Solicitud, 'id' | 'cliente_id' | 'tecnico_id'>,
    campo: 'fecha_recordatorio_llegada' | 'fecha_recordatorio_no_llegada',
    titulo: string,
    mensaje: string,
  ) {
    const resultado = await this.solicitudesRepository.update(
      {
        id: solicitud.id,
        estado: EstadoSolicitud.ACEPTADA,
        [campo]: IsNull(),
        fecha_llegada_tecnico: IsNull(),
        estado_reporte_no_llegada: IsNull(),
      },
      { [campo]: new Date() },
    );
    if (!resultado.affected) return;

    const vista = { id: solicitud.id, estado: EstadoSolicitud.ACEPTADA };
    const destinatarios = [solicitud.cliente_id, solicitud.tecnico_id].filter(
      (id): id is string => Boolean(id),
    );
    for (const destinatario of destinatarios) {
      try {
        await this.notificacionesService.actualizada(
          destinatario,
          vista,
          titulo,
          mensaje,
          `/solicitudes/${solicitud.id}`,
        );
      } catch (error) {
        this.logger.error(
          `No se pudo enviar el recordatorio de la solicitud ${solicitud.id}`,
          error instanceof Error ? error.stack : String(error),
        );
      }
    }
  }

  private fechaHoraPropuesta(
    solicitud: Pick<Solicitud, 'fecha_propuesta' | 'hora_propuesta'>,
  ): Date | null {
    if (!solicitud.fecha_propuesta || !solicitud.hora_propuesta) return null;
    const fecha = String(solicitud.fecha_propuesta).slice(0, 10);
    const hora = String(solicitud.hora_propuesta).slice(0, 5);
    const propuesta = new Date(`${fecha}T${hora}:00-05:00`);
    return Number.isNaN(propuesta.getTime()) ? null : propuesta;
  }
}
