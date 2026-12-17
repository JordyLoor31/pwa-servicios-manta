import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { EstadoSolicitud, Solicitud } from '../entities/solicitud.entity';
import { EstadoPostulacion, PostulacionSolicitud } from '../entities/postulacion-solicitud.entity';
import { SolicitudCategoria } from '../entities/solicitud-categoria.entity';
import { TarifaTecnico } from '../../perfiles-tecnico/entities/tarifa-tecnico.entity';
import { PerfilTecnico } from '../../perfiles-tecnico/entities/perfil-tecnico.entity';
import { Direccion } from '../../direcciones/entities/direccion.entity';
import { CrearPostulacionDto } from '../dtos/crear-postulacion.dto';
import type { AuthenticatedUser } from '../../auth/decorators/current-user.decorator';
import { RolUsuario } from '../../usuarios/entities/usuario.entity';
import { calcularDistanciaKm, calcularDistanciaKmPrecisa } from '../utils/geo';
import { SolicitudesConsultaService } from './solicitudes-consulta.service';
import { SolicitudesNotificacionesService } from './solicitudes-notificaciones.service';

export type MotivoCoberturaDirigida =
  | 'ok'
  | 'sin_radio'
  | 'sin_direccion'
  | 'sin_coordenadas'
  | 'fuera_de_rango'
  | 'tecnico_inactivo';

export interface ResultadoCoberturaDirigida {
  cubre: boolean;
  motivo: MotivoCoberturaDirigida;
  distancia_km: number | null;
  radio_km: number | null;
}

export function mensajeCoberturaDirigida(resultado: ResultadoCoberturaDirigida) {
  if (
    resultado.motivo === 'fuera_de_rango' &&
    resultado.distancia_km !== null &&
    resultado.radio_km !== null
  ) {
    const formatoKm = new Intl.NumberFormat('es-EC', { maximumFractionDigits: 1 });
    return `El técnico está a ${formatoKm.format(resultado.distancia_km)} km de esa dirección y su radio de cobertura es de ${formatoKm.format(resultado.radio_km)} km. Elige otra dirección o busca otro técnico.`;
  }

  return 'No se puede verificar que el técnico cubra esa dirección. Elige otra dirección o busca otro técnico.';
}

@Injectable()
export class SolicitudesPostulacionesService {
  constructor(
    @InjectRepository(Solicitud)
    private readonly solicitudesRepository: Repository<Solicitud>,
    @InjectRepository(PostulacionSolicitud)
    private readonly postulacionesRepository: Repository<PostulacionSolicitud>,
    @InjectRepository(SolicitudCategoria)
    private readonly solicitudCategoriasRepository: Repository<SolicitudCategoria>,
    @InjectRepository(TarifaTecnico)
    private readonly tarifasRepository: Repository<TarifaTecnico>,
    @InjectRepository(PerfilTecnico)
    private readonly perfilesRepository: Repository<PerfilTecnico>,
    @InjectRepository(Direccion)
    private readonly direccionesRepository: Repository<Direccion>,
    private readonly dataSource: DataSource,
    private readonly consultasService: SolicitudesConsultaService,
    private readonly notificacionesService: SolicitudesNotificacionesService,
  ) {}

