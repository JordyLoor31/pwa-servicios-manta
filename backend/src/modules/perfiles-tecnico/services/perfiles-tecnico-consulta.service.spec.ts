import { describe, expect, it, jest } from '@jest/globals';
import { Repository, type ObjectLiteral } from 'typeorm';
import { CalificacionTecnico } from '../../solicitudes/entities/calificacion-tecnico.entity';
import { Solicitud } from '../../solicitudes/entities/solicitud.entity';
import { Usuario } from '../../usuarios/entities/usuario.entity';
import { ExplorarTecnicosDto, OrdenExplorarTecnicos } from '../dtos/explorar-tecnicos.dto';
import { PerfilTecnico } from '../entities/perfil-tecnico.entity';
import { PerfilesTecnicoConsultaService } from './perfiles-tecnico-consulta.service';
import { abreviarNombreCliente } from './perfiles-tecnico.helpers';
import { PerfilesTecnicoCategoriasService } from './perfiles-tecnico-categorias.service';
import { PerfilesTecnicoCertificacionesService } from './perfiles-tecnico-certificaciones.service';
import { PerfilesTecnicoTarifasService } from './perfiles-tecnico-tarifas.service';

type AsyncMock = jest.Mock<(...args: any[]) => Promise<any>>;

interface FilaExplorar {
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
}

function asyncMock(): AsyncMock {
  return jest.fn<(...args: any[]) => Promise<any>>();
}

function repository<T extends ObjectLiteral>(methods: object = {}) {
  return methods as unknown as Repository<T>;
}

function fila(overrides: Partial<FilaExplorar> = {}): FilaExplorar {
  return {
    id: 'tecnico-1',
    nombres: 'Ana',
    apellidos: 'Paz',
    avatar_url: null,
    verificado: false,
    calificacion_promedio: 0,
    total_calificaciones: 0,
    total_servicios_completados: 0,
    anios_experiencia: null,
    radio_cobertura_km: null,
    categorias: [{ id: 'categoria-1', nombre: 'Plomería', icono: 'pi pi-wrench' }],
    tarifa_desde: null,
    latitud: null,
    longitud: null,
    ...overrides,
  };
}

function createService(filas: FilaExplorar[]) {
  const query = {
    innerJoin: jest.fn().mockReturnThis(),
    leftJoin: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    addGroupBy: jest.fn().mockReturnThis(),
    setParameter: jest.fn().mockReturnThis(),
    getRawMany: asyncMock().mockResolvedValue(filas),
  };
  const service = new PerfilesTecnicoConsultaService(
    repository<PerfilTecnico>({ createQueryBuilder: jest.fn().mockReturnValue(query) }),
    repository<Usuario>(),
    repository<CalificacionTecnico>(),
    repository<Solicitud>(),
    {} as PerfilesTecnicoCategoriasService,
    {} as PerfilesTecnicoCertificacionesService,
    {} as PerfilesTecnicoTarifasService,
  );
  return { service, query };
}

