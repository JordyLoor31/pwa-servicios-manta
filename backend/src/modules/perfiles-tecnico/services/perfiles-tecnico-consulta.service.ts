import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PerfilTecnico } from '../entities/perfil-tecnico.entity';
import { CategoriaServicio } from '../../categorias/entities/categoria-servicio.entity';
import { Direccion } from '../../direcciones/entities/direccion.entity';
import { TarifaTecnico } from '../entities/tarifa-tecnico.entity';
import { TecnicoCategoria } from '../entities/tecnico-categoria.entity';
import { Usuario, EstadoUsuario, RolUsuario } from '../../usuarios/entities/usuario.entity';
import { CertificacionTecnico, EstadoCertificacion } from '../entities/certificacion-tecnico.entity';
import { CalificacionTecnico } from '../../solicitudes/entities/calificacion-tecnico.entity';
import { EstadoSolicitud, Solicitud } from '../../solicitudes/entities/solicitud.entity';
import {
  ExplorarTecnicosDto,
  OrdenExplorarTecnicos,
} from '../dtos/explorar-tecnicos.dto';
import { calcularDistanciaKm } from '../../solicitudes/utils/geo';
import { PerfilesTecnicoCategoriasService } from './perfiles-tecnico-categorias.service';
import { PerfilesTecnicoCertificacionesService } from './perfiles-tecnico-certificaciones.service';
import { PerfilesTecnicoTarifasService } from './perfiles-tecnico-tarifas.service';
import { toDirectorio, toPublic } from './perfiles-tecnico.helpers';

@Injectable()
export class PerfilesTecnicoConsultaService {
  constructor(
    @InjectRepository(PerfilTecnico)
    private readonly perfilesRepository: Repository<PerfilTecnico>,
    @InjectRepository(Usuario)
    private readonly usuariosRepository: Repository<Usuario>,
    @InjectRepository(CalificacionTecnico)
    private readonly calificacionesRepository: Repository<CalificacionTecnico>,
    @InjectRepository(Solicitud)
    private readonly solicitudesRepository: Repository<Solicitud>,
    private readonly categoriasService: PerfilesTecnicoCategoriasService,
    private readonly certificacionesService: PerfilesTecnicoCertificacionesService,
    private readonly tarifasService: PerfilesTecnicoTarifasService,
  ) {}

  async directorioPublic() {
    const filas = await this.perfilesRepository
      .createQueryBuilder('p')
      .innerJoin(Usuario, 'u', 'u.id = p.usuario_id')
      .select([
        'u.id AS id',
        'u.nombres AS nombres',
        'u.apellidos AS apellidos',
        'p.verificado AS verificado',
        'p.calificacion_promedio AS calificacion_promedio',
        'p.total_servicios_completados AS total_servicios_completados',
      ])
      .where('u.estado = :activo', { activo: EstadoUsuario.ACTIVO })
      .orderBy('p.calificacion_promedio', 'DESC')
      .addOrderBy('u.nombres', 'ASC')
      .getRawMany<{
        id: string;
        nombres: string;
        apellidos: string;
        verificado: boolean;
        calificacion_promedio: string | number;
        total_servicios_completados: string | number;
      }>();
    return toDirectorio(filas);
  }

