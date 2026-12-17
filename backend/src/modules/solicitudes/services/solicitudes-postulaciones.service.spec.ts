import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, jest } from '@jest/globals';
import { DataSource, Repository, type ObjectLiteral } from 'typeorm';
import { Direccion } from '../../direcciones/entities/direccion.entity';
import { PerfilTecnico } from '../../perfiles-tecnico/entities/perfil-tecnico.entity';
import { TarifaTecnico } from '../../perfiles-tecnico/entities/tarifa-tecnico.entity';
import { Solicitud } from '../entities/solicitud.entity';
import { PostulacionSolicitud } from '../entities/postulacion-solicitud.entity';
import { SolicitudCategoria } from '../entities/solicitud-categoria.entity';
import { SolicitudesPostulacionesService } from './solicitudes-postulaciones.service';
import { SolicitudesConsultaService } from './solicitudes-consulta.service';
import { SolicitudesNotificacionesService } from './solicitudes-notificaciones.service';

const tecnicoId = 'tecnico-1';
const mensajeNoVerificable = 'No se puede verificar que el técnico cubra esa dirección.';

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
  it('rejects when the technician has no configured coverage radius', async () => {
    const { service } = crearValidador({ latitud: 0, longitud: 0 } as Direccion);

    await expect(
      service.validarCoberturaDirigida(
        solicitudConCoordenadas(0, 0),
        tecnicoId,
        { radio_cobertura_km: null },
      ),
    ).rejects.toThrow(mensajeNoVerificable);
  });

  it('rejects a zero coverage radius', async () => {
    const { service } = crearValidador({ latitud: 0, longitud: 0 } as Direccion);

    await expect(
      service.validarCoberturaDirigida(
        solicitudConCoordenadas(0, 0),
        tecnicoId,
        { radio_cobertura_km: 0 },
      ),
    ).rejects.toThrow(mensajeNoVerificable);
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects a non-finite coverage radius (%s)',
    async (radio_cobertura_km) => {
      const { service } = crearValidador({ latitud: 0, longitud: 0 } as Direccion);

      await expect(
        service.validarCoberturaDirigida(
          solicitudConCoordenadas(0, 0),
          tecnicoId,
          { radio_cobertura_km },
        ),
      ).rejects.toThrow(mensajeNoVerificable);
    },
  );

  it('rejects when the technician has no primary address', async () => {
    const { service, direccionesRepository } = crearValidador(null);

    await expect(
      service.validarCoberturaDirigida(
        solicitudConCoordenadas(0, 0),
        tecnicoId,
        { radio_cobertura_km: 1 },
      ),
    ).rejects.toThrow(mensajeNoVerificable);
    expect(direccionesRepository.findOne).toHaveBeenCalledWith({
      where: { usuario_id: tecnicoId, es_principal: true },
    });
  });

  it('rejects when the request coordinates are absent', async () => {
    const { service } = crearValidador({ latitud: 0, longitud: 0 } as Direccion);

    await expect(
      service.validarCoberturaDirigida(
        solicitudConCoordenadas(null, null),
        tecnicoId,
        { radio_cobertura_km: 1 },
      ),
    ).rejects.toThrow(mensajeNoVerificable);
  });

  it('rejects non-finite request coordinates', async () => {
    const { service } = crearValidador({ latitud: 0, longitud: 0 } as Direccion);

    await expect(
      service.validarCoberturaDirigida(
        solicitudConCoordenadas(Number.NaN, 0),
        tecnicoId,
        { radio_cobertura_km: 1 },
      ),
    ).rejects.toThrow(mensajeNoVerificable);
  });

  it('rejects when the technician primary address has missing coordinates', async () => {
    const direccion = { latitud: null, longitud: 0 } as unknown as Direccion;
    const { service } = crearValidador(direccion);

    await expect(
      service.validarCoberturaDirigida(
        solicitudConCoordenadas(0, 0),
        tecnicoId,
        { radio_cobertura_km: 1 },
      ),
    ).rejects.toThrow(mensajeNoVerificable);
  });

  it('rejects a distance just beyond the radius without rounding before comparison', async () => {
    const { service } = crearValidador({ latitud: 0, longitud: 0 } as Direccion);

    await expect(
      service.validarCoberturaDirigida(
        solicitudConCoordenadas(0, 0.01),
        tecnicoId,
        { radio_cobertura_km: 1.11 },
      ),
    ).rejects.toThrow(
      'La dirección del servicio está a 1,11 km de la dirección del técnico y supera su radio de cobertura de 1,11 km.',
    );
  });

  it('accepts a request within the configured coverage radius', async () => {
    const { service } = crearValidador({ latitud: -0.95, longitud: -80.73 } as Direccion);

    await expect(
      service.validarCoberturaDirigida(
        solicitudConCoordenadas(-0.951, -80.731),
        tecnicoId,
        { radio_cobertura_km: 1 },
      ),
    ).resolves.toBeUndefined();
  });
});
