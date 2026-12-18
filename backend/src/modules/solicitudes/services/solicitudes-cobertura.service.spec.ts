import { describe, expect, it, jest } from '@jest/globals';
import { DataSource, Repository, type ObjectLiteral } from 'typeorm';
import { Direccion } from '../../direcciones/entities/direccion.entity';
import { PerfilTecnico } from '../../perfiles-tecnico/entities/perfil-tecnico.entity';
import { DisponibilidadTecnico } from '../../perfiles-tecnico/entities/disponibilidad-tecnico.entity';
import { TecnicoCategoria } from '../../perfiles-tecnico/entities/tecnico-categoria.entity';
import { TarifaTecnico } from '../../perfiles-tecnico/entities/tarifa-tecnico.entity';
import { CategoriaServicio } from '../../categorias/entities/categoria-servicio.entity';
import { Usuario, EstadoUsuario, RolUsuario } from '../../usuarios/entities/usuario.entity';
import { Solicitud, EstadoSolicitud } from '../entities/solicitud.entity';
import { SolicitudCategoria } from '../entities/solicitud-categoria.entity';
import { PostulacionSolicitud } from '../entities/postulacion-solicitud.entity';
import { CalificacionTecnico } from '../entities/calificacion-tecnico.entity';
import { mensajeCoberturaDirigida, SolicitudesPostulacionesService } from './solicitudes-postulaciones.service';
import { SolicitudesService } from './solicitudes.service';
import { SolicitudesCalificacionesService } from './solicitudes-calificaciones.service';
import { SolicitudesConsultaService } from './solicitudes-consulta.service';
import { SolicitudesDisponibilidadService } from './solicitudes-disponibilidad.service';
import { SolicitudesNotificacionesService } from './solicitudes-notificaciones.service';

type AsyncMock = jest.Mock<(...args: any[]) => Promise<any>>;

function asyncMock(): AsyncMock {
  return jest.fn<(...args: any[]) => Promise<any>>();
}

function repository<T extends ObjectLiteral>(methods: object = {}) {
  return methods as unknown as Repository<T>;
}

interface OpcionesHarness {
  radioCobertura?: number | null;
  direccion?: Direccion | null;
  tecnico?: Usuario | null;
}

function crearHarness({
  radioCobertura = 5,
  direccion = { latitud: 0, longitud: 0 } as Direccion | null,
  tecnico = {
    id: 'tecnico-1',
    rol: RolUsuario.TECNICO,
    estado: EstadoUsuario.ACTIVO,
  } as Usuario | null,
}: OpcionesHarness = {}) {
  const solicitudRepository = repository<Solicitud>({
    findOneBy: asyncMock().mockResolvedValue(null),
    save: asyncMock(),
    update: asyncMock().mockResolvedValue(undefined),
  });
  const solicitudCategoriaRepository = repository<SolicitudCategoria>({
    insert: asyncMock().mockResolvedValue(undefined),
  });
  const usuarioRepository = repository<Usuario>({
    find: asyncMock().mockResolvedValue([]),
    findOneBy: asyncMock().mockImplementation(async () => tecnico),
  });
  const perfilRepository = repository<PerfilTecnico>({
    findOneBy: asyncMock().mockResolvedValue({
      usuario_id: 'tecnico-1',
      radio_cobertura_km: radioCobertura,
    } as PerfilTecnico),
  });
  const direccionRepository = repository<Direccion>({
    findOne: asyncMock().mockResolvedValue(direccion),
  });
  const categoriasRepository = repository<CategoriaServicio>({
    find: asyncMock().mockResolvedValue([{ id: 'categoria-1', nombre: 'Plomería' }]),
    findOne: asyncMock(),
    save: asyncMock(),
    create: jest.fn((value) => value),
  });
  const tecnicoCategoriasRepository = repository<TecnicoCategoria>({
    findOneBy: asyncMock().mockResolvedValue({ tecnico_id: 'tecnico-1' }),
  });
  const tarifasRepository = repository<TarifaTecnico>({
    findOneBy: asyncMock().mockResolvedValue({
      tecnico_id: 'tecnico-1',
      categoria_id: 'categoria-1',
      tipo_servicio: 'Reparación',
      unidad_cobro: 'por_visita',
      precio: 30,
      negociable: true,
    }),
  });
  const postulacionesService = new SolicitudesPostulacionesService(
    solicitudRepository,
    repository<PostulacionSolicitud>(),
    solicitudCategoriaRepository,
    tarifasRepository,
    perfilRepository,
    direccionRepository,
    {} as DataSource,
    {} as SolicitudesConsultaService,
    {} as SolicitudesNotificacionesService,
  );
  const service = new SolicitudesService(
    solicitudRepository,
    solicitudCategoriaRepository,
    usuarioRepository,
    perfilRepository,
    repository<DisponibilidadTecnico>(),
    {} as SolicitudesDisponibilidadService,
    {} as SolicitudesNotificacionesService,
    {} as SolicitudesConsultaService,
    postulacionesService,
    {} as SolicitudesCalificacionesService,
    categoriasRepository,
    tecnicoCategoriasRepository,
    tarifasRepository,
  );

  return { service, solicitudRepository };
}

