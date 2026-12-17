import { config } from 'dotenv';
import * as bcrypt from 'bcrypt';
import { DataSource, type EntityManager } from 'typeorm';
import { Usuario, EstadoUsuario, RolUsuario } from '../modules/usuarios/entities/usuario.entity';
import { PerfilTecnico } from '../modules/perfiles-tecnico/entities/perfil-tecnico.entity';
import { DisponibilidadTecnico } from '../modules/perfiles-tecnico/entities/disponibilidad-tecnico.entity';
import { CertificacionTecnico } from '../modules/perfiles-tecnico/entities/certificacion-tecnico.entity';
import { TecnicoCategoria } from '../modules/perfiles-tecnico/entities/tecnico-categoria.entity';
import { TarifaTecnico } from '../modules/perfiles-tecnico/entities/tarifa-tecnico.entity';
import { CategoriaServicio } from '../modules/categorias/entities/categoria-servicio.entity';
import { Direccion } from '../modules/direcciones/entities/direccion.entity';
import { EstadoSolicitud, Solicitud } from '../modules/solicitudes/entities/solicitud.entity';
import { PostulacionSolicitud } from '../modules/solicitudes/entities/postulacion-solicitud.entity';
import { SolicitudCategoria } from '../modules/solicitudes/entities/solicitud-categoria.entity';
import { ReservaServicio } from '../modules/solicitudes/entities/reserva-servicio.entity';
import { CalificacionTecnico } from '../modules/solicitudes/entities/calificacion-tecnico.entity';
import { SuscripcionPush } from '../modules/notificaciones-push/entities/suscripcion-push.entity';

config();

const demoTecnicos = [
  {
    nombres: 'Lucía',
    apellidos: 'Mero',
    barrio: 'Centro',
    latitud: -0.9499,
    longitud: -80.7316,
    radio: 8,
    experiencia: 7,
    verificado: true,
    categorias: ['Plomería', 'Electricidad'],
    tarifa: 24,
    calificaciones: [5, 4, 5],
  },
  {
    nombres: 'Mateo',
    apellidos: 'Vera',
    barrio: 'Tarqui',
    latitud: -0.9489,
    longitud: -80.7169,
    radio: 6,
    experiencia: 4,
    verificado: false,
    categorias: ['Carpintería'],
    tarifa: 30,
    calificaciones: [4, 3],
  },
  {
    nombres: 'Sofía',
    apellidos: 'Cedeño',
    barrio: 'Los Esteros',
    latitud: -0.965,
    longitud: -80.705,
    radio: 12,
    experiencia: 9,
    verificado: true,
    categorias: ['Aire acondicionado', 'Electricidad', 'Plomería'],
    tarifa: 35,
    calificaciones: [5],
  },
  {
    nombres: 'Diego',
    apellidos: 'Pincay',
    barrio: 'Barbasquillo',
    latitud: -0.934,
    longitud: -80.753,
    radio: 5,
    experiencia: 3,
    verificado: false,
    categorias: ['Jardinería', 'Plomería'],
    tarifa: 18,
    calificaciones: [3, 4, 2],
  },
  {
    nombres: 'Valentina',
    apellidos: 'Anchundia',
    barrio: 'Cuba',
    latitud: -0.966,
    longitud: -80.728,
    radio: 10,
    experiencia: 6,
    verificado: true,
    categorias: ['Limpieza', 'Carpintería'],
    tarifa: 22,
    calificaciones: [4, 5],
  },
  {
    nombres: 'Andrés',
    apellidos: 'Chávez',
    barrio: 'Jocay',
    latitud: -0.936,
    longitud: -80.722,
    radio: 15,
    experiencia: 11,
    verificado: false,
    categorias: ['Electricidad', 'Aire acondicionado'],
    tarifa: 28,
    calificaciones: [2, 3, 4],
  },
  {
    nombres: 'Camila',
    apellidos: 'Delgado',
    barrio: 'La Pradera',
    latitud: -0.962,
    longitud: -80.738,
    radio: 7,
    experiencia: 2,
    verificado: true,
    categorias: ['Jardinería'],
    tarifa: 16,
    calificaciones: [],
  },
  {
    nombres: 'Javier',
    apellidos: 'Mendoza',
    barrio: 'Santa Martha',
    latitud: -0.935,
    longitud: -80.714,
    radio: 9,
    experiencia: 5,
    verificado: false,
    categorias: ['Plomería', 'Limpieza'],
    tarifa: 20,
    calificaciones: [],
  },
];