  async postular(id: string, dto: CrearPostulacionDto, user: AuthenticatedUser) {
    const solicitud = await this.solicitudesRepository.findOneBy({ id });
    if (!solicitud || solicitud.estado !== EstadoSolicitud.PENDIENTE) {
      throw new BadRequestException('La oferta ya no está activa');
    }
    if (solicitud.fecha_expiracion_oferta && solicitud.fecha_expiracion_oferta.getTime() <= Date.now()) {
      await this.solicitudesRepository.update(id, { estado: EstadoSolicitud.EXPIRADA });
      throw new BadRequestException('La oferta ya expiró');
    }
    if (solicitud.tecnico_id && solicitud.tecnico_id !== user.id) {
      throw new ForbiddenException('Esta solicitud está dirigida a otro técnico');
    }
    if (solicitud.cliente_id === user.id) {
      throw new BadRequestException('No puedes postularte a tu propia oferta');
    }
    const existente = await this.postulacionesRepository.findOneBy({ solicitud_id: id, tecnico_id: user.id });
    if (existente) {
      throw new BadRequestException('Ya enviaste una postulación para esta oferta');
    }
    await this.validarCobertura(solicitud, user.id);
    const tarifa = await this.obtenerTarifaPerfil(id, user.id, dto.tarifa_id);
    const postulacion = await this.postulacionesRepository.save({
      solicitud_id: id,
      tecnico_id: user.id,
      unidad_cobro: tarifa.unidad_cobro,
      precio: tarifa.precio,
      tipo_servicio: tarifa.tipo_servicio,
      categoria_id: tarifa.categoria_id,
      negociable: tarifa.negociable,
      mensaje: dto.mensaje?.trim() || null,
      estado: EstadoPostulacion.PENDIENTE,
    });
    const vista = await this.consultasService.detalle(id, {
      id: solicitud.cliente_id,
      rol: RolUsuario.CLIENTE,
    } as AuthenticatedUser);
    await this.notificacionesService.actualizada(
      solicitud.cliente_id,
      { ...vista, postulacion },
      'Nueva postulación',
      'Un técnico ha enviado una propuesta para tu oferta.',
      '/solicitudes',
    );
    return postulacion;
  }

  async aceptarPostulacion(id: string, postulacionId: string, user: AuthenticatedUser) {
    const solicitud = await this.solicitudesRepository.findOneBy({ id });
    if (!solicitud || solicitud.cliente_id !== user.id) throw new NotFoundException('Solicitud no encontrada');
    this.verEstado(solicitud, [EstadoSolicitud.PENDIENTE], 'La oferta ya no está activa');
    const postulacion = await this.postulacionesRepository.findOneBy({ id: postulacionId, solicitud_id: id });
    if (!postulacion || postulacion.estado !== EstadoPostulacion.PENDIENTE) {
      throw new NotFoundException('Postulación no disponible');
    }
    if (solicitud.tecnico_id && solicitud.tecnico_id !== postulacion.tecnico_id) {
      throw new BadRequestException('No puedes aceptar la postulación de un técnico distinto al destinatario');
    }
    await this.dataSource.transaction(async (manager) => {
      await this.aplicarAceptacion(manager, id, postulacionId, postulacion.tecnico_id);
    });
    const vista = await this.consultasService.detalle(id, user);
    await this.notificacionesService.actualizada(
      postulacion.tecnico_id,
      vista,
      'Postulación aceptada',
      'El cliente aceptó tu propuesta.',
      '/solicitudes/recibidas',
    );
    return vista;
  }

  async aceptarSolicitudDirigida(id: string, user: AuthenticatedUser) {
    const solicitud = await this.solicitudesRepository.findOneBy({ id });
    if (!solicitud) throw new NotFoundException('Solicitud no encontrada');
    if (!solicitud.tecnico_id || solicitud.tecnico_id !== user.id) {
      throw new ForbiddenException('Solo el técnico destinatario puede aceptar esta solicitud');
    }
    this.verEstado(solicitud, [EstadoSolicitud.PENDIENTE], 'La solicitud ya no está pendiente');
    if (solicitud.fecha_expiracion_oferta && solicitud.fecha_expiracion_oferta.getTime() <= Date.now()) {
      await this.solicitudesRepository.update(id, { estado: EstadoSolicitud.EXPIRADA });
      throw new BadRequestException('La solicitud dirigida ya expiró');
    }

    const categorias = await this.solicitudCategoriasRepository.find({
      where: { solicitud_id: id },
    });
    if (categorias.length !== 1) {
      throw new BadRequestException('La solicitud dirigida debe tener una sola categoría');
    }
    const categoriaId = categorias[0].categoria_id;
    const tiposCategoria = solicitud.tipos_servicio_por_categoria?.[categoriaId] ?? [];
    const tipos = [...new Set(
      (tiposCategoria.length > 0 ? tiposCategoria : solicitud.tipos_servicio ?? [])
        .map((tipo) => tipo.trim())
        .filter(Boolean),
    )];
    if (tipos.length !== 1) {
      throw new BadRequestException(
        'La solicitud dirigida debe tener un solo tipo de servicio para seleccionar la tarifa',
      );
    }
    const tarifa = await this.tarifasRepository.findOneBy({
      tecnico_id: user.id,
      categoria_id: categoriaId,
      tipo_servicio: tipos[0],
    });
    if (!tarifa) {
      throw new BadRequestException(
        'No tienes una tarifa configurada para el tipo de servicio solicitado. Actualiza tus tarifas en tu perfil.',
      );
    }

    await this.dataSource.transaction(async (manager) => {
      const postulacion = await manager.getRepository(PostulacionSolicitud).save({
        solicitud_id: id,
        tecnico_id: user.id,
        unidad_cobro: tarifa.unidad_cobro,
        precio: tarifa.precio,
        tipo_servicio: tarifa.tipo_servicio,
        categoria_id: tarifa.categoria_id,
        negociable: tarifa.negociable,
        mensaje: null,
        estado: EstadoPostulacion.PENDIENTE,
      });
      await this.aplicarAceptacion(manager, id, postulacion.id, user.id);
    });

    const vistaTecnico = await this.consultasService.detalle(id, user);
    const vistaCliente = await this.consultasService.detalle(id, {
      id: solicitud.cliente_id,
      rol: RolUsuario.CLIENTE,
    } as AuthenticatedUser);
    await this.notificacionesService.actualizada(
      solicitud.cliente_id,
      vistaCliente,
      'Solicitud aceptada',
      'El técnico aceptó tu solicitud dirigida.',
      '/solicitudes',
    );
    return vistaTecnico;
  }

