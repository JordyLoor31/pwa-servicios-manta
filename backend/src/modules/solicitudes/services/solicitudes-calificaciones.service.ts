import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EstadoSolicitud, Solicitud } from '../entities/solicitud.entity';
import { CalificacionTecnico } from '../entities/calificacion-tecnico.entity';
import { PerfilTecnico } from '../../perfiles-tecnico/entities/perfil-tecnico.entity';
import { CalificarSolicitudDto } from '../dtos/calificar-solicitud.dto';
import { EstadoPostulacion, PostulacionSolicitud } from '../entities/postulacion-solicitud.entity';
import type { AuthenticatedUser } from '../../auth/decorators/current-user.decorator';
import { Usuario } from '../../usuarios/entities/usuario.entity';
import { SolicitudesNotificacionesService } from './solicitudes-notificaciones.service';

@Injectable()
export class SolicitudesCalificacionesService {
  private readonly logger = new Logger(SolicitudesCalificacionesService.name);

  constructor(
    @InjectRepository(Solicitud)
    private readonly solicitudesRepository: Repository<Solicitud>,
    @InjectRepository(CalificacionTecnico)
    private readonly calificacionesRepository: Repository<CalificacionTecnico>,
    @InjectRepository(PerfilTecnico)
    private readonly perfilesRepository: Repository<PerfilTecnico>,
    @InjectRepository(PostulacionSolicitud)
    private readonly postulacionesRepository: Repository<PostulacionSolicitud>,
    @InjectRepository(Usuario)
    private readonly usuariosRepository: Repository<Usuario>,
    private readonly notificacionesService: SolicitudesNotificacionesService,
  ) {}

  async calificar(id: string, dto: CalificarSolicitudDto, user: AuthenticatedUser) {
    const solicitud = await this.solicitudesRepository.findOneBy({ id });
    if (!solicitud) {
      throw new NotFoundException('Solicitud no encontrada');
    }
    if (solicitud.cliente_id !== user.id) {
      throw new ForbiddenException('Solo el cliente del servicio puede calificarlo');
    }
    if (solicitud.estado !== EstadoSolicitud.COMPLETADA) {
      throw new BadRequestException('Solo puedes calificar un servicio completado');
    }
    if (!solicitud.tecnico_id) {
      throw new BadRequestException('La solicitud no tiene un técnico asignado');
    }

    const existente = await this.calificacionesRepository.findOneBy({ solicitud_id: id });
    if (existente) {
      throw new ConflictException('Ya calificaste este servicio');
    }
    const postulacionAceptada = await this.postulacionesRepository.findOne({
      where: {
        solicitud_id: id,
        tecnico_id: solicitud.tecnico_id,
        estado: EstadoPostulacion.ACEPTADA,
      },
    });

    let calificacion: CalificacionTecnico;
    try {
      calificacion = await this.calificacionesRepository.save({
        solicitud_id: id,
        cliente_id: user.id,
        tecnico_id: solicitud.tecnico_id,
        categoria_id: postulacionAceptada?.categoria_id ?? null,
        tipo_servicio: postulacionAceptada?.tipo_servicio ?? null,
        calificacion: dto.calificacion,
        comentario: dto.comentario?.trim() || null,
      });
    } catch (error) {
      if ((error as { code?: string })?.code === '23505') {
        throw new ConflictException('Ya calificaste este servicio');
      }
      throw error;
    }

    await this.recalcularPromedio(solicitud.tecnico_id);
    await this.notificarCalificacion(solicitud, calificacion);
    return calificacion;
  }

  /** Avisa al técnico de la puntuación recibida. Un fallo al notificar no anula la calificación. */
  private async notificarCalificacion(solicitud: Solicitud, calificacion: CalificacionTecnico) {
    if (!solicitud.tecnico_id) return;
    try {
      const cliente = await this.usuariosRepository.findOne({
        where: { id: solicitud.cliente_id },
        select: { nombres: true, apellidos: true },
      });
      const nombreCliente = cliente
        ? `${cliente.nombres} ${cliente.apellidos}`.trim()
        : 'Tu cliente';
      const estrellas = Number(calificacion.calificacion);
      const comentario = calificacion.comentario ? ` Comentario: "${calificacion.comentario}"` : '';
      await this.notificacionesService.actualizada(
        solicitud.tecnico_id,
        { id: solicitud.id, estado: solicitud.estado, calificacion: estrellas },
        'Recibiste una calificación',
        `${nombreCliente} calificó tu servicio con ${estrellas} de 5 estrellas.${comentario}`,
        `/solicitudes/${solicitud.id}`,
      );
    } catch (error) {
      this.logger.error(
        `No se pudo notificar la calificación de la solicitud ${solicitud.id}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  private async recalcularPromedio(tecnicoId: string) {
    const fila = await this.calificacionesRepository
      .createQueryBuilder('calificacion')
      .select('AVG(calificacion.calificacion)', 'promedio')
      .where('calificacion.tecnico_id = :tecnicoId', { tecnicoId })
      .getRawOne<{ promedio: string | null }>();
    const promedio = Number(Number(fila?.promedio ?? 0).toFixed(2));
    await this.perfilesRepository.update(
      { usuario_id: tecnicoId },
      { calificacion_promedio: promedio },
    );
  }
}