  async explorar(dto: ExplorarTecnicosDto) {
    const consulta = this.perfilesRepository
      .createQueryBuilder('p')
      .innerJoin(Usuario, 'u', 'u.id = p.usuario_id')
      .innerJoin(TecnicoCategoria, 'tc', 'tc.tecnico_id = u.id')
      .innerJoin(
        CategoriaServicio,
        'categoria',
        'categoria.id = tc.categoria_id AND categoria.activa = true',
      )
      .leftJoin(
        (subConsulta) =>
          subConsulta
            .select('calificacion.tecnico_id', 'tecnico_id')
            .addSelect('COUNT(*)', 'total_calificaciones')
            .from(CalificacionTecnico, 'calificacion')
            .groupBy('calificacion.tecnico_id'),
        'conteo_calificaciones',
        'conteo_calificaciones.tecnico_id = u.id',
      )
      .leftJoin(
        Direccion,
        'direccion',
        'direccion.usuario_id = u.id AND direccion.es_principal = true',
      )
      .select([
        'u.id AS id',
        'u.nombres AS nombres',
        'u.apellidos AS apellidos',
        'u.avatar_url AS avatar_url',
        'p.verificado AS verificado',
        'p.calificacion_promedio AS calificacion_promedio',
        'p.total_servicios_completados AS total_servicios_completados',
        'p.anios_experiencia AS anios_experiencia',
        'p.radio_cobertura_km AS radio_cobertura_km',
        'direccion.latitud AS latitud',
        'direccion.longitud AS longitud',
        'COALESCE(conteo_calificaciones.total_calificaciones, 0) AS total_calificaciones',
        "jsonb_agg(DISTINCT jsonb_build_object('id', categoria.id, 'nombre', categoria.nombre, 'icono', categoria.icono)) AS categorias",
      ])
      .addSelect(
        (subConsulta) => {
          const tarifaMinima = subConsulta
            .select('MIN(tarifa.precio)')
            .from(TarifaTecnico, 'tarifa')
            .innerJoin(
              CategoriaServicio,
              'categoria_tarifa',
              'categoria_tarifa.id = tarifa.categoria_id AND categoria_tarifa.activa = true',
            )
            .where('tarifa.tecnico_id = u.id');
          if (dto.categoria_id) {
            tarifaMinima.andWhere('tarifa.categoria_id = :categoriaId');
          }
          return tarifaMinima;
        },
        'tarifa_desde',
      )
      .where('u.rol = :rol', { rol: RolUsuario.TECNICO })
      .andWhere('u.estado = :estado', { estado: EstadoUsuario.ACTIVO })
      .groupBy('u.id')
      .addGroupBy('u.nombres')
      .addGroupBy('u.apellidos')
      .addGroupBy('u.avatar_url')
      .addGroupBy('p.verificado')
      .addGroupBy('p.calificacion_promedio')
      .addGroupBy('p.total_servicios_completados')
      .addGroupBy('p.anios_experiencia')
      .addGroupBy('p.radio_cobertura_km')
      .addGroupBy('direccion.latitud')
      .addGroupBy('direccion.longitud')
      .addGroupBy('conteo_calificaciones.total_calificaciones');

    if (dto.categoria_id) {
      consulta
        .andWhere(
          `EXISTS (
            SELECT 1
            FROM tecnico_categoria tc_filtro
            INNER JOIN categorias_servicio categoria_filtro
              ON categoria_filtro.id = tc_filtro.categoria_id
            WHERE tc_filtro.tecnico_id = u.id
              AND tc_filtro.categoria_id = :categoriaId
              AND categoria_filtro.activa = true
          )`,
          { categoriaId: dto.categoria_id },
        )
        .setParameter('categoriaId', dto.categoria_id);
    }
    if (dto.calificacion_min !== undefined) {
      consulta.andWhere('p.calificacion_promedio >= :calificacionMin', {
        calificacionMin: dto.calificacion_min,
      });
    }
    if (dto.verificado !== undefined) {
      consulta.andWhere('p.verificado = :verificado', { verificado: dto.verificado });
    }
    if (dto.q?.trim()) {
      consulta.andWhere('(u.nombres ILIKE :q OR u.apellidos ILIKE :q)', {
        q: `%${dto.q.trim()}%`,
      });
    }

    const filas = await consulta.getRawMany<{
      id: string;
      nombres: string;
      apellidos: string;
      avatar_url: string | null;
      verificado: boolean;
      calificacion_promedio: string | number;
      total_calificaciones: string | number;
      total_servicios_completados: string | number;
      anios_experiencia: string | number | null;
      radio_cobertura_km: string | number | null;
      categorias: { id: string; nombre: string; icono: string | null }[];
      tarifa_desde: string | number | null;
      latitud: string | number | null;
      longitud: string | number | null;
    }>();
    const tecnicos = filas.map((fila) => {
      const radioCobertura =
        fila.radio_cobertura_km === null ? null : Number(fila.radio_cobertura_km);
      const distancia =
        dto.lat === undefined ||
        dto.lng === undefined ||
        fila.latitud === null ||
        fila.longitud === null
          ? null
          : calcularDistanciaKm(dto.lat, dto.lng, fila.latitud, fila.longitud);
      return {
        id: fila.id,
        nombres: fila.nombres,
        apellidos: fila.apellidos,
        avatar_url: fila.avatar_url,
        verificado: fila.verificado,
        calificacion_promedio: Number(fila.calificacion_promedio),
        total_calificaciones: Number(fila.total_calificaciones),
        total_servicios_completados: Number(fila.total_servicios_completados),
        anios_experiencia:
          fila.anios_experiencia === null ? null : Number(fila.anios_experiencia),
        radio_cobertura_km: radioCobertura,
        categorias: fila.categorias,
        tarifa_desde: fila.tarifa_desde === null ? null : Number(fila.tarifa_desde),
        distancia_km: distancia,
        cubre:
          distancia === null || radioCobertura === null
            ? null
            : distancia <= radioCobertura,
      };
    });

    const orden = dto.orden ?? (
      dto.lat !== undefined && dto.lng !== undefined
        ? OrdenExplorarTecnicos.CERCANIA
        : OrdenExplorarTecnicos.CALIFICACION
    );
    if (orden === OrdenExplorarTecnicos.CERCANIA) {
      tecnicos.sort((a, b) => {
        if (a.distancia_km === null) return b.distancia_km === null ? 0 : 1;
        if (b.distancia_km === null) return -1;
        return a.distancia_km - b.distancia_km || a.nombres.localeCompare(b.nombres, 'es');
      });
    } else if (orden === OrdenExplorarTecnicos.TARIFA) {
      tecnicos.sort((a, b) => {
        if (a.tarifa_desde === null) return b.tarifa_desde === null ? 0 : 1;
        if (b.tarifa_desde === null) return -1;
        return a.tarifa_desde - b.tarifa_desde || a.nombres.localeCompare(b.nombres, 'es');
      });
    } else {
      tecnicos.sort(
        (a, b) =>
          b.calificacion_promedio - a.calificacion_promedio ||
          b.total_calificaciones - a.total_calificaciones ||
          a.nombres.localeCompare(b.nombres, 'es'),
      );
    }

    const page = dto.page ?? 1;
    const limit = dto.limit ?? 12;
    const start = (page - 1) * limit;
    return {
      data: tecnicos.slice(start, start + limit),
      total: tecnicos.length,
      page,
      limit,
    };
  }

