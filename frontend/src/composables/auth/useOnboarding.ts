import { computed, ref } from 'vue'
import { alMutarApi, ApiError } from '../../services/api'
import { direccionesApi } from '../../services/direcciones'
import { disponibilidadApi } from '../../services/disponibilidad'
import { perfilTecnicoApi } from '../../services/perfil-tecnico'
import { leerUsuario, type RolUsuario } from './useAuthz'

export type RequisitoId = 'cuenta' | 'direccion' | 'perfil' | 'servicios' | 'disponibilidad'

export interface RequisitoConfiguracion {
  id: RequisitoId
  titulo: string
  descripcion: string
  /** Texto corto para avisos del tipo «Te falta: …». */
  faltante: string
  icono: string
  completo: boolean
}

export interface EstadoConfiguracion {
  usuarioId: string
  rol: RolUsuario
  requisitos: RequisitoConfiguracion[]
  completados: number
  total: number
  porcentaje: number
  completo: boolean
  pendientes: RequisitoConfiguracion[]
}

interface UsuarioBasico {
  id: string
  rol: RolUsuario
}

function numeroValido(valor: number | string | null | undefined): boolean {
  return valor != null && String(valor).trim() !== '' && Number.isFinite(Number(valor))
}

function horaValida(hora: string): boolean {
  if (!/^\d{2}:\d{2}(?::\d{2})?$/.test(hora)) return false
  const partes = hora.split(':')
  const horas = Number(partes[0])
  const minutos = Number(partes[1])
  const segundos = Number(partes[2] ?? 0)
  return horas <= 23 && minutos <= 59 && segundos <= 59
}

async function vacioSi404<T>(promesa: Promise<T[]>): Promise<T[]> {
  try {
    return await promesa
  } catch (error) {
    if (error instanceof ApiError && error.statusCode === 404) return []
    throw error
  }
}

function construirEstado(usuario: UsuarioBasico, requisitos: RequisitoConfiguracion[]): EstadoConfiguracion {
  const completados = requisitos.filter((requisito) => requisito.completo).length
  const total = requisitos.length
  return {
    usuarioId: usuario.id,
    rol: usuario.rol,
    requisitos,
    completados,
    total,
    porcentaje: total ? Math.round((completados / total) * 100) : 100,
    completo: completados === total,
    pendientes: requisitos.filter((requisito) => !requisito.completo),
  }
}

/**
 * Revisa, con los mismos criterios de siempre, qué datos obligatorios
 * le faltan a la cuenta para poder solicitar (cliente) o postular (técnico).
 */
export async function evaluarConfiguracion(usuario: UsuarioBasico): Promise<EstadoConfiguracion> {
  if (usuario.rol === 'admin') return construirEstado(usuario, [])

  const cuenta: RequisitoConfiguracion = {
    id: 'cuenta',
    titulo: 'Datos de la cuenta',
    descripcion: 'Nombre, correo y contraseña registrados.',
    faltante: 'datos de la cuenta',
    icono: 'pi pi-user',
    completo: true,
  }

  const direcciones = await direccionesApi.listar()
  const direccion: RequisitoConfiguracion = {
    id: 'direccion',
    titulo: 'Dirección principal',
    descripcion:
      usuario.rol === 'cliente'
        ? 'Dónde necesitas los servicios. Se usa para ubicarte y calcular distancias.'
        : 'Desde dónde atiendes. Se usa para calcular tu zona de cobertura.',
    faltante: 'tu dirección',
    icono: 'pi pi-map-marker',
    completo: direcciones.some(
      (item) => numeroValido(item.latitud) && numeroValido(item.longitud),
    ),
  }

  if (usuario.rol === 'cliente') return construirEstado(usuario, [cuenta, direccion])

  // Se usa /perfil-publico porque GET /perfiles-tecnico/:id no incluye el radio de cobertura.
  // Trae en una sola llamada el perfil, sus categorías y sus tarifas.
  let publico: Awaited<ReturnType<typeof perfilTecnicoApi.obtenerPerfilPublico>> | null = null
  try {
    publico = await perfilTecnicoApi.obtenerPerfilPublico(usuario.id)
  } catch (error) {
    if (!(error instanceof ApiError && error.statusCode === 404)) throw error
  }
  const perfil = publico?.perfil ?? null
  const categorias = publico?.categorias ?? []
  const tarifas = publico?.tarifas ?? []
  const disponibilidad = publico ? await vacioSi404(disponibilidadApi.listar(usuario.id)) : []

  const experienciaValida =
    perfil?.anios_experiencia != null &&
    Number.isFinite(Number(perfil.anios_experiencia)) &&
    Number(perfil.anios_experiencia) >= 0
  const radioValido =
    perfil?.radio_cobertura_km != null &&
    Number.isFinite(Number(perfil.radio_cobertura_km)) &&
    Number(perfil.radio_cobertura_km) > 0
  const biografiaValida = typeof perfil?.biografia === 'string' && perfil.biografia.trim().length > 0

  const categoriasConTarifasValidas =
    categorias.length > 0 &&
    categorias.every((categoria) =>
      tarifas.some(
        (tarifa) =>
          tarifa.categoria_id === categoria.id &&
          Number.isFinite(Number(tarifa.precio)) &&
          Number(tarifa.precio) >= 0 &&
          typeof tarifa.tipo_servicio === 'string' &&
          tarifa.tipo_servicio.trim().length > 0,
      ),
    )

  const disponibilidadValida = disponibilidad.some(
    (slot) =>
      Number.isInteger(slot.dia_semana) &&
      slot.dia_semana >= 0 &&
      slot.dia_semana <= 6 &&
      horaValida(slot.hora_inicio) &&
      horaValida(slot.hora_fin) &&
      slot.hora_fin > slot.hora_inicio,
  )

  return construirEstado(usuario, [
    cuenta,
    direccion,
    {
      id: 'perfil',
      titulo: 'Perfil profesional',
      descripcion: 'Años de experiencia, radio de cobertura y una breve biografía.',
      faltante: 'tu perfil profesional',
      icono: 'pi pi-briefcase',
      completo: Boolean(perfil) && experienciaValida && radioValido && biografiaValida,
    },
    {
      id: 'servicios',
      titulo: 'Servicios y tarifas',
      descripcion: 'Las categorías que atiendes y una tarifa para cada una.',
      faltante: 'tus servicios y tarifas',
      icono: 'pi pi-tags',
      completo: categoriasConTarifasValidas,
    },
    {
      id: 'disponibilidad',
      titulo: 'Horario de atención',
      descripcion: 'Al menos un bloque semanal en el que puedes atender.',
      faltante: 'tu horario de atención',
      icono: 'pi pi-clock',
      completo: disponibilidadValida,
    },
  ])
}

