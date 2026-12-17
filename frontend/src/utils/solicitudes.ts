import type { EstadoSolicitud, Solicitud } from '../types/solicitudes'

const SEVERIDADES: Record<EstadoSolicitud, 'warn' | 'info' | 'danger' | 'secondary' | 'success'> = {
  pendiente: 'warn',
  expirada: 'secondary',
  aceptada: 'info',
  rechazada: 'danger',
  cancelada: 'secondary',
  completada: 'success',
}

const LABELES: Record<EstadoSolicitud, string> = {
  pendiente: 'Pendiente',
  expirada: 'Oferta expirada',
  aceptada: 'Aceptada',
  rechazada: 'Rechazada',
  cancelada: 'Cancelada',
  completada: 'Completada',
}

export function estadoSeveridad(estado: EstadoSolicitud) {
  return SEVERIDADES[estado]
}

export function estadoLabel(estado: EstadoSolicitud) {
  return LABELES[estado]
}

export function esSolicitudDirectaIdentificable(solicitud: Solicitud) {
  return Boolean(
    solicitud.tecnico &&
      ['pendiente', 'rechazada', 'expirada'].includes(solicitud.estado),
  )
}

export function ofertaExpirada(fechaExpiracion: string | null | undefined, ahora = Date.now()) {
  if (!fechaExpiracion) return false
  const timestamp = new Date(fechaExpiracion).getTime()
  return Number.isFinite(timestamp) && timestamp <= ahora
}

export function tiempoRestanteOferta(
  fechaExpiracion: string | null | undefined,
  ahora = Date.now(),
) {
  if (!fechaExpiracion) return 'Sin plazo indicado'
  const timestamp = new Date(fechaExpiracion).getTime()
  if (!Number.isFinite(timestamp)) return 'Plazo no disponible'
  const minutos = Math.ceil((timestamp - ahora) / 60_000)
  if (minutos <= 0) return 'Plazo vencido'
  if (minutos < 60) return `${minutos} min`
  const horas = Math.floor(minutos / 60)
  const minutosRestantes = minutos % 60
  if (horas < 24) {
    return minutosRestantes ? `${horas} h ${minutosRestantes} min` : `${horas} h`
  }
  const dias = Math.floor(horas / 24)
  return `${dias} d ${horas % 24} h`
}

const DIAS_SEMANA = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']

export function formatearPropuestaLlegada(
  fecha: string | null | undefined,
  hora: string | null | undefined,
) {
  if (!fecha || !hora) return null
  const fechaTexto = fecha.includes('T') ? fecha.slice(0, 10) : fecha
  const horaTexto = hora.length > 5 ? hora.slice(0, 5) : hora
  const base = new Date(`${fechaTexto}T00:00:00`)
  const dia = DIAS_SEMANA[base.getDay()]
  const fechaLocal = base.toLocaleDateString('es-EC', { day: 'numeric', month: 'short' })
  return `${dia} ${fechaLocal} a las ${horaTexto}`.replace(/\s+/g, ' ')
}