import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { CategoriaServicio } from '../../categorias/entities/categoria-servicio.entity';
import { CalificacionTecnico } from '../../solicitudes/entities/calificacion-tecnico.entity';
import { EstadoSolicitud, Solicitud } from '../../solicitudes/entities/solicitud.entity';
import { Usuario, RolUsuario } from '../../usuarios/entities/usuario.entity';
import { ReportesFiltrosDto } from '../dtos/reportes-filtros.dto';

const ZONA_HORARIA = 'America/Guayaquil';

interface ConteoRaw {
  clave: string;
  total: string | number;
}

interface ResumenRaw {
  total: string | number;
  completadas: string | number;
  calificacion_promedio: string | number | null;
}

interface TiempoRaw {
  promedio: string | number | null;
  mediana: string | number | null;
  minimo: string | number | null;
  maximo: string | number | null;
  excluidas: string | number;
}

function numero(valor: string | number | null | undefined): number {
  return Number(valor ?? 0);
}

function numeroOpcional(valor: string | number | null | undefined): number | null {
  return valor === null || valor === undefined ? null : Number(valor);
}

@Injectable()
export class ReportesService {
  constructor(
    @InjectRepository(Solicitud)
    private readonly solicitudesRepository: Repository<Solicitud>,
    @InjectRepository(Usuario)
    private readonly usuariosRepository: Repository<Usuario>,
    @InjectRepository(CalificacionTecnico)
    private readonly calificacionesRepository: Repository<CalificacionTecnico>,
  ) {}

  async obtenerResumen(filtros: ReportesFiltrosDto) {
    const [usuarios, estados, resumen] = await Promise.all([
      this.usuariosRepository
        .createQueryBuilder('usuario')
        .select('usuario.rol', 'clave')
        .addSelect('COUNT(usuario.id)', 'total')
        .groupBy('usuario.rol')
        .getRawMany<ConteoRaw>(),
      this.solicitudesRepository
        .createQueryBuilder('s')
        .select('s.estado', 'clave')
        .addSelect('COUNT(s.id)', 'total')
        .groupBy('s.estado')
        .orderBy('s.estado', 'ASC')
        .where(this.periodoSql('s'))
        .setParameters(this.parametrosPeriodo(filtros))
        .getRawMany<ConteoRaw>(),
      this.solicitudesRepository
        .createQueryBuilder('s')
        .leftJoin(CalificacionTecnico, 'calificacion', 'calificacion.solicitud_id = s.id')
        .select('COUNT(s.id)', 'total')
        .addSelect(
          `COUNT(s.id) FILTER (WHERE s.estado = '${EstadoSolicitud.COMPLETADA}')`,
          'completadas',
        )
        .addSelect('AVG(calificacion.calificacion)', 'calificacion_promedio')
        .where(this.periodoSql('s'))
        .setParameters(this.parametrosPeriodo(filtros))
        .getRawOne<ResumenRaw>(),
    ]);

    const usuariosPorRol = Object.values(RolUsuario).reduce(
      (conteos, rol) => {
        conteos[rol] = numero(usuarios.find((fila) => fila.clave === rol)?.total);
        return conteos;
      },
      {} as Record<RolUsuario, number>,
    );
    const solicitudesPorEstado = Object.values(EstadoSolicitud).map((estado) => ({
      estado,
      total: numero(estados.find((fila) => fila.clave === estado)?.total),
    }));
    const total = numero(resumen?.total);
    const completadas = numero(resumen?.completadas);

    return {
      usuariosPorRol,
      solicitudesPorEstado,
      totalSolicitudes: total,
      totalCompletadas: completadas,
      calificacionPromedio: numeroOpcional(resumen?.calificacion_promedio),
      porcentajeCompletadas: total === 0 ? 0 : (completadas / total) * 100,
    };
  }

  async listarSolicitudes(filtros: ReportesFiltrosDto) {
    const query = this.solicitudesRepository
      .createQueryBuilder('s')
      .innerJoin(Usuario, 'cliente', 'cliente.id = s.cliente_id')
      .leftJoin(Usuario, 'tecnico', 'tecnico.id = s.tecnico_id')
      .leftJoin('solicitudes_categorias', 'sc', 'sc.solicitud_id = s.id')
      .leftJoin(CategoriaServicio, 'categoria', 'categoria.id = sc.categoria_id')
      .leftJoin(CalificacionTecnico, 'calificacion', 'calificacion.solicitud_id = s.id')
      .select('s.id', 'id')
      .addSelect('s.fecha_solicitud', 'fecha')
      .addSelect("STRING_AGG(DISTINCT categoria.nombre, ', ' ORDER BY categoria.nombre)", 'categoria')
      .addSelect('s.estado', 'estado')
      .addSelect("CONCAT_WS(' ', cliente.nombres, cliente.apellidos)", 'cliente')
      .addSelect("CONCAT_WS(' ', tecnico.nombres, tecnico.apellidos)", 'tecnico')
      .addSelect('calificacion.calificacion', 'calificacion')
      .groupBy('s.id')
      .addGroupBy('cliente.nombres')
      .addGroupBy('cliente.apellidos')
      .addGroupBy('tecnico.nombres')
      .addGroupBy('tecnico.apellidos')
      .addGroupBy('calificacion.calificacion')
      .orderBy('s.fecha_solicitud', 'DESC');

    this.aplicarFiltrosSolicitudes(query, filtros, true, true);

    const solicitudes = await query.getRawMany<{
      id: string;
      fecha: Date;
      categoria: string | null;
      estado: EstadoSolicitud;
      cliente: string;
      tecnico: string | null;
      calificacion: string | number | null;
    }>();
    return {
      data: solicitudes.map((solicitud) => ({
        ...solicitud,
        calificacion: numeroOpcional(solicitud.calificacion),
      })),
      total: solicitudes.length,
    };
  }