const serviciosPorCategoria: Record<string, string[]> = {
  Plomería: ['Reparación', 'Instalación'],
  Electricidad: ['Reparación', 'Instalación'],
  Carpintería: ['Fabricación', 'Reparación'],
  'Aire acondicionado': ['Mantenimiento preventivo', 'Reparación'],
  Jardinería: ['Mantenimiento', 'Poda'],
  Limpieza: ['Limpieza general', 'Limpieza profunda'],
};

const barrios = ['Centro', 'Tarqui', 'Los Esteros', 'Barbasquillo', 'Cuba', 'Jocay', 'La Pradera', 'Santa Martha'];
const comentarios = [
  'Trabajo cuidadoso y puntual.',
  'Buena comunicación y resultado de calidad.',
  'Resolvió el problema de forma profesional.',
];
const clientesDemo = [
  ['María', 'Loor'],
  ['José', 'Reyes'],
  ['Elena', 'Bailón'],
  ['Pedro', 'Zambrano'],
  ['Carolina', 'Moreira'],
  ['Luis', 'Mendoza'],
];

function validarDestinoSeguro() {
  if (process.env.NODE_ENV?.toLowerCase() === 'production') {
    throw new Error('El seed demo no se puede ejecutar con NODE_ENV=production');
  }
  const destinos = [process.env.DATABASE_URL, process.env.DB_HOST].filter(Boolean);
  if (destinos.some((destino) => /\.neon\.tech\b/i.test(destino ?? ''))) {
    throw new Error('El seed demo no se puede ejecutar contra una base de datos de Neon');
  }
}

async function obtenerOCrearUsuario(
  manager: EntityManager,
  email: string,
  nombres: string,
  apellidos: string,
  rol: RolUsuario,
  passwordHash: string,
) {
  const usuarios = manager.getRepository(Usuario);
  const existente = await usuarios.findOneBy({ email });
  if (existente) {
    if (existente.rol !== rol) {
      throw new Error(`El usuario demo ${email} ya existe con otro rol`);
    }
    return usuarios.save({
      ...existente,
      nombres,
      apellidos,
      estado: EstadoUsuario.ACTIVO,
    });
  }
  return usuarios.save(
    usuarios.create({
      email,
      nombres,
      apellidos,
      rol,
      estado: EstadoUsuario.ACTIVO,
      password_hash: passwordHash,
    }),
  );
}

