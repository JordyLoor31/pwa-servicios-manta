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
      const hora = this.horaTexto(solicitud);
      await this.enviarRecordatorio(solicitud, 'fecha_recordatorio_llegada', {
        cliente: {
          titulo: 'Tu servicio está próximo',
          mensaje: `El técnico tiene previsto llegar cerca de las ${hora}. Es una hora de referencia; la llegada real puede variar.`,
        },
        tecnico: {
          titulo: 'Tienes un servicio próximo',
          mensaje: `Tu servicio está programado cerca de las ${hora}. Cuando llegues al lugar, registra tu llegada en la solicitud.`,
        },
      });
    }

    for (const solicitud of sinLlegada) {
      const propuesta = this.fechaHoraPropuesta(solicitud);
      if (
        !propuesta ||
        propuesta.getTime() + TOLERANCIA_MINUTOS * 60_000 > ahora
      ) {
        continue;
      }
      await this.enviarRecordatorio(solicitud, 'fecha_recordatorio_no_llegada', {
        cliente: {
          titulo: '¿El técnico llegó?',
          mensaje:
            'Ya pasó la tolerancia de 30 minutos desde la hora propuesta. Si el técnico no llegó, puedes reportarlo; el reporte será revisado y no afectará su contador hasta confirmarse.',
        },
        tecnico: {
          titulo: 'Registra tu llegada',
          mensaje:
            'Pasaron 30 minutos de la hora propuesta y aún no registras tu llegada. Si ya estás en el lugar, regístrala ahora: el cliente puede reportar una posible inasistencia.',
        },
      });
    }
  }

  private async enviarRecordatorio(
    solicitud: Pick<Solicitud, 'id' | 'cliente_id' | 'tecnico_id'>,
    campo: 'fecha_recordatorio_llegada' | 'fecha_recordatorio_no_llegada',
    mensajes: Record<'cliente' | 'tecnico', { titulo: string; mensaje: string }>,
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
    // Cada rol recibe su propio aviso: el cliente espera al técnico y el técnico debe registrar su llegada.
    const destinatarios = [
      { id: solicitud.cliente_id, ...mensajes.cliente },
      ...(solicitud.tecnico_id ? [{ id: solicitud.tecnico_id, ...mensajes.tecnico }] : []),
    ];
    for (const destinatario of destinatarios) {
      try {
        await this.notificacionesService.actualizada(
          destinatario.id,
          vista,
          destinatario.titulo,
          destinatario.mensaje,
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

  private horaTexto(solicitud: Pick<Solicitud, 'hora_propuesta'>): string {
    return String(solicitud.hora_propuesta ?? '').slice(0, 5);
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
