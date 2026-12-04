import { api } from './api'

export type EstadoSolicitud =
  | 'pendiente'
  | 'expirada'
  | 'aceptada'
  | 'rechazada'
  | 'cancelada'
  | 'completada'

export interface FiltrosReportes {
  desde?: string
  hasta?: string
  categoria?: string
  estado?: EstadoSolicitud
}

export interface ResumenReportes {
  usuariosPorRol: Record<'cliente' | 'tecnico' | 'admin', number>
  solicitudesPorEstado: { estado: EstadoSolicitud; total: number }[]
  totalSolicitudes: number
  totalCompletadas: number
  calificacionPromedio: number | null
  porcentajeCompletadas: number
}

export interface SolicitudReporte {
  id: string
  fecha: string
  categoria: string | null
  estado: EstadoSolicitud
  cliente: string
  tecnico: string | null
  calificacion: number | null
}

export interface DemandaCategoria {
  categoriaId: string
  categoria: string
  total: number
  porcentaje: number
}

export interface EstadisticaTiempo {
  promedioMinutos: number | null
  medianaMinutos: number | null
  minimoMinutos: number | null
  maximoMinutos: number | null
  excluidas: number
}

export interface TiemposServicio {
  publicacionAceptacion: EstadisticaTiempo
  aceptacionLlegada: EstadisticaTiempo
  nota: string
}

function query(filtros: FiltrosReportes) {
  const parametros = new URLSearchParams()
  Object.entries(filtros).forEach(([clave, valor]) => {
    if (valor) parametros.set(clave, valor)
  })
  const serializado = parametros.toString()
  return serializado ? `?${serializado}` : ''
}

export const reportesApi = {
  resumen(filtros: FiltrosReportes) {
    return api.get<ResumenReportes>(`/reportes/resumen${query(filtros)}`)
  },
  solicitudes(filtros: FiltrosReportes) {
    return api.get<{ data: SolicitudReporte[]; total: number }>(
      `/reportes/solicitudes${query(filtros)}`,
    )
  },
  demandaPorCategoria(filtros: FiltrosReportes) {
    return api.get<DemandaCategoria[]>(`/reportes/demanda-categoria${query(filtros)}`)
  },
  tiemposServicio(filtros: FiltrosReportes) {
    return api.get<TiemposServicio>(`/reportes/tiempos-servicio${query(filtros)}`)
  },
}
