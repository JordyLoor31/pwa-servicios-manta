import { api } from './api'
import type {
  CrearSolicitudPayload,
  Solicitud,
  PostulacionSolicitud,
  SolicitudesPaginadas,
  TecnicoDirectorio,
} from '../types/solicitudes'

export type MotivoVerificacionCobertura =
  | 'ok'
  | 'sin_radio'
  | 'sin_direccion'
  | 'sin_coordenadas'
  | 'fuera_de_rango'
  | 'tecnico_inactivo'

export interface VerificacionCobertura {
  cubre: boolean
  motivo: MotivoVerificacionCobertura
  distancia_km: number | null
  radio_km: number | null
}

export const solicitudesApi = {
  listarReportesNoLlegada() {
    return api.get<ReporteNoLlegada[]>('/solicitudes/admin/reportes-no-llegada')
  },

  listar(ruta: string, page: number, limit: number, estado?: string) {
    const parametros = new URLSearchParams({ page: String(page), limit: String(limit) })
    if (estado) parametros.set('estado', estado)
    return api.get<SolicitudesPaginadas>(`${ruta}?${parametros.toString()}`)
  },

  obtener(id: string) {
    return api.get<Solicitud>(`/solicitudes/${id}`)
  },

  verificarCobertura(tecnicoId: string, latitud: number, longitud: number) {
    const parametros = new URLSearchParams({
      tecnico_id: tecnicoId,
      lat: String(latitud),
      lng: String(longitud),
    })
    return api.get<VerificacionCobertura>(
      `/solicitudes/verificar-cobertura?${parametros.toString()}`,
    )
  },

  crear(payload: CrearSolicitudPayload, idempotencyKey?: string) {
    return api.post<Solicitud>(
      '/solicitudes',
      payload,
      idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
    )
  },

  cancelar(id: string) {
    return api.patch(`/solicitudes/${id}/cancelar`, {})
  },

  registrarLlegada(id: string) {
    return api.post<Solicitud>(`/solicitudes/${id}/registrar-llegada`, {})
  },

  reportarNoLlegada(id: string, motivo: string) {
    return api.post<Solicitud>(`/solicitudes/${id}/reportar-no-llegada`, { motivo })
  },

  revisarNoLlegada(id: string, decision: 'confirmada' | 'descartada', nota?: string) {
    return api.patch<Solicitud>(`/solicitudes/${id}/revisar-no-llegada`, {
      decision,
      nota,
    })
  },

  calificar(id: string, payload: { calificacion: number; comentario?: string }) {
    return api.post(`/solicitudes/${id}/calificar`, payload)
  },

  postulaciones(id: string) {
    return api.get<PostulacionSolicitud[]>(`/solicitudes/${id}/postulaciones`)
  },

  postular(id: string, payload: { tarifa_id: string; mensaje?: string }) {
    return api.post<PostulacionSolicitud>(`/solicitudes/${id}/postulaciones`, payload)
  },

  aceptarPostulacion(id: string, postulacionId: string) {
    return api.patch<Solicitud>(`/solicitudes/${id}/postulaciones/${postulacionId}/aceptar`, {})
  },

  aceptarSolicitudDirigida(id: string) {
    return api.patch<Solicitud>(`/solicitudes/${id}/aceptar`, {})
  },

  rechazarPostulacion(id: string, postulacionId: string) {
    return api.patch(`/solicitudes/${id}/postulaciones/${postulacionId}/rechazar`, {})
  },

  completar(id: string) {
    return api.patch(`/solicitudes/${id}/completar`, {})
  },

  iniciarCompletacion(id: string) {
    return api.post<{ expiracion: string }>(`/solicitudes/${id}/iniciar-completacion`, {})
  },

  confirmarCompletacion(id: string, codigo: string) {
    return api.post(`/solicitudes/${id}/confirmar-completacion`, { codigo })
  },

  rechazar(id: string, motivo_rechazo: string) {
    return api.patch(`/solicitudes/${id}/rechazar`, { motivo_rechazo })
  },

  horariosDisponibles(dia: number, categorias: string[]) {
    const parametros = new URLSearchParams({ dia: String(dia) })
    if (categorias.length > 0) parametros.set('categorias', categorias.join(','))
    return api.get<string[]>(`/perfiles-tecnico/disponibles/horas?${parametros.toString()}`)
  },

  tecnicosDisponibles(dia: number, hora: string, categorias: string[]) {
    const parametros = new URLSearchParams({ dia: String(dia), hora })
    if (categorias.length > 0) parametros.set('categorias', categorias.join(','))
    return api.get<TecnicoDirectorio[]>(`/perfiles-tecnico/disponibles?${parametros.toString()}`)
  },

  tecnicosDisponiblesPorDia(dia: number, categorias: string[]) {
    const parametros = new URLSearchParams({ dia: String(dia) })
    if (categorias.length > 0) parametros.set('categorias', categorias.join(','))
    return api.get<TecnicoDirectorio[]>(`/perfiles-tecnico/disponibles/por-dia?${parametros.toString()}`)
  },

  horariosDisponiblesParaTecnico(dia: number, tecnicoId: string, categorias: string[]) {
    const parametros = new URLSearchParams({ dia: String(dia), tecnico: tecnicoId })
    if (categorias.length > 0) parametros.set('categorias', categorias.join(','))
    return api.get<string[]>(`/perfiles-tecnico/disponibles/horas?${parametros.toString()}`)
  },
}

export interface ReporteNoLlegada {
  solicitud_id: string
  descripcion: string
  fecha_propuesta: string | null
  hora_propuesta: string | null
  fecha_llegada_tecnico: string | null
  fecha_reporte: string | null
  motivo: string
  cliente_id: string
  cliente_nombres: string
  cliente_apellidos: string
  tecnico_id: string | null
  tecnico_nombres: string | null
  tecnico_apellidos: string | null
}