describe('SolicitudesService verificar cobertura', () => {
  it('devuelve ok y expone la distancia redondeada a un decimal', async () => {
    const { service } = crearHarness();

    await expect(service.verificarCobertura('tecnico-1', 0, 0.01)).resolves.toEqual({
      cubre: true,
      motivo: 'ok',
      distancia_km: 1.1,
      radio_km: 5,
    });
  });

  it('devuelve sin_radio y oculta el radio', async () => {
    const { service } = crearHarness({ radioCobertura: null });

    await expect(service.verificarCobertura('tecnico-1', 0, 0)).resolves.toEqual({
      cubre: false,
      motivo: 'sin_radio',
      distancia_km: null,
      radio_km: null,
    });
  });

  it('devuelve sin_direccion cuando no hay dirección principal', async () => {
    const { service } = crearHarness({ direccion: null });

    await expect(service.verificarCobertura('tecnico-1', 0, 0)).resolves.toEqual({
      cubre: false,
      motivo: 'sin_direccion',
      distancia_km: null,
      radio_km: null,
    });
  });

  it('devuelve sin_coordenadas cuando la dirección del técnico no tiene coordenadas', async () => {
    const { service } = crearHarness({
      direccion: { latitud: null, longitud: 0 } as unknown as Direccion,
    });

    await expect(service.verificarCobertura('tecnico-1', 0, 0)).resolves.toEqual({
      cubre: false,
      motivo: 'sin_coordenadas',
      distancia_km: null,
      radio_km: null,
    });
  });

  it('devuelve fuera_de_rango con distancia y radio a un decimal', async () => {
    const { service } = crearHarness({ radioCobertura: 3.2 });

    await expect(service.verificarCobertura('tecnico-1', 0, 0.03)).resolves.toEqual({
      cubre: false,
      motivo: 'fuera_de_rango',
      distancia_km: 3.3,
      radio_km: 3.2,
    });
  });

  it('devuelve tecnico_inactivo cuando el técnico no existe o está inactivo', async () => {
    const { service } = crearHarness({ tecnico: null });

    await expect(service.verificarCobertura('tecnico-1', 0, 0)).resolves.toEqual({
      cubre: false,
      motivo: 'tecnico_inactivo',
      distancia_km: null,
      radio_km: null,
    });
  });

  it('usa en crear() el mismo motivo y texto que la verificación fuera de rango', async () => {
    const { service, solicitudRepository } = crearHarness({ radioCobertura: 3.2 });
    const resultadoEndpoint = await service.verificarCobertura('tecnico-1', 0, 0.03);
    const mensajeEsperado = mensajeCoberturaDirigida(resultadoEndpoint);

    expect(resultadoEndpoint.motivo).toBe('fuera_de_rango');
    await expect(
      service.crear('cliente-1', {
        tecnico_id: 'tecnico-1',
        descripcion: 'Reparar una fuga en la cocina',
        categoria_ids: ['categoria-1'],
        tipos_servicio: ['Reparación'],
        tipos_servicio_por_categoria: { 'categoria-1': ['Reparación'] },
        direccion_latitud: 0,
        direccion_longitud: 0.03,
      }),
    ).rejects.toThrow(mensajeEsperado);
    expect(solicitudRepository.save).not.toHaveBeenCalled();
  });
});
