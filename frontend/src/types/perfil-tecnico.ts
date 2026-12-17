export interface PerfilTecnico {
  usuario_id: string
  biografia: string | null
  anios_experiencia: number | null
  radio_cobertura_km: number | null
}

export type { CategoriaServicio } from './categorias'

export type UnidadCobro = 'por_visita'

export interface RangoPrecio {
  id?: string
  precio: string
  tipoServicio: string
  negociable: boolean
  unidad: UnidadCobro
}

export interface TarifaTecnico {
  id?: string
  tecnico_id: string
  categoria_id: string
  precio: number
  unidad_cobro: UnidadCobro
  tipo_servicio: string
  negociable: boolean
}

export interface CalificacionPublica {
  id: string
  calificacion: number
  comentario: string | null
  fecha_creacion: string
  cliente: {
    nombres: string
    apellidos: string
  }
}

export interface PerfilPublico {
  usuario: {
    id: string
    nombres: string
    apellidos: string
    avatar_url: string | null
  }
  perfil: {
    biografia: string | null
    anios_experiencia: number | null
    radio_cobertura_km: number | null
    verificado: boolean
    calificacion_promedio: number
    total_servicios_completados: number
    total_inasistencias_confirmadas: number
  }
  categorias: Array<{ id: string; nombre: string; icono: string | null }>
  tarifas: Array<{
    id: string
    categoria_id: string
    categoria_nombre: string | null
    precio: number
    unidad_cobro: UnidadCobro
    tipo_servicio: string
    negociable: boolean
  }>
  certificaciones: Array<{
    tipo_documento: string
    estado: string
    fecha_revision: string | null
  }>
  calificaciones: CalificacionPublica[]
  total_calificaciones: number
}

export type OrdenExploracionTecnicos = 'cercania' | 'calificacion' | 'tarifa'

export interface TecnicoExploracion {
  id: string
  nombres: string
  apellidos: string
  avatar_url: string | null
  verificado: boolean
  calificacion_promedio: number
  total_calificaciones: number
  total_servicios_completados: number
  anios_experiencia: number | null
  radio_cobertura_km: number | null
  categorias: Array<{ id: string; nombre: string; icono: string | null }>
  tarifa_desde: number | null
  distancia_km: number | null
  cubre: boolean | null
}

export interface ExplorarTecnicosRespuesta {
  data: TecnicoExploracion[]
  total: number
  page: number
  limit: number
}

export interface FiltrosExploracionTecnicos {
  categoria_id?: string
  calificacion_min?: number
  verificado?: boolean
  q?: string
  lat?: number
  lng?: number
  orden?: OrdenExploracionTecnicos
  page?: number
  limit?: number
}