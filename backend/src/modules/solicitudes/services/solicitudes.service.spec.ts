import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { describe, expect, it, jest } from '@jest/globals';
import { Repository, type ObjectLiteral } from 'typeorm';
import { SolicitudesService } from './solicitudes.service';
import { EstadoSolicitud, Solicitud } from '../entities/solicitud.entity';
import { CalificacionTecnico } from '../entities/calificacion-tecnico.entity';
import { SolicitudesCalificacionesService } from './solicitudes-calificaciones.service';
import { EstadoUsuario, RolUsuario } from '../../usuarios/entities/usuario.entity';
import { PerfilTecnico } from '../../perfiles-tecnico/entities/perfil-tecnico.entity';
import {
  mensajeCoberturaDirigida,
  SolicitudesPostulacionesService,
  type ResultadoCoberturaDirigida,
} from './solicitudes-postulaciones.service';
import { SolicitudesConsultaService } from './solicitudes-consulta.service';
import { EstadoPostulacion, PostulacionSolicitud } from '../entities/postulacion-solicitud.entity';
import { SolicitudCategoria } from '../entities/solicitud-categoria.entity';
import { TarifaTecnico } from '../../perfiles-tecnico/entities/tarifa-tecnico.entity';
import { Direccion } from '../../direcciones/entities/direccion.entity';
import { Usuario } from '../../usuarios/entities/usuario.entity';
import { DisponibilidadTecnico } from '../../perfiles-tecnico/entities/disponibilidad-tecnico.entity';
import { CategoriaServicio } from '../../categorias/entities/categoria-servicio.entity';
import { CrearPostulacionDto } from '../dtos/crear-postulacion.dto';
import type { AuthenticatedUser } from '../../auth/decorators/current-user.decorator';
import { SolicitudesDisponibilidadService } from './solicitudes-disponibilidad.service';
import { SolicitudesNotificacionesService } from './solicitudes-notificaciones.service';

const tecnico: AuthenticatedUser = { id: 'tecnico-1', email: 'tecnico@example.com', rol: RolUsuario.TECNICO };
const cliente: AuthenticatedUser = { id: 'cliente-1', email: 'cliente@example.com', rol: RolUsuario.CLIENTE };

type AsyncMock = jest.Mock<(...args: any[]) => Promise<any>>;

function asyncMock(): AsyncMock {
  return jest.fn<(...args: any[]) => Promise<any>>();
}

function repository<T extends ObjectLiteral>(methods: object = {}) {
  return methods as unknown as Repository<T>;
}

function solicitudConCodigo(overrides: Partial<Solicitud> = {}): Solicitud {
  return {
    id: 'solicitud-1',
    cliente_id: cliente.id,
    tecnico_id: tecnico.id,
    estado: EstadoSolicitud.ACEPTADA,
    codigo_completacion: '1234',
    fecha_expiracion_codigo: new Date(Date.now() + 60_000),
    fecha_llegada_tecnico: new Date(),
    codigo_fallido: false,
    codigo_intentos: 0,
    ...overrides,
  } as Solicitud;
}