  async obtenerDemandaPorCategoria(filtros: ReportesFiltrosDto) {
    const query = this.solicitudesRepository
      .createQueryBuilder('s')
      .innerJoin('solicitudes_categorias', 'sc', 'sc.solicitud_id = s.id')
      .innerJoin(CategoriaServicio, 'categoria', 'categoria.id = sc.categoria_id')
      .select('categoria.id', 'categoriaId')
      .addSelect('categoria.nombre', 'categoria')
      .addSelect('COUNT(sc.id)', 'total')
      .addSelect(
        'COUNT(sc.id) * 100.0 / NULLIF(SUM(COUNT(sc.id)) OVER (), 0)',
        'porcentaje',
      )
      .groupBy('categoria.id')
      .addGroupBy('categoria.nombre')
      .orderBy('COUNT(sc.id)', 'DESC')
      .addOrderBy('categoria.nombre', 'ASC');
    this.aplicarPeriodo(query, filtros);

    const filas = await query.getRawMany<{
      categoriaId: string;
      categoria: string;
      total: string | number;
      porcentaje: string | number;
    }>();
    return filas.map((fila) => ({
      categoriaId: fila.categoriaId,
      categoria: fila.categoria,
      total: numero(fila.total),
      porcentaje: numero(fila.porcentaje),
    }));
  }

  async obtenerTiemposServicio(filtros: ReportesFiltrosDto) {
    const [publicacionAceptacion, aceptacionLlegada] = await Promise.all([
      this.estadisticasTiempo(
        filtros,
        's.fecha_solicitud',
        's.fecha_aceptacion',
        's.fecha_aceptacion IS NULL OR s.fecha_solicitud IS NULL',
      ),
      this.estadisticasTiempo(
        filtros,
        's.fecha_aceptacion',
        's.fecha_llegada_tecnico',
        's.fecha_aceptacion IS NULL OR s.fecha_llegada_tecnico IS NULL',
      ),
    ]);

    return {
      publicacionAceptacion,
      aceptacionLlegada,
      nota:
        'La llegada corresponde al registro de llegada del técnico con la hora del servidor; no mide el tiempo de desplazamiento.',
    };
  }

  private async estadisticasTiempo(
    filtros: ReportesFiltrosDto,
    inicio: string,
    fin: string,
    condicionExclusion: string,
  ) {
    const duracionMinutos = `EXTRACT(EPOCH FROM (${fin} - ${inicio})) / 60.0`;
    const completos = `(${inicio} IS NOT NULL AND ${fin} IS NOT NULL)`;
    const fila = await this.solicitudesRepository
      .createQueryBuilder('s')
      .select(`ROUND(AVG(${duracionMinutos}) FILTER (WHERE ${completos}), 2)`, 'promedio')
      .addSelect(
        `ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY ${duracionMinutos}) FILTER (WHERE ${completos}))::numeric, 2)`,
        'mediana',
      )
      .addSelect(`ROUND(MIN(${duracionMinutos}) FILTER (WHERE ${completos}), 2)`, 'minimo')
      .addSelect(`ROUND(MAX(${duracionMinutos}) FILTER (WHERE ${completos}), 2)`, 'maximo')
      .addSelect(`COUNT(*) FILTER (WHERE ${condicionExclusion})`, 'excluidas')
      .where(this.periodoSql('s'))
      .setParameters(this.parametrosPeriodo(filtros))
      .getRawOne<TiempoRaw>();

    return {
      promedioMinutos: numeroOpcional(fila?.promedio),
      medianaMinutos: numeroOpcional(fila?.mediana),
      minimoMinutos: numeroOpcional(fila?.minimo),
      maximoMinutos: numeroOpcional(fila?.maximo),
      excluidas: numero(fila?.excluidas),
    };
  }

  private periodoSql(alias: string) {
    return [
      `(CAST(:desde AS date) IS NULL OR (${alias}.fecha_solicitud AT TIME ZONE '${ZONA_HORARIA}')::date >= CAST(:desde AS date))`,
      `(CAST(:hasta AS date) IS NULL OR (${alias}.fecha_solicitud AT TIME ZONE '${ZONA_HORARIA}')::date <= CAST(:hasta AS date))`,
    ].join(' AND ');
  }

  private parametrosPeriodo(filtros: ReportesFiltrosDto) {
    return { desde: filtros.desde ?? null, hasta: filtros.hasta ?? null };
  }

  private aplicarPeriodo(
    query: SelectQueryBuilder<Solicitud>,
    filtros: ReportesFiltrosDto,
  ) {
    query
      .where(this.periodoSql('s'))
      .setParameters(this.parametrosPeriodo(filtros));
  }

  private aplicarFiltrosSolicitudes(
    query: SelectQueryBuilder<Solicitud>,
    filtros: ReportesFiltrosDto,
    categoria: boolean,
    estado: boolean,
  ) {
    this.aplicarPeriodo(query, filtros);
    if (categoria && filtros.categoria) {
      query.andWhere(
        'EXISTS (SELECT 1 FROM solicitudes_categorias sc_filtro WHERE sc_filtro.solicitud_id = s.id AND sc_filtro.categoria_id = :categoria)',
        { categoria: filtros.categoria },
      );
    }
    if (estado && filtros.estado) {
      query.andWhere('s.estado = :estado', { estado: filtros.estado });
    }
  }
}
