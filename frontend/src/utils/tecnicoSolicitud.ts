import type { PerfilPublico } from '../types/perfil-tecnico'
import type { TecnicoSolicitudPreseleccionado } from '../types/solicitudes'

export function prepararTecnicoParaSolicitud(perfil: PerfilPublico): TecnicoSolicitudPreseleccionado {
  return {
    id: perfil.usuario.id,
    nombres: perfil.usuario.nombres,
    apellidos: perfil.usuario.apellidos,
    categorias: perfil.categorias.map(({ id, nombre }) => ({ id, nombre })),
    tarifas: perfil.tarifas.map(({ id, categoria_id, tipo_servicio, precio, unidad_cobro }) => ({
      id,
      categoria_id,
      tipo_servicio,
      precio,
      unidad_cobro,
    })),
  }
}