function createSolicitudesService() {
  const solicitudesRepository = repository<Solicitud>({
    findOneBy: asyncMock(),
    save: asyncMock(),
    update: asyncMock().mockResolvedValue(undefined),
  });
  const solicitudCategoriasRepository = repository<SolicitudCategoria>({
    insert: asyncMock().mockResolvedValue(undefined),
  });
  const usuariosRepository = repository<Usuario>({
    find: asyncMock().mockResolvedValue([]),
    findOneBy: asyncMock(),
  });
  const perfilesRepository = repository<PerfilTecnico>({
    findOneBy: asyncMock(),
    increment: asyncMock().mockResolvedValue(undefined),
  });
  const categoriasRepository = repository<CategoriaServicio>({
    find: asyncMock().mockResolvedValue([]),
    findOneBy: asyncMock(),
    save: asyncMock(),
    create: jest.fn((value) => value),
  });
  const tecnicoCategoriasRepository = repository({
    findOneBy: asyncMock(),
  });
  const tarifasRepository = repository<TarifaTecnico>({
    findOneBy: asyncMock(),
  });
  const disponibilidadService = { liberarReserva: asyncMock().mockResolvedValue(undefined) };
  const notificacionesService = {
    actualizada: asyncMock().mockResolvedValue(undefined),
    nueva: asyncMock().mockResolvedValue(undefined),
  };
  const consultasService = { detalle: asyncMock().mockResolvedValue({}) };
  const postulacionesService = {
    validarCobertura: asyncMock().mockResolvedValue(undefined),
    resultadoCoberturaDirigida: asyncMock().mockResolvedValue({
      cubre: true,
      motivo: 'ok',
      distancia_km: 0.1,
      radio_km: 1,
    } satisfies ResultadoCoberturaDirigida),
  };
  const service = new SolicitudesService(
    solicitudesRepository,
    solicitudCategoriasRepository,
    usuariosRepository,
    perfilesRepository,
    repository<DisponibilidadTecnico>(),
    disponibilidadService as unknown as SolicitudesDisponibilidadService,
    notificacionesService as unknown as SolicitudesNotificacionesService,
    consultasService as unknown as SolicitudesConsultaService,
    postulacionesService as unknown as SolicitudesPostulacionesService,
    {} as SolicitudesCalificacionesService,
    categoriasRepository,
    tecnicoCategoriasRepository,
    tarifasRepository,
  );
  return {
    service,
    solicitudesRepository,
    solicitudCategoriasRepository,
    usuariosRepository,
    perfilesRepository,
    categoriasRepository,
    tecnicoCategoriasRepository,
    tarifasRepository,
    notificacionesService,
    consultasService,
    postulacionesService,
  };
}

describe('SolicitudesService confirmation code', () => {
  it('generates a four-digit code and resets attempts', async () => {
    const { service, solicitudesRepository } = createSolicitudesService();
    const solicitud = solicitudConCodigo({ estado: EstadoSolicitud.ACEPTADA });
    (solicitudesRepository.findOneBy as AsyncMock).mockResolvedValue(solicitud);

    await service.iniciarCompletacion(solicitud.id, tecnico);

    const update = (solicitudesRepository.update as AsyncMock).mock.calls[0][1] as Partial<Solicitud>;
    expect(update.codigo_completacion).toMatch(/^\d{4}$/);
    expect(update.codigo_intentos).toBe(0);
  });

  it('rejects an expired code and clears it', async () => {
    const { service, solicitudesRepository } = createSolicitudesService();
    const solicitud = solicitudConCodigo({ fecha_expiracion_codigo: new Date(Date.now() - 1) });
    (solicitudesRepository.findOneBy as AsyncMock).mockResolvedValue(solicitud);

    await expect(service.confirmarCompletacion(solicitud.id, '1234', tecnico)).rejects.toThrow(
      'El código ha expirado',
    );
    expect(solicitudesRepository.update).toHaveBeenCalledWith(
      solicitud.id,
      expect.objectContaining({ codigo_completacion: null, codigo_intentos: 0 }),
    );
  });

  it('counts an incorrect code and blocks after three attempts', async () => {
    const { service, solicitudesRepository } = createSolicitudesService();
    const solicitud = solicitudConCodigo({ codigo_intentos: 2 });
    (solicitudesRepository.findOneBy as AsyncMock).mockResolvedValue(solicitud);

    await expect(service.confirmarCompletacion(solicitud.id, '9999', tecnico)).rejects.toThrow(
      'Se agotaron los intentos',
    );
    expect(solicitudesRepository.update).toHaveBeenCalledWith(
      solicitud.id,
      expect.objectContaining({
        codigo_fallido: true,
        codigo_intentos: 3,
        codigo_completacion: null,
        fecha_expiracion_codigo: null,
      }),
    );
  });

  it('completes the service with the correct code', async () => {
    const { service, solicitudesRepository, perfilesRepository } = createSolicitudesService();
    const solicitud = solicitudConCodigo();
    (solicitudesRepository.findOneBy as AsyncMock).mockResolvedValue(solicitud);

    await service.confirmarCompletacion(solicitud.id, '1234', tecnico);

    expect(solicitudesRepository.update).toHaveBeenCalledWith(
      solicitud.id,
      expect.objectContaining({
        estado: EstadoSolicitud.COMPLETADA,
        codigo_completacion: null,
        codigo_intentos: 0,
      }),
    );
    expect(perfilesRepository.increment).toHaveBeenCalled();
  });
});