describe('PerfilesTecnicoConsultaService explorar', () => {
  it('applies category, rating, verification and name filters in the database query', async () => {
    const { service, query } = createService([fila()]);
    const filtros = Object.assign(new ExplorarTecnicosDto(), {
      categoria_id: 'categoria-1',
      calificacion_min: 4.5,
      verificado: false,
      q: 'Ana',
    });

    await service.explorar(filtros);

    const condiciones = query.andWhere.mock.calls.map(([condicion]) => String(condicion));
    expect(condiciones.some((condicion) => condicion.includes('EXISTS'))).toBe(true);
    expect(condiciones).toContain('p.calificacion_promedio >= :calificacionMin');
    expect(condiciones).toContain('p.verificado = :verificado');
    expect(condiciones).toContain('(u.nombres ILIKE :q OR u.apellidos ILIKE :q)');
  });

  it('orders by rating, then review count, and paginates after sorting', async () => {
    const { service } = createService([
      fila({ id: 'tecnico-a', nombres: 'Ana', calificacion_promedio: 4.8, total_calificaciones: 2 }),
      fila({ id: 'tecnico-b', nombres: 'Beto', calificacion_promedio: 4.8, total_calificaciones: 5 }),
      fila({ id: 'tecnico-c', nombres: 'Caro', calificacion_promedio: 3.9, total_calificaciones: 20 }),
    ]);

    const resultado = await service.explorar(
      Object.assign(new ExplorarTecnicosDto(), { page: 2, limit: 1 }),
    );

    expect(resultado.total).toBe(3);
    expect(resultado.data.map((tecnico) => tecnico.id)).toEqual(['tecnico-a']);
    expect(resultado.page).toBe(2);
    expect(resultado.limit).toBe(1);
  });

  it('orders by tariff with missing prices at the end', async () => {
    const { service } = createService([
      fila({ id: 'sin-tarifa', nombres: 'Caro', tarifa_desde: null }),
      fila({ id: 'tarifa-alta', nombres: 'Beto', tarifa_desde: 30 }),
      fila({ id: 'tarifa-baja', nombres: 'Ana', tarifa_desde: 10 }),
    ]);

    const resultado = await service.explorar(
      Object.assign(new ExplorarTecnicosDto(), { orden: OrdenExplorarTecnicos.TARIFA }),
    );

    expect(resultado.data.map((tecnico) => tecnico.id)).toEqual([
      'tarifa-baja',
      'tarifa-alta',
      'sin-tarifa',
    ]);
  });

  it('sorts by distance, calculates coverage, and never returns exact coordinates', async () => {
    const { service } = createService([
      fila({
        id: 'tecnico-lejos',
        nombres: 'Lejos',
        latitud: -0.9,
        longitud: -80.7,
        radio_cobertura_km: 1,
      }),
      fila({
        id: 'tecnico-cerca',
        nombres: 'Cerca',
        latitud: -0.95,
        longitud: -80.73,
        radio_cobertura_km: 10,
      }),
      fila({ id: 'sin-direccion', nombres: 'Sin dirección' }),
    ]);

    const resultado = await service.explorar(
      Object.assign(new ExplorarTecnicosDto(), { lat: -0.951, lng: -80.731, page: 1, limit: 30 }),
    );

    expect(resultado.data.map((tecnico) => tecnico.id)).toEqual([
      'tecnico-cerca',
      'tecnico-lejos',
      'sin-direccion',
    ]);
    expect(resultado.data[0].distancia_km).toBeGreaterThanOrEqual(0);
    expect(resultado.data[0].cubre).toBe(true);
    expect(resultado.data[1].cubre).toBe(false);
    expect(resultado.data[2].distancia_km).toBeNull();
    expect(resultado.data[2].cubre).toBeNull();
    for (const tecnico of resultado.data) {
      expect(Object.keys(tecnico)).not.toEqual(
        expect.arrayContaining(['email', 'telefono', 'direccion', 'latitud', 'longitud']),
      );
    }
  });

  it('keeps technicians without reviews and preserves the exact public response shape', async () => {
    const { service } = createService([fila()]);

    const resultado = await service.explorar(new ExplorarTecnicosDto());
    const tecnico = resultado.data[0];

    expect(tecnico.total_calificaciones).toBe(0);
    expect(tecnico.distancia_km).toBeNull();
    expect(tecnico.cubre).toBeNull();
    expect(Object.keys(tecnico).sort()).toEqual(
      [
        'id',
        'nombres',
        'apellidos',
        'avatar_url',
        'verificado',
        'calificacion_promedio',
        'total_calificaciones',
        'total_servicios_completados',
        'anios_experiencia',
        'radio_cobertura_km',
        'categorias',
        'tarifa_desde',
        'distancia_km',
        'cubre',
      ].sort(),
    );
    expect(resultado.page).toBe(1);
    expect(resultado.limit).toBe(12);
  });
});

describe('abreviarNombreCliente', () => {
  it('keeps the first name and only the initial of the surname', () => {
    expect(abreviarNombreCliente(' María Elena ', 'Paz Zambrano')).toEqual({
      nombres: 'María',
      apellidos: 'P.',
    });
  });
});