  async rechazarPostulacion(id: string, postulacionId: string, user: AuthenticatedUser) {
    const solicitud = await this.solicitudesRepository.findOneBy({ id });
    if (!solicitud || solicitud.cliente_id !== user.id) throw new NotFoundException('Solicitud no encontrada');
    const postulacion = await this.postulacionesRepository.findOneBy({ id: postulacionId, solicitud_id: id });
    if (!postulacion || postulacion.estado !== EstadoPostulacion.PENDIENTE) {
      throw new NotFoundException('Postulación no disponible');
    }
    await this.postulacionesRepository.update(postulacionId, { estado: EstadoPostulacion.RECHAZADA });
    return { ok: true };
  }

  async validarCobertura(solicitud: Solicitud, tecnicoId: string) {
    const perfil = await this.perfilesRepository.findOneBy({ usuario_id: tecnicoId });
    const radioCoberturaKm = perfil?.radio_cobertura_km ?? null;
    if (radioCoberturaKm == null) return;

    const direccion = await this.direccionesRepository.findOne({
      where: { usuario_id: tecnicoId, es_principal: true },
    });
    if (!direccion) return;

    const distanciaKm = calcularDistanciaKm(
      solicitud.direccion_latitud,
      solicitud.direccion_longitud,
      direccion.latitud,
      direccion.longitud,
    );
    if (distanciaKm == null || distanciaKm <= radioCoberturaKm) return;

    throw new BadRequestException(
      `La ubicación del cliente está a ${distanciaKm.toFixed(2)} km de tu dirección y supera tu radio de cobertura de ${radioCoberturaKm} km.`,
    );
  }