describe('SolicitudesService arrival and no-show workflow', () => {
  it('requires the assigned technician to register arrival before completing', async () => {
    const { service, solicitudesRepository } = createSolicitudesService();
    const solicitud = solicitudConCodigo({ fecha_llegada_tecnico: null });
    (solicitudesRepository.findOneBy as AsyncMock).mockResolvedValue(solicitud);

    await expect(service.iniciarCompletacion(solicitud.id, tecnico)).rejects.toThrow(
      'Registra tu llegada antes de iniciar la completación',
    );
    expect(solicitudesRepository.update).not.toHaveBeenCalled();
  });

  it('records arrival only once using the server timestamp', async () => {
    const { service, solicitudesRepository } = createSolicitudesService();
    const solicitud = solicitudConCodigo({ fecha_llegada_tecnico: null });
    (solicitudesRepository.findOneBy as AsyncMock).mockResolvedValue(solicitud);
    (solicitudesRepository.update as AsyncMock).mockResolvedValue({ affected: 1 });

    await service.registrarLlegada(solicitud.id, tecnico);

    const [where, changes] = (solicitudesRepository.update as AsyncMock).mock.calls[0];
    expect(where).toEqual(
      expect.objectContaining({ id: solicitud.id, estado: EstadoSolicitud.ACEPTADA }),
    );
    expect(changes).toEqual({ fecha_llegada_tecnico: expect.any(Date) });
  });

  it('does not allow reporting before the 30-minute grace period', async () => {
    const { service, solicitudesRepository } = createSolicitudesService();
    const solicitud = solicitudConCodigo({
      fecha_llegada_tecnico: null,
      fecha_propuesta: '2099-01-01',
      hora_propuesta: '12:00',
    });
    (solicitudesRepository.findOneBy as AsyncMock).mockResolvedValue(solicitud);

    await expect(
      service.reportarNoLlegada(solicitud.id, { motivo: 'No llegó' }, cliente),
    ).rejects.toThrow('Espera 30 minutos');
    expect(solicitudesRepository.update).not.toHaveBeenCalled();
  });

  it('does not create a no-show report after arrival was registered', async () => {
    const { service, solicitudesRepository } = createSolicitudesService();
    const solicitud = solicitudConCodigo({ fecha_llegada_tecnico: new Date() });
    (solicitudesRepository.findOneBy as AsyncMock).mockResolvedValue(solicitud);

    await expect(
      service.reportarNoLlegada(solicitud.id, { motivo: 'No llegó' }, cliente),
    ).rejects.toThrow('registró su llegada');
    expect(solicitudesRepository.update).not.toHaveBeenCalled();
  });

  it('cancels the request and keeps the report pending admin review', async () => {
    const { service, solicitudesRepository } = createSolicitudesService();
    const solicitud = solicitudConCodigo({
      fecha_llegada_tecnico: null,
      fecha_propuesta: '2020-01-01',
      hora_propuesta: '12:00',
    });
    (solicitudesRepository.findOneBy as AsyncMock).mockResolvedValue(solicitud);
    (solicitudesRepository.update as AsyncMock).mockResolvedValue({ affected: 1 });

    await service.reportarNoLlegada(solicitud.id, { motivo: 'No se presentó al servicio' }, cliente);

    expect(solicitudesRepository.update).toHaveBeenCalledWith(
      expect.objectContaining({ id: solicitud.id, estado: EstadoSolicitud.ACEPTADA }),
      expect.objectContaining({
        estado: EstadoSolicitud.CANCELADA,
        estado_reporte_no_llegada: 'pendiente',
        motivo_reporte_no_llegada: 'No se presentó al servicio',
      }),
    );
  });
});

describe('SolicitudesService idempotency', () => {
  it('rejects requests that include more than one category', async () => {
    const { service } = createSolicitudesService();

    await expect(
      service.crear(cliente.id, {
        descripcion: 'Necesito más de un servicio',
        categoria_ids: ['categoria-aire', 'categoria-carpinteria'],
        tipos_servicio: [],
      } as never),
    ).rejects.toThrow(
      'Solo puedes incluir una categoría por solicitud. Crea otra solicitud para servicios de otra categoría.',
    );
  });

  it('returns the existing request when the same key is retried', async () => {
    const { service, solicitudesRepository } = createSolicitudesService();
    const solicitud = solicitudConCodigo({
      id: 'solicitud-existente',
      cliente_id: cliente.id,
      idempotency_key: 'clave-reutilizada',
    });
    (solicitudesRepository.findOneBy as AsyncMock).mockResolvedValue(solicitud);

    const result = await service.crear(
      cliente.id,
      {
        descripcion: 'Solicitud repetida',
        categoria_ids: [],
      } as never,
      ' clave-reutilizada ',
    );

    expect(result).toEqual({});
    expect(solicitudesRepository.save).not.toHaveBeenCalled();
    expect(solicitudesRepository.findOneBy).toHaveBeenCalledWith({
      cliente_id: cliente.id,
      idempotency_key: 'clave-reutilizada',
    });
  });
});