async function sembrar(manager: EntityManager, passwordHash: string) {
  const categoriasRepository = manager.getRepository(CategoriaServicio);
  const categorias = new Map<string, CategoriaServicio>();
  for (const nombre of Object.keys(serviciosPorCategoria)) {
    let categoria = await categoriasRepository.findOneBy({ nombre });
    if (!categoria) {
      categoria = await categoriasRepository.save(
        categoriasRepository.create({
          nombre,
          descripcion: `Categoría demo de ${nombre.toLocaleLowerCase('es')}`,
          icono: 'pi pi-wrench',
          activa: true,
        }),
      );
    } else if (!categoria.activa) {
      categoria = await categoriasRepository.save({ ...categoria, activa: true });
    }
    categorias.set(nombre, categoria);
  }

  const disponibilidadRepository = manager.getRepository(DisponibilidadTecnico);
  const tecnicoCategoriaRepository = manager.getRepository(TecnicoCategoria);
  const tarifaRepository = manager.getRepository(TarifaTecnico);
  const direccionRepository = manager.getRepository(Direccion);
  const perfilRepository = manager.getRepository(PerfilTecnico);
  const calificacionesRepository = manager.getRepository(CalificacionTecnico);
  const solicitudesRepository = manager.getRepository(Solicitud);
  const solicitudCategoriaRepository = manager.getRepository(SolicitudCategoria);
  const revisores: Usuario[] = [];
  for (const [index, [nombres, apellidos]] of clientesDemo.entries()) {
    revisores.push(
      await obtenerOCrearUsuario(
        manager,
        `demo.cliente.${String(index + 1).padStart(2, '0')}@camelloapp.local`,
        nombres,
        apellidos,
        RolUsuario.CLIENTE,
        passwordHash,
      ),
    );
  }

  for (const [indice, datos] of demoTecnicos.entries()) {
    const usuario = await obtenerOCrearUsuario(
      manager,
      `demo.tecnico.${String(indice + 1).padStart(2, '0')}@camelloapp.local`,
      datos.nombres,
      datos.apellidos,
      RolUsuario.TECNICO,
      passwordHash,
    );
    const promedio =
      datos.calificaciones.length === 0
        ? 0
        : datos.calificaciones.reduce((suma, valor) => suma + valor, 0) /
          datos.calificaciones.length;
    await perfilRepository.save(
      perfilRepository.create({
        usuario_id: usuario.id,
        biografia: `Técnico demo de ${datos.categorias.join(', ').toLocaleLowerCase('es')} en Manta.`,
        anios_experiencia: datos.experiencia,
        radio_cobertura_km: datos.radio,
        verificado: datos.verificado,
        fecha_verificacion: datos.verificado ? new Date() : null,
        calificacion_promedio: Number(promedio.toFixed(2)),
        total_servicios_completados: datos.calificaciones.length,
      }),
    );

    const direcciones = direccionRepository;
    const direccion = await direcciones.findOneBy({ usuario_id: usuario.id, es_principal: true });
    await direcciones.save(
      direccion
        ? {
            ...direccion,
            etiqueta: 'Principal',
            direccion_texto: `Dirección demo, barrio ${datos.barrio}, Manta`,
            referencia: 'Ubicación ficticia para pruebas',
            latitud: datos.latitud,
            longitud: datos.longitud,
            ciudad: 'Manta',
            es_principal: true,
          }
        : direcciones.create({
            usuario_id: usuario.id,
            etiqueta: 'Principal',
            direccion_texto: `Dirección demo, barrio ${datos.barrio}, Manta`,
            referencia: 'Ubicación ficticia para pruebas',
            latitud: datos.latitud,
            longitud: datos.longitud,
            ciudad: 'Manta',
            es_principal: true,
          }),
    );

    for (const [categoriaIndice, nombreCategoria] of datos.categorias.entries()) {
      const categoria = categorias.get(nombreCategoria);
      if (!categoria) throw new Error(`No se pudo preparar la categoría ${nombreCategoria}`);
      const relacion = await tecnicoCategoriaRepository.findOneBy({
        tecnico_id: usuario.id,
        categoria_id: categoria.id,
      });
      if (!relacion) {
        await tecnicoCategoriaRepository.save(
          tecnicoCategoriaRepository.create({
            tecnico_id: usuario.id,
            categoria_id: categoria.id,
          }),
        );
      }

      const tipos = serviciosPorCategoria[nombreCategoria] ?? ['Servicio general'];
      for (const [tipoIndice, tipo] of tipos.entries()) {
        const tarifa = await tarifaRepository.findOneBy({
          tecnico_id: usuario.id,
          categoria_id: categoria.id,
          tipo_servicio: tipo,
        });
        await tarifaRepository.save(
          tarifa
            ? {
                ...tarifa,
                precio: datos.tarifa + categoriaIndice * 4 + tipoIndice * 3,
                unidad_cobro: 'por_visita',
                negociable: tipoIndice % 2 === 0,
              }
            : tarifaRepository.create({
                tecnico_id: usuario.id,
                categoria_id: categoria.id,
                tipo_servicio: tipo,
                precio: datos.tarifa + categoriaIndice * 4 + tipoIndice * 3,
                unidad_cobro: 'por_visita',
                negociable: tipoIndice % 2 === 0,
              }),
        );
      }
    }

    const dias = [1, 3, 5];
    for (const [diaIndice, dia] of dias.entries()) {
      const horaInicio = diaIndice === 1 ? '10:00:00' : '08:00:00';
      const horaFin = diaIndice === 1 ? '18:00:00' : '16:00:00';
      const slot = await disponibilidadRepository.findOneBy({
        tecnico_id: usuario.id,
        dia_semana: dia,
        hora_inicio: horaInicio,
        hora_fin: horaFin,
      });
      if (!slot) {
        await disponibilidadRepository.save(
          disponibilidadRepository.create({
            tecnico_id: usuario.id,
            dia_semana: dia,
            hora_inicio: horaInicio,
            hora_fin: horaFin,
          }),
        );
      }
    }

    const categoriaResena = categorias.get(datos.categorias[0]);
    if (!categoriaResena) throw new Error(`No se encontró categoría para ${usuario.email}`);
    for (const [resenaIndice, calificacion] of datos.calificaciones.entries()) {
      const cliente = revisores[(indice + resenaIndice) % revisores.length];
      const llaveIdempotencia = `demo-resena-${String(indice + 1).padStart(2, '0')}-${resenaIndice + 1}`;
      const fecha = new Date(Date.now() - (resenaIndice + indice + 1) * 86_400_000);
      let solicitud = await solicitudesRepository.findOneBy({
        cliente_id: cliente.id,
        idempotency_key: llaveIdempotencia,
      });
      if (!solicitud) {
        solicitud = await solicitudesRepository.save(
          solicitudesRepository.create({
            cliente_id: cliente.id,
            tecnico_id: usuario.id,
            descripcion: `Solicitud demo de ${datos.categorias[0].toLocaleLowerCase('es')}`,
            direccion: `Dirección ficticia, barrio ${barrios[(indice + resenaIndice) % barrios.length]}, Manta`,
            direccion_latitud: datos.latitud,
            direccion_longitud: datos.longitud,
            fecha_propuesta: fecha.toISOString().slice(0, 10),
            hora_propuesta: '10:00:00',
            estado: EstadoSolicitud.COMPLETADA,
            tipos_servicio: [serviciosPorCategoria[datos.categorias[0]][0]],
            tipos_servicio_por_categoria: {
              [categoriaResena.id]: [serviciosPorCategoria[datos.categorias[0]][0]],
            },
            oferta_hasta_fin_dia: false,
            idempotency_key: llaveIdempotencia,
            fecha_aceptacion: fecha,
            fecha_completada: fecha,
          }),
        );
      }

      const relacionSolicitud = await solicitudCategoriaRepository.findOneBy({
        solicitud_id: solicitud.id,
        categoria_id: categoriaResena.id,
      });
      if (!relacionSolicitud) {
        await solicitudCategoriaRepository.save(
          solicitudCategoriaRepository.create({
            solicitud_id: solicitud.id,
            categoria_id: categoriaResena.id,
          }),
        );
      }

      const resena = await calificacionesRepository.findOneBy({ solicitud_id: solicitud.id });
      await calificacionesRepository.save(
        resena
          ? {
              ...resena,
              cliente_id: cliente.id,
              tecnico_id: usuario.id,
              categoria_id: categoriaResena.id,
              tipo_servicio: serviciosPorCategoria[datos.categorias[0]][0],
              calificacion,
              comentario: comentarios[resenaIndice % comentarios.length],
            }
          : calificacionesRepository.create({
              solicitud_id: solicitud.id,
              cliente_id: cliente.id,
              tecnico_id: usuario.id,
              categoria_id: categoriaResena.id,
              tipo_servicio: serviciosPorCategoria[datos.categorias[0]][0],
              calificacion,
              comentario: comentarios[resenaIndice % comentarios.length],
            }),
      );
    }
  }
}

