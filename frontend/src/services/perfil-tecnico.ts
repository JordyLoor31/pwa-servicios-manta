import { api } from './api'
import type { CategoriaServicio } from '../types/categorias'
import type {
  ExplorarTecnicosRespuesta,
  FiltrosExploracionTecnicos,
  PerfilTecnico,
  PerfilPublico,
  TarifaTecnico,
} from '../types/perfil-tecnico'

function queryExploracion(filtros: FiltrosExploracionTecnicos) {
  const query = new URLSearchParams()
  Object.entries(filtros).forEach(([clave, valor]) => {
    if (valor !== undefined && valor !== null && valor !== '') query.set(clave, String(valor))
  })
  return query.toString()
}

export const perfilTecnicoApi = {
  explorar(filtros: FiltrosExploracionTecnicos) {
    const query = queryExploracion(filtros)
    return api.get<ExplorarTecnicosRespuesta>(
      `/perfiles-tecnico/explorar${query ? `?${query}` : ''}`,
    )
  },

  obtener(id: string) {
    return api.get<PerfilTecnico>(`/perfiles-tecnico/${id}`)
  },

  obtenerPerfilPublico(id: string) {
    return api.get<PerfilPublico>(`/perfiles-tecnico/${id}/perfil-publico`)
  },

  obtenerCategorias(id: string) {
    return api.get<CategoriaServicio[]>(`/perfiles-tecnico/${id}/categorias`)
  },

  obtenerTarifas(id: string) {
    return api.get<TarifaTecnico[]>(`/perfiles-tecnico/${id}/tarifas`)
  },
  crear(payload: Partial<PerfilTecnico>) {
    return api.post('/perfiles-tecnico', payload)
  },
  actualizar(id: string, payload: Partial<PerfilTecnico>) {
    return api.put(`/perfiles-tecnico/${id}`, payload)
  },

  actualizarCategorias(id: string, categoriaIds: string[]) {
    return api.put(`/perfiles-tecnico/${id}/categorias`, {
      categoria_ids: categoriaIds,
    })
  },

  actualizarTarifas(id: string, tarifas: TarifaTecnico[]) {
    return api.put(`/perfiles-tecnico/${id}/tarifas`, { tarifas })
  },
}