describe('SolicitudesService directed requests', () => {
  function prepareDirectedCreation() {
    const mocks = createSolicitudesService();
    mocks.usuariosRepository.findOneBy.mockResolvedValue({
      id: tecnico.id,
      rol: RolUsuario.TECNICO,
      estado: EstadoUsuario.ACTIVO,
    } as Usuario);
    mocks.perfilesRepository.findOneBy.mockResolvedValue({ usuario_id: tecnico.id } as PerfilTecnico);
    mocks.tecnicoCategoriasRepository.findOneBy.mockResolvedValue({
      tecnico_id: tecnico.id,
      categoria_id: 'categoria-1',
    });
    mocks.tarifasRepository.findOneBy.mockResolvedValue({
      tecnico_id: tecnico.id,
      categoria_id: 'categoria-1',
      tipo_servicio: 'Reparación',
      unidad_cobro: 'por_visita',
      precio: 30,
      negociable: true,
    } as TarifaTecnico);
    mocks.categoriasRepository.find.mockResolvedValue([
      { id: 'categoria-1', nombre: 'Plomería' },
    ] as CategoriaServicio[]);
    mocks.solicitudesRepository.save.mockResolvedValue(
      solicitudConCodigo({
        estado: EstadoSolicitud.PENDIENTE,
        fecha_expiracion_oferta: null,
        duracion_oferta_minutos: null,
      }),
    );
    return mocks;
  }

  const directedDto = {
    tecnico_id: tecnico.id,
    descripcion: 'Reparación de una fuga en la cocina',
    categoria_ids: ['categoria-1'],
    tipos_servicio: ['Reparación'],
    tipos_servicio_por_categoria: { 'categoria-1': ['Reparación'] },
    duracion_oferta_minutos: 180,
    direccion_latitud: -0.95,
    direccion_longitud: -80.73,
  };

  it('creates a valid directed request with expiry and notifies only the recipient', async () => {
    const mocks = prepareDirectedCreation();

    await mocks.service.crear(cliente.id, directedDto);

    expect(mocks.solicitudesRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        tecnico_id: tecnico.id,
        duracion_oferta_minutos: 180,
        fecha_expiracion_oferta: expect.any(Date),
      }),
    );
    expect(mocks.postulacionesService.resultadoCoberturaDirigida).toHaveBeenCalledWith(
      expect.objectContaining({
        direccion_latitud: directedDto.direccion_latitud,
        direccion_longitud: directedDto.direccion_longitud,
      }),
      tecnico.id,
      expect.objectContaining({ usuario_id: tecnico.id }),
    );
    expect(mocks.notificacionesService.nueva).toHaveBeenCalledTimes(1);
    expect(mocks.notificacionesService.nueva).toHaveBeenCalledWith(tecnico.id, {});
  });

  it('rejects a directed request to an inactive technician', async () => {
    const mocks = prepareDirectedCreation();
    mocks.usuariosRepository.findOneBy.mockResolvedValue({
      id: tecnico.id,
      rol: RolUsuario.TECNICO,
      estado: EstadoUsuario.INACTIVO,
    } as Usuario);

    await expect(mocks.service.crear(cliente.id, directedDto)).rejects.toThrow(
      'El técnico seleccionado no está activo',
    );
  });

  it('rejects a technician that does not offer the requested category', async () => {
    const mocks = prepareDirectedCreation();
    mocks.tecnicoCategoriasRepository.findOneBy.mockResolvedValue(null);

    await expect(mocks.service.crear(cliente.id, directedDto)).rejects.toThrow(
      'El técnico seleccionado no ofrece la categoría solicitada',
    );
  });

  it('rejects a directed request outside the technician coverage radius', async () => {
    const mocks = prepareDirectedCreation();
    const resultado: ResultadoCoberturaDirigida = {
      cubre: false,
      motivo: 'fuera_de_rango',
      distancia_km: 3.31,
      radio_km: 0.2,
    };
    mocks.postulacionesService.resultadoCoberturaDirigida.mockResolvedValue(resultado);

    await expect(mocks.service.crear(cliente.id, directedDto)).rejects.toThrow(
      mensajeCoberturaDirigida(resultado),
    );
    expect(mocks.solicitudesRepository.save).not.toHaveBeenCalled();
  });

  it('returns the same rounded out-of-range coverage result used when creating the directed request', async () => {
    const mocks = prepareDirectedCreation();
    const resultado: ResultadoCoberturaDirigida = {
      cubre: false,
      motivo: 'fuera_de_rango',
      distancia_km: 3.31,
      radio_km: 0.2,
    };
    mocks.postulacionesService.resultadoCoberturaDirigida.mockResolvedValue(resultado);

    await expect(
      mocks.service.verificarCobertura(tecnico.id, directedDto.direccion_latitud, directedDto.direccion_longitud),
    ).resolves.toEqual({
      cubre: false,
      motivo: 'fuera_de_rango',
      distancia_km: 3.3,
      radio_km: 0.2,
    });
    await expect(mocks.service.crear(cliente.id, directedDto)).rejects.toThrow(
      mensajeCoberturaDirigida(resultado),
    );
  });

  it('returns tecnico_inactivo when the selected user is missing or inactive', async () => {
    const mocks = createSolicitudesService();

    await expect(
      mocks.service.verificarCobertura(tecnico.id, 0, 0),
    ).resolves.toEqual({
      cubre: false,
      motivo: 'tecnico_inactivo',
      distancia_km: null,
      radio_km: null,
    });

    mocks.usuariosRepository.findOneBy.mockResolvedValue({
      id: tecnico.id,
      rol: RolUsuario.TECNICO,
      estado: EstadoUsuario.INACTIVO,
    } as Usuario);
    await expect(
      mocks.service.verificarCobertura(tecnico.id, 0, 0),
    ).resolves.toMatchObject({ cubre: false, motivo: 'tecnico_inactivo' });
  });

  it('rejects self-assignment', async () => {
    const mocks = prepareDirectedCreation();

    await expect(mocks.service.crear(tecnico.id, directedDto)).rejects.toThrow(
      'No puedes solicitar un servicio a tu propio perfil',
    );
    expect(mocks.usuariosRepository.findOneBy).not.toHaveBeenCalled();
  });

  it('requires exactly one service type for a directed request', async () => {
    const mocks = prepareDirectedCreation();

    await expect(
      mocks.service.crear(cliente.id, {
        ...directedDto,
        tipos_servicio: ['Reparación', 'Instalación'],
        tipos_servicio_por_categoria: { 'categoria-1': ['Reparación', 'Instalación'] },
      }),
    ).rejects.toThrow('Las solicitudes dirigidas deben incluir un solo tipo de servicio');
    expect(mocks.solicitudesRepository.save).not.toHaveBeenCalled();
  });

  it('rejects a directed request when the technician has no tariff for the selected type', async () => {
    const mocks = prepareDirectedCreation();
    mocks.tarifasRepository.findOneBy.mockResolvedValue(null);

    await expect(mocks.service.crear(cliente.id, directedDto)).rejects.toThrow(
      'El técnico seleccionado no tiene una tarifa configurada para el tipo de servicio elegido',
    );
    expect(mocks.solicitudesRepository.save).not.toHaveBeenCalled();
  });

  it('allows the recipient to reject a directed request and notifies the client', async () => {
    const mocks = prepareDirectedCreation();
    mocks.solicitudesRepository.findOneBy.mockResolvedValue(
      solicitudConCodigo({
        cliente_id: cliente.id,
        tecnico_id: tecnico.id,
        estado: EstadoSolicitud.PENDIENTE,
      }),
    );

    await mocks.service.rechazar(
      'solicitud-1',
      { motivo_rechazo: 'No puedo atender en esa fecha' },
      tecnico,
    );

    expect(mocks.solicitudesRepository.update).toHaveBeenCalledWith(
      'solicitud-1',
      expect.objectContaining({ estado: EstadoSolicitud.RECHAZADA }),
    );
    expect(mocks.notificacionesService.actualizada).toHaveBeenCalledWith(
      cliente.id,
      {},
      'Solicitud rechazada',
      expect.any(String),
      '/solicitudes',
    );
  });
});