async function main() {
  validarDestinoSeguro();
  const passwordDemo = process.env.DEMO_SEED_PASSWORD;
  if (!passwordDemo) {
    throw new Error('Define DEMO_SEED_PASSWORD antes de ejecutar el seed');
  }
  const passwordHash = await bcrypt.hash(passwordDemo, 10);
  const entidades = [
    Usuario,
    PerfilTecnico,
    DisponibilidadTecnico,
    CertificacionTecnico,
    TecnicoCategoria,
    TarifaTecnico,
    CategoriaServicio,
    Direccion,
    Solicitud,
    PostulacionSolicitud,
    SolicitudCategoria,
    ReservaServicio,
    CalificacionTecnico,
    SuscripcionPush,
  ];
  const databaseUrl = process.env.DATABASE_URL;
  const dataSource = new DataSource(
    databaseUrl
      ? {
          type: 'postgres',
          url: databaseUrl,
          ssl: { rejectUnauthorized: true },
          entities: entidades,
        }
      : {
          type: 'postgres',
          host: process.env.DB_HOST,
          port: Number(process.env.DB_PORT),
          username: process.env.DB_USER,
          password: process.env.DB_PASS,
          database: process.env.DB_NAME,
          entities: entidades,
        },
  );
  await dataSource.initialize();
  try {
    await dataSource.transaction((manager) => sembrar(manager, passwordHash));
    console.log(`Seed demo terminado: ${demoTecnicos.length} técnicos preparados.`);
  } finally {
    if (dataSource.isInitialized) {
      await dataSource.destroy();
    }
  }
}

void main().catch((error: unknown) => {
  console.error(
    'No se pudo completar el seed de técnicos demo:',
    error instanceof Error ? error.message : error,
  );
  process.exitCode = 1;
});