export async function necesitaOnboarding(usuario: UsuarioBasico) {
  return !(await evaluarConfiguracion(usuario)).completo
}

/* ---------------------------------------------------------------
   Estado compartido (caché) para banner, guard y bloqueos de acciones
---------------------------------------------------------------- */

const VIGENCIA_MS = 60_000

const estado = ref<EstadoConfiguracion | null>(null)
const cargando = ref(false)
const error = ref('')
let actualizadoEn = 0
let enCurso: Promise<EstadoConfiguracion | null> | null = null

function invalidarConfiguracion() {
  actualizadoEn = 0
}

let refrescoProgramado: ReturnType<typeof setTimeout> | null = null

alMutarApi((path) => {
  if (path.startsWith('/direcciones') || path.startsWith('/perfiles-tecnico')) {
    invalidarConfiguracion()
    // Agrupa escrituras seguidas (p. ej. categorías + tarifas) en una sola reevaluación.
    if (refrescoProgramado) clearTimeout(refrescoProgramado)
    refrescoProgramado = setTimeout(() => {
      refrescoProgramado = null
      if (estado.value) void obtenerConfiguracion(null, { forzar: true })
    }, 400)
  }
})

let usuarioActual: UsuarioBasico | null = null

/**
 * Devuelve el estado de configuración (con caché). Si la API falla,
 * devuelve `null` para no bloquear al usuario por un error de red.
 */
export async function obtenerConfiguracion(
  usuario: UsuarioBasico | null,
  { forzar = false }: { forzar?: boolean } = {},
): Promise<EstadoConfiguracion | null> {
  if (usuario) usuarioActual = usuario
  const objetivo = usuario ?? usuarioActual
  if (!objetivo) return null

  const mismoUsuario = estado.value?.usuarioId === objetivo.id && estado.value?.rol === objetivo.rol
  if (!forzar && mismoUsuario && Date.now() - actualizadoEn < VIGENCIA_MS) return estado.value
  if (enCurso) {
    if (!forzar) return enCurso
    // Una evaluación forzada no puede reutilizar una iniciada antes de las últimas escrituras.
    await enCurso
    return obtenerConfiguracion(usuario, { forzar })
  }

  if (!mismoUsuario) estado.value = null
  cargando.value = true
  enCurso = evaluarConfiguracion(objetivo)
    .then((resultado) => {
      estado.value = resultado
      error.value = ''
      actualizadoEn = Date.now()
      return resultado
    })
    .catch((causa: unknown) => {
      error.value = causa instanceof Error ? causa.message : 'No se pudo verificar tu configuración.'
      return null
    })
    .finally(() => {
      cargando.value = false
      enCurso = null
    })
  return enCurso
}

export function reiniciarConfiguracion() {
  estado.value = null
  error.value = ''
  usuarioActual = null
  invalidarConfiguracion()
}

export function useConfiguracionCuenta() {
  return {
    estado,
    cargando,
    error,
    pendiente: computed(() => Boolean(estado.value && !estado.value.completo)),
    obtenerConfiguracion,
    invalidarConfiguracion,
  }
}

/**
 * Para acciones que exigen la configuración completa (crear solicitud, postular).
 * `verificar()` devuelve true si se puede continuar; si falta algo, abre el diálogo.
 */
export function useRequiereConfiguracion() {
  const dialogoVisible = ref(false)
  const verificando = ref(false)

  async function verificar(): Promise<boolean> {
    const usuario = leerUsuario()
    if (!usuario || usuario.rol === 'admin') return true
    verificando.value = true
    try {
      const resultado = await obtenerConfiguracion(usuario)
      if (resultado && !resultado.completo) {
        dialogoVisible.value = true
        return false
      }
      return true
    } finally {
      verificando.value = false
    }
  }

  return { estado, dialogoVisible, verificando, verificar }
}