describe('SolicitudesCalificacionesService', () => {
  it('requires a completed service', async () => {
    const solicitudesRepository = repository<Solicitud>({
      findOneBy: asyncMock().mockResolvedValue(solicitudConCodigo({ estado: EstadoSolicitud.ACEPTADA })),
    });
    const service = new SolicitudesCalificacionesService(
      solicitudesRepository,
      repository<CalificacionTecnico>(),
      repository<PerfilTecnico>(),
      repository<PostulacionSolicitud>({ findOne: asyncMock() }),
      repository<Usuario>(),
      {} as SolicitudesNotificacionesService,
    );

    await expect(service.calificar('solicitud-1', { calificacion: 5 }, cliente)).rejects.toThrow(
      'Solo puedes calificar un servicio completado',
    );
  });

  it('rejects a duplicate rating', async () => {
    const solicitudesRepository = repository<Solicitud>({
      findOneBy: asyncMock().mockResolvedValue(solicitudConCodigo({ estado: EstadoSolicitud.COMPLETADA })),
    });
    const calificacionesRepository = repository<CalificacionTecnico>({
      findOneBy: asyncMock().mockResolvedValue({ id: 'calificacion-1' }),
    });
    const service = new SolicitudesCalificacionesService(
      solicitudesRepository,
      calificacionesRepository,
      repository<PerfilTecnico>(),
      repository<PostulacionSolicitud>({ findOne: asyncMock() }),
      repository<Usuario>(),
      {} as SolicitudesNotificacionesService,
    );

    await expect(service.calificar('solicitud-1', { calificacion: 5 }, cliente)).rejects.toThrow(
      'Ya calificaste este servicio',
    );
  });
});

