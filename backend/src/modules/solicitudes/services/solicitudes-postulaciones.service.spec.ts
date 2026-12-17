import { describe, expect, it, jest } from '@jest/globals';
import { DataSource, Repository, type ObjectLiteral } from 'typeorm';
import { Direccion } from '../../direcciones/entities/direccion.entity';
import { PerfilTecnico } from '../../perfiles-tecnico/entities/perfil-tecnico.entity';
import { TarifaTecnico } from '../../perfiles-tecnico/entities/tarifa-tecnico.entity';
import { Solicitud } from '../entities/solicitud.entity';
import { PostulacionSolicitud } from '../entities/postulacion-solicitud.entity';
import { SolicitudCategoria } from '../entities/solicitud-categoria.entity';
import {
  mensajeCoberturaDirigida,
  SolicitudesPostulacionesService,
} from './solicitudes-postulaciones.service';
import { SolicitudesConsultaService } from './solicitudes-consulta.service';
import { SolicitudesNotificacionesService } from './solicitudes-notificaciones.service';

const tecnicoId = 'tecnico-1';
function repository<T extends ObjectLiteral>() {
  return {} as unknown as Repository<T>;
}

function crearValidador(direccion: Direccion | null) {
  const direccionesRepository = {
    findOne: jest.fn().mockResolvedValue(direccion),
  } as unknown as Repository<Direccion>;
  const service = new SolicitudesPostulacionesService(
    repository<Solicitud>(),
    repository<PostulacionSolicitud>(),
    repository<SolicitudCategoria>(),
    repository<TarifaTecnico>(),
    repository<PerfilTecnico>(),
    direccionesRepository,
    {} as DataSource,
    {} as SolicitudesConsultaService,
    {} as SolicitudesNotificacionesService,
  );
  return { service, direccionesRepository };
}

function solicitudConCoordenadas(
  latitud: number | null,
  longitud: number | null,
) {
  return {
    direccion_latitud: latitud,
    direccion_longitud: longitud,
  } as Solicitud;
}

describe('SolicitudesPostulacionesService directed coverage', () => {
  it('returns sin_radio when the technician has no configured coverage radius', async () => {
    const { service } = crearValidador({ latitud: 0, longitud: 0 } as Direccion);

    await expect(service.resultadoCoberturaDirigida(
      solicitudConCoordenadas(0, 0),
      tecnicoId,
      null,
    )).resolves.toEqual({
      cubre: false,
      motivo: 'sin_radio',
      distancia_km: null,
      radio_km: null,
    });
  });

  it('returns sin_radio for a zero coverage radius', async () => {
    const { service } = crearValidador({ latitud: 0, longitud: 0 } as Direccion);

    await expect(service.resultadoCoberturaDirigida(
      solicitudConCoordenadas(0, 0),
      tecnicoId,
      { radio_cobertura_km: 0 },
    )).resolves.toMatchObject({ cubre: false, motivo: 'sin_radio' });
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects a non-finite coverage radius (%s)',
    async (radio_cobertura_km) => {
      const { service } = crearValidador({ latitud: 0, longitud: 0 } as Direccion);

      await expect(service.resultadoCoberturaDirigida(
        solicitudConCoordenadas(0, 0),
        tecnicoId,
        { radio_cobertura_km },
      )).resolves.toMatchObject({ cubre: false, motivo: 'sin_radio' });
    },
  );

  it('returns sin_direccion when the technician has no primary address', async () => {
    const { service, direccionesRepository } = crearValidador(null);

    await expect(service.resultadoCoberturaDirigida(
      solicitudConCoordenadas(0, 0),
      tecnicoId,
      { radio_cobertura_km: 1 },
    )).resolves.toMatchObject({ cubre: false, motivo: 'sin_direccion' });
    expect(direccionesRepository.findOne).toHaveBeenCalledWith({
      where: { usuario_id: tecnicoId, es_principal: true },
    });
  });

  it('returns sin_coordenadas when the request coordinates are absent', async () => {
    const { service } = crearValidador({ latitud: 0, longitud: 0 } as Direccion);

    await expect(service.resultadoCoberturaDirigida(
      solicitudConCoordenadas(null, null),
      tecnicoId,
      { radio_cobertura_km: 1 },
    )).resolves.toMatchObject({ cubre: false, motivo: 'sin_coordenadas' });
  });

  it('returns sin_coordenadas for non-finite request coordinates', async () => {
    const { service } = crearValidador({ latitud: 0, longitud: 0 } as Direccion);

    await expect(service.resultadoCoberturaDirigida(
      solicitudConCoordenadas(Number.NaN, 0),
      tecnicoId,
      { radio_cobertura_km: 1 },
    )).resolves.toMatchObject({ cubre: false, motivo: 'sin_coordenadas' });
  });

  it('returns sin_coordenadas when the technician primary address has missing coordinates', async () => {
    const direccion = { latitud: null, longitud: 0 } as unknown as Direccion;
    const { service } = crearValidador(direccion);

    await expect(service.resultadoCoberturaDirigida(
      solicitudConCoordenadas(0, 0),
      tecnicoId,
      { radio_cobertura_km: 1 },
    )).resolves.toMatchObject({ cubre: false, motivo: 'sin_coordenadas' });
  });

  it('returns fuera_de_rango and creates a client-facing message with rounded values', async () => {
    const { service } = crearValidador({ latitud: 0, longitud: 0 } as Direccion);

    const resultado = await service.resultadoCoberturaDirigida(
      solicitudConCoordenadas(0, 0.03),
      tecnicoId,
      { radio_cobertura_km: 3.2 },
    );
    expect(resultado).toMatchObject({
      cubre: false,
      motivo: 'fuera_de_rango',
      radio_km: 3.2,
    });
    expect(resultado.distancia_km).toBeGreaterThan(3.2);
    expect(mensajeCoberturaDirigida(resultado)).toBe(
      'El técnico está a 3,3 km de esa dirección y su radio de cobertura es de 3,2 km. Elige otra dirección o busca otro técnico.',
    );
  });

  it('accepts a request within the configured coverage radius', async () => {
    const { service } = crearValidador({ latitud: -0.95, longitud: -80.73 } as Direccion);

    await expect(service.resultadoCoberturaDirigida(
      solicitudConCoordenadas(-0.951, -80.731),
      tecnicoId,
      { radio_cobertura_km: 1 },
    )).resolves.toMatchObject({
      cubre: true,
      motivo: 'ok',
      radio_km: 1,
    });
  });
});