  async listarTecnicosAdmin(page: number, limit: number, busqueda?: string) {
    const qb = this.perfilesRepository
      .createQueryBuilder('p')
      .innerJoin(Usuario, 'u', 'u.id = p.usuario_id')
      .select([
        'u.id AS id',
        'u.nombres AS nombres',
        'u.apellidos AS apellidos',
        'u.email AS email',
        'u.telefono AS telefono',
        'u.estado AS usuario_estado',
        'u.fecha_registro AS fecha_registro',
        'p.verificado AS verificado',
        'p.fecha_verificacion AS fecha_verificacion',
        'p.biografia AS biografia',
        'p.anios_experiencia AS anios_experiencia',
        'p.radio_cobertura_km AS radio_cobertura_km',
        'p.calificacion_promedio AS calificacion_promedio',
        'p.total_servicios_completados AS total_servicios_completados',
      ]);
    if (busqueda) {
      qb.andWhere(
        '(u.nombres ILIKE :q OR u.apellidos ILIKE :q OR u.email ILIKE :q)',
        { q: `%${busqueda}%` },
      );
    }
    const total = await qb.getCount();
    const filas = await qb
      .orderBy('u.fecha_registro', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getRawMany();
    return {
      data: filas.map((fila) => ({
        ...fila,
        calificacion_promedio: Number(fila.calificacion_promedio),
        radio_cobertura_km: fila.radio_cobertura_km === null ? null : Number(fila.radio_cobertura_km),
      })),
      total,
      page,
      limit,
    };
  }

  async detalleTecnicoAdmin(usuarioId: string) {
    const [perfil, categorias, certificaciones] = await Promise.all([
      this.findOne(usuarioId),
      this.categoriasService.obtenerCategorias(usuarioId),
      this.certificacionesService.obtenerCertificaciones(usuarioId),
    ]);
    return { perfil, categorias, certificaciones };
  }

  async findOne(usuarioId: string) {
    const perfil = await this.perfilesRepository.findOneBy({ usuario_id: usuarioId });
    if (!perfil) {
      throw new NotFoundException(`Perfil técnico del usuario ${usuarioId} no encontrado`);
    }
    return perfil;
  }

  async findOnePublic(usuarioId: string) {
    return toPublic(await this.findOne(usuarioId));
  }

  async perfilPublico(usuarioId: string) {
    const usuario = await this.usuariosRepository.findOne({
      where: { id: usuarioId },
      select: {
        id: true,
        nombres: true,
        apellidos: true,
        avatar_url: true,
        rol: true,
        estado: true,
      },
    });
    if (
      !usuario ||
      usuario.rol !== RolUsuario.TECNICO ||
      usuario.estado !== EstadoUsuario.ACTIVO
    ) {
      throw new NotFoundException('Técnico no encontrado');
    }

    const [
      perfil,
      categorias,
      tarifas,
      certificaciones,
      calificaciones,
      totalCalificaciones,
      totalInasistenciasConfirmadas,
    ] =
      await Promise.all([
        this.findOne(usuarioId),
        this.categoriasService.obtenerCategorias(usuarioId),
        this.tarifasService.obtenerTarifas(usuarioId),
        this.certificacionesService.obtenerCertificaciones(usuarioId),
        this.obtenerCalificaciones(usuarioId),
        this.calificacionesRepository.count({ where: { tecnico_id: usuarioId } }),
        this.solicitudesRepository.count({
          where: {
            tecnico_id: usuarioId,
            estado_reporte_no_llegada: 'confirmada',
            estado: EstadoSolicitud.CANCELADA,
          },
        }),
      ]);

    const nombrePorCategoria = new Map(categorias.map((categoria) => [categoria.id, categoria.nombre]));

    return {
      usuario: {
        id: usuario.id,
        nombres: usuario.nombres,
        apellidos: usuario.apellidos,
        avatar_url: usuario.avatar_url,
      },
      perfil: {
        biografia: perfil.biografia,
        anios_experiencia: perfil.anios_experiencia,
        radio_cobertura_km: perfil.radio_cobertura_km,
        verificado: perfil.verificado,
        calificacion_promedio: perfil.calificacion_promedio,
        total_servicios_completados: perfil.total_servicios_completados,
        total_inasistencias_confirmadas: totalInasistenciasConfirmadas,
      },
      categorias: categorias.map((categoria) => ({
        id: categoria.id,
        nombre: categoria.nombre,
        icono: categoria.icono,
      })),
      tarifas: tarifas.map((tarifa) => ({
        id: tarifa.id,
        categoria_id: tarifa.categoria_id,
        categoria_nombre: nombrePorCategoria.get(tarifa.categoria_id) ?? null,
        precio: tarifa.precio,
        unidad_cobro: tarifa.unidad_cobro,
        tipo_servicio: tarifa.tipo_servicio,
        negociable: tarifa.negociable,
      })),
      certificaciones: certificaciones
        .filter((certificacion) => certificacion.estado === EstadoCertificacion.APROBADA)
        .map((certificacion) => this.toCertificacionPublica(certificacion)),
      calificaciones,
      total_calificaciones: totalCalificaciones,
    };
  }

  private toCertificacionPublica(certificacion: CertificacionTecnico) {
    return {
      tipo_documento: certificacion.tipo_documento,
      estado: certificacion.estado,
      fecha_revision: certificacion.fecha_revision,
    };
  }

  private async obtenerCalificaciones(tecnicoId: string) {
    const filas = await this.calificacionesRepository
      .createQueryBuilder('calificacion')
      .innerJoin(Usuario, 'cliente', 'cliente.id = calificacion.cliente_id')
      .select([
        'calificacion.id AS id',
        'calificacion.calificacion AS calificacion',
        'calificacion.comentario AS comentario',
        'calificacion.fecha_creacion AS fecha_creacion',
        'cliente.nombres AS cliente_nombres',
        'cliente.apellidos AS cliente_apellidos',
      ])
      .where('calificacion.tecnico_id = :tecnicoId', { tecnicoId })
      .orderBy('calificacion.fecha_creacion', 'DESC')
      .limit(20)
      .getRawMany<{
        id: string;
        calificacion: string | number;
        comentario: string | null;
        fecha_creacion: Date;
        cliente_nombres: string;
        cliente_apellidos: string;
      }>();

    return filas.map((fila) => ({
      id: fila.id,
      calificacion: Number(fila.calificacion),
      comentario: fila.comentario,
      fecha_creacion: fila.fecha_creacion,
      cliente: {
        nombres: fila.cliente_nombres,
        apellidos: fila.cliente_apellidos,
      },
    }));
  }
}