describe('SolicitudesPostulacionesService', () => {
  function createDirectedService(solicitudOverrides: Partial<Solicitud> = {}) {
    const solicitud = solicitudConCodigo({
      cliente_id: cliente.id,
      tecnico_id: tecnico.id,
      estado: EstadoSolicitud.PENDIENTE,
      fecha_expiracion_oferta: new Date(Date.now() + 60_000),
      tipos_servicio: ['Reparación'],
      tipos_servicio_por_categoria: { 'categoria-1': ['Reparación'] },
      ...solicitudOverrides,
    });
    const solicitudesRepository = repository<Solicitud>({
      findOneBy: asyncMock().mockResolvedValue(solicitud),
      update: asyncMock().mockResolvedValue(undefined),
    });
    const postulacionesRepository = repository<PostulacionSolicitud>({
      findOneBy: asyncMock().mockResolvedValue(null),
      save: asyncMock(),
      update: asyncMock().mockResolvedValue(undefined),
    });
    const solicitudCategoriasRepository = repository<SolicitudCategoria>({
      find: asyncMock().mockResolvedValue([{ categoria_id: 'categoria-1' }]),
    });
    const tarifasRepository = repository<TarifaTecnico>({
      findOneBy: asyncMock().mockResolvedValue({
        tecnico_id: tecnico.id,
        categoria_id: 'categoria-1',
        tipo_servicio: 'Reparación',
        unidad_cobro: 'por_visita',
        precio: 75,
        negociable: true,
      }),
    });
    const transactionSolicitudRepository = { update: asyncMock().mockResolvedValue(undefined) };
    const transactionPostulacionRepository = {
      save: asyncMock().mockResolvedValue({ id: 'postulacion-1' }),
      update: asyncMock().mockResolvedValue(undefined),
    };
    const manager = {
      getRepository: jest.fn((entity) =>
        entity === Solicitud ? transactionSolicitudRepository : transactionPostulacionRepository,
      ),
    };
    const dataSource = { transaction: asyncMock() };
    dataSource.transaction.mockImplementation(async (callback) => callback(manager));
    const consultasService = { detalle: asyncMock().mockResolvedValue({ id: 'solicitud-1' }) };
    const notificacionesService = { actualizada: asyncMock().mockResolvedValue(undefined) };
    const service = new SolicitudesPostulacionesService(
      solicitudesRepository,
      postulacionesRepository,
      solicitudCategoriasRepository,
      tarifasRepository,
      repository<PerfilTecnico>(),
      repository<Direccion>(),
      dataSource as never,
      consultasService as unknown as SolicitudesConsultaService,
      notificacionesService as unknown as SolicitudesNotificacionesService,
    );
    return {
      service,
      solicitud,
      solicitudesRepository,
      postulacionesRepository,
      solicitudCategoriasRepository,
      tarifasRepository,
      transactionSolicitudRepository,
      transactionPostulacionRepository,
      dataSource,
      notificacionesService,
    };
  }

  it('accepts a directed request as its recipient using the exact service tariff', async () => {
    const mocks = createDirectedService();

    await mocks.service.aceptarSolicitudDirigida('solicitud-1', tecnico);

    expect(mocks.tarifasRepository.findOneBy).toHaveBeenCalledWith({
      tecnico_id: tecnico.id,
      categoria_id: 'categoria-1',
      tipo_servicio: 'Reparación',
    });
    expect(mocks.transactionPostulacionRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        tipo_servicio: 'Reparación',
        precio: 75,
        estado: EstadoPostulacion.PENDIENTE,
      }),
    );
    expect(mocks.transactionSolicitudRepository.update).toHaveBeenCalledWith(
      'solicitud-1',
      expect.objectContaining({
        estado: EstadoSolicitud.ACEPTADA,
        tecnico_id: tecnico.id,
        fecha_aceptacion: expect.any(Date),
        fecha_expiracion_oferta: null,
      }),
    );
    expect(mocks.transactionPostulacionRepository.update).toHaveBeenCalledTimes(2);
    expect(mocks.notificacionesService.actualizada).toHaveBeenCalledWith(
      cliente.id,
      { id: 'solicitud-1' },
      'Solicitud aceptada',
      'El técnico aceptó tu solicitud dirigida.',
      '/solicitudes',
    );
  });

  it('does not allow another technician to accept a directed request', async () => {
    const mocks = createDirectedService();

    await expect(
      mocks.service.aceptarSolicitudDirigida('solicitud-1', {
        ...tecnico,
        id: 'tecnico-otro',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(mocks.dataSource.transaction).not.toHaveBeenCalled();
  });

  it('marks a directed request expired instead of accepting it after its deadline', async () => {
    const mocks = createDirectedService({
      fecha_expiracion_oferta: new Date(Date.now() - 1),
    });

    await expect(mocks.service.aceptarSolicitudDirigida('solicitud-1', tecnico)).rejects.toThrow(
      'La solicitud dirigida ya expiró',
    );
    expect(mocks.solicitudesRepository.update).toHaveBeenCalledWith('solicitud-1', {
      estado: EstadoSolicitud.EXPIRADA,
    });
    expect(mocks.dataSource.transaction).not.toHaveBeenCalled();
  });

  it('rejects postulating to a directed request addressed to a different technician', async () => {
    const mocks = createDirectedService();

    await expect(
      mocks.service.postular('solicitud-1', {} as CrearPostulacionDto, {
        ...tecnico,
        id: 'tecnico-otro',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('does not accept a postulation from a different technician on a directed request', async () => {
    const mocks = createDirectedService();
    mocks.postulacionesRepository.findOneBy.mockResolvedValue({
      id: 'postulacion-otro',
      tecnico_id: 'tecnico-otro',
      estado: EstadoPostulacion.PENDIENTE,
    } as PostulacionSolicitud);

    await expect(
      mocks.service.aceptarPostulacion('solicitud-1', 'postulacion-otro', cliente),
    ).rejects.toThrow('No puedes aceptar la postulación de un técnico distinto al destinatario');
    expect(mocks.dataSource.transaction).not.toHaveBeenCalled();
  });

  it('rejects a technician outside the coverage radius', async () => {
    const solicitudesRepository = repository<Solicitud>({
      findOneBy: asyncMock().mockResolvedValue(
        solicitudConCodigo({
          estado: EstadoSolicitud.PENDIENTE,
          direccion_latitud: 0,
          direccion_longitud: 0,
        }),
      ),
    });
    const perfilesRepository = repository<PerfilTecnico>({
      findOneBy: asyncMock().mockResolvedValue({ radio_cobertura_km: 1 }),
    });
    const direccionesRepository = repository<Direccion>({
      findOne: asyncMock().mockResolvedValue({ latitud: 1, longitud: 1 }),
    });
    const service = new SolicitudesPostulacionesService(
      solicitudesRepository,
      repository<PostulacionSolicitud>({ findOneBy: asyncMock().mockResolvedValue(null) }),
      repository<SolicitudCategoria>(),
      repository<TarifaTecnico>(),
      perfilesRepository,
      direccionesRepository,
      {} as never,
      {} as never,
      {} as never,
    );

    await expect(
      service.postular('solicitud-1', {} as CrearPostulacionDto, tecnico),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