  async resultadoCoberturaDirigida(
    solicitud: Solicitud,
    tecnicoId: string,
    perfil: Pick<PerfilTecnico, 'radio_cobertura_km'> | null,
  ): Promise<ResultadoCoberturaDirigida> {
    const radioCoberturaKm = perfil?.radio_cobertura_km ?? null;
    if (
      typeof radioCoberturaKm !== 'number' ||
      !Number.isFinite(radioCoberturaKm) ||
      radioCoberturaKm <= 0
    ) {
      return { cubre: false, motivo: 'sin_radio', distancia_km: null, radio_km: null };
    }

    const direccion = await this.direccionesRepository.findOne({
      where: { usuario_id: tecnicoId, es_principal: true },
    });
    if (!direccion) {
      return { cubre: false, motivo: 'sin_direccion', distancia_km: null, radio_km: null };
    }

    const coordenadasSolicitud = [
      solicitud.direccion_latitud,
      solicitud.direccion_longitud,
    ] as const;
    const coordenadasTecnico = [direccion.latitud, direccion.longitud] as const;
    if (
      !this.coordenadasValidas(coordenadasSolicitud) ||
      !this.coordenadasValidas(coordenadasTecnico)
    ) {
      return { cubre: false, motivo: 'sin_coordenadas', distancia_km: null, radio_km: null };
    }

    const distanciaKm = calcularDistanciaKmPrecisa(
      coordenadasSolicitud[0],
      coordenadasSolicitud[1],
      coordenadasTecnico[0],
      coordenadasTecnico[1],
    );
    if (!Number.isFinite(distanciaKm)) {
      return { cubre: false, motivo: 'sin_coordenadas', distancia_km: null, radio_km: null };
    }
    if (distanciaKm > radioCoberturaKm) {
      return {
        cubre: false,
        motivo: 'fuera_de_rango',
        distancia_km: distanciaKm,
        radio_km: radioCoberturaKm,
      };
    }

    return {
      cubre: true,
      motivo: 'ok',
      distancia_km: distanciaKm,
      radio_km: radioCoberturaKm,
    };
  }

  private coordenadasValidas(
    coordenadas: readonly [unknown, unknown],
  ): coordenadas is readonly [number, number] {
    const [latitud, longitud] = coordenadas;
    return (
      typeof latitud === 'number' &&
      Number.isFinite(latitud) &&
      latitud >= -90 &&
      latitud <= 90 &&
      typeof longitud === 'number' &&
      Number.isFinite(longitud) &&
      longitud >= -180 &&
      longitud <= 180
    );
  }

  private async aplicarAceptacion(
    manager: EntityManager,
    solicitudId: string,
    postulacionId: string,
    tecnicoId: string,
  ) {
    await manager.getRepository(Solicitud).update(solicitudId, {
      estado: EstadoSolicitud.ACEPTADA,
      tecnico_id: tecnicoId,
      fecha_aceptacion: new Date(),
      fecha_expiracion_oferta: null,
    });
    await manager.getRepository(PostulacionSolicitud).update(
      { solicitud_id: solicitudId, id: postulacionId },
      { estado: EstadoPostulacion.ACEPTADA },
    );
    await manager.getRepository(PostulacionSolicitud).update(
      { solicitud_id: solicitudId, estado: EstadoPostulacion.PENDIENTE },
      { estado: EstadoPostulacion.RECHAZADA },
    );
  }

  private async obtenerTarifaPerfil(solicitudId: string, tecnicoId: string, tarifaId?: string) {
    const categorias = await this.solicitudCategoriasRepository
      .createQueryBuilder('sc')
      .innerJoin('categorias_servicio', 'categoria', 'categoria.id = sc.categoria_id')
      .select(['sc.categoria_id AS categoria_id'])
      .where('sc.solicitud_id = :solicitudId', { solicitudId })
      .orderBy('categoria.nombre', 'ASC')
      .getRawMany<{ categoria_id: string }>();

    if (categorias.length === 0) {
      throw new BadRequestException('La oferta no tiene categorías asociadas');
    }

    const tarifas = await this.tarifasRepository.find({
      where: {
        tecnico_id: tecnicoId,
        categoria_id: In(categorias.map((categoria) => categoria.categoria_id)),
      },
    });
    if (tarifaId) {
      const tarifa = tarifas.find((actual) => actual.id === tarifaId);
      if (!tarifa) {
        throw new BadRequestException(
          'La tarifa seleccionada no corresponde a una categoría de esta oferta',
        );
      }
      return tarifa;
    }
    let tarifa: TarifaTecnico | undefined;
    for (const categoria of categorias) {
      tarifa = tarifas.find((actual) => actual.categoria_id === categoria.categoria_id);
      if (tarifa) break;
    }

    if (!tarifa) {
      throw new BadRequestException(
        'No tienes una tarifa configurada para las categorías de esta oferta. Actualiza tus categorías y tarifas en tu perfil.',
      );
    }

    return tarifa;
  }

  private verEstado(solicitud: Solicitud, permitidos: EstadoSolicitud[], mensaje: string) {
    if (!permitidos.includes(solicitud.estado)) {
      throw new BadRequestException(mensaje);
    }
  }
}
